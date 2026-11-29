// Cart Auditor — analyze-cart
// Supabase Edge Function (Deno). Calls the free Google Gemini API to read
// quick-commerce cart screenshots (Blinkit / Zepto / Swiggy Instamart) and
// extract the purchasable items as strict JSON.
//
// Deploy:
//   supabase functions deploy analyze-cart
//   supabase secrets set GEMINI_API_KEY=<your free Google AI Studio key>
// Optional: GEMINI_MODEL (defaults to gemini-3.5-flash-lite, same as analyze-packaging)
//
// Request JSON:
//   { imagesBase64: string[] (1..4, raw base64 or full data URLs), platform?: string }
// Response: strict JSON —
//   { platform: "blinkit"|"zepto"|"instamart"|"other",
//     items: [{ name, brand, pack_size, quantity, price_inr }],
//     notes: string|null }
// See CartExtraction in src/lib/cartAudit.ts.

const GEMINI_MODEL = Deno.env.get("GEMINI_MODEL") ?? "gemini-3.5-flash-lite";
const MAX_IMAGES = 4;

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function stripDataUrl(value: unknown): { data: string; mimeType: string } | null {
  if (typeof value !== "string" || value.length === 0) return null;
  const match = value.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.*)$/s);
  if (match) return { mimeType: match[1], data: match[2] };
  return { mimeType: "image/jpeg", data: value };
}

/** Gemini sometimes wraps JSON in markdown fences despite JSON mode — strip them. */
function parseGeminiJson(text: string): Record<string, unknown> {
  const cleaned = text
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  return JSON.parse(cleaned) as Record<string, unknown>;
}

function toNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string") {
    const n = Number(value.replace(/[^0-9.]/g, ""));
    return Number.isFinite(n) && n > 0 ? n : null;
  }
  return null;
}

function toText(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const t = value.trim();
  return t.length > 0 ? t : null;
}

type CartItemOut = {
  name: string;
  brand: string | null;
  pack_size: string | null;
  quantity: number;
  price_inr: number | null;
};

function normaliseItem(raw: unknown): CartItemOut | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const name = toText(r.name);
  if (!name) return null;
  const qty = toNumber(r.quantity);
  return {
    name,
    brand: toText(r.brand),
    pack_size: toText(r.pack_size),
    quantity: qty !== null ? Math.max(1, Math.round(qty)) : 1,
    price_inr: toNumber(r.price_inr),
  };
}

const PROMPT = `You are a cart-reading assistant for an Indian food-safety app.
You are given 1 to 4 screenshots of a shopping cart from a quick-commerce app
(Blinkit, Zepto, Swiggy Instamart, or a similar grocery app). The screenshots
may overlap — the user scrolled through one long cart.

Extract EVERY purchasable product item visible across all screenshots.
If the same product appears in more than one screenshot, list it only ONCE
(use the quantity shown in the cart, do not add quantities across screenshots).

Ignore everything that is not a purchasable item: app UI, buttons, banners,
offers, coupons, delivery address, delivery instructions, bill details,
taxes, delivery charges, tips, and totals.

For each item extract:
- "name": the product name as shown (e.g. "Farm Eggs", "Magic Masala Noodles")
- "brand": the brand if shown or clearly part of the product title, else null
- "pack_size": the pack size / weight / volume as shown (e.g. "500 g", "1 L", "Pack of 6"), else null
- "quantity": how many units of this item are in the cart (the stepper count), default 1
- "price_inr": the price shown for this item in the cart, in Indian Rupees as a plain number (e.g. 149) — the line total for its full quantity as displayed, else null

Also detect which platform the screenshots are from, from the app's branding
and layout: "blinkit", "zepto", "instamart" (Swiggy Instamart), or "other".

Return STRICT JSON only (no markdown, no commentary) with exactly this shape:
{
  "platform": "blinkit"|"zepto"|"instamart"|"other",
  "items": [{ "name": string, "brand": string|null, "pack_size": string|null, "quantity": number, "price_inr": number|null }],
  "notes": string|null
}
Use "notes" only for something the user should know, e.g. a screenshot was
blurry or cut off — otherwise null. If no cart items are visible at all,
return an empty items array and explain why in "notes".`;

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "POST only" }, 405);

  const apiKey = Deno.env.get("GEMINI_API_KEY");
  if (!apiKey) {
    return json(
      { error: "GEMINI_API_KEY is not set. Run: supabase secrets set GEMINI_API_KEY=<key> (free from Google AI Studio)." },
      500,
    );
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return json({ error: "Invalid JSON body" }, 400);
  }

  const rawImages = Array.isArray(body.imagesBase64) ? body.imagesBase64 : [];
  const images = rawImages
    .slice(0, MAX_IMAGES)
    .map(stripDataUrl)
    .filter((i): i is { data: string; mimeType: string } => i !== null);
  if (images.length === 0) {
    return json({ error: "Provide at least one cart screenshot in imagesBase64 (1–4 images)." }, 400);
  }

  const platformHint =
    typeof body.platform === "string" && body.platform.trim()
      ? `\nThe user says these screenshots are from: ${body.platform.trim()}. Trust the screenshots over this hint if they clearly show a different app.`
      : "";

  const parts: unknown[] = [{ text: PROMPT + platformHint }];
  images.forEach((img, i) => {
    parts.push(
      { text: `Screenshot ${i + 1} of ${images.length}:` },
      { inlineData: { mimeType: img.mimeType, data: img.data } },
    );
  });

  const geminiRes = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${apiKey}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts }],
        generationConfig: { responseMimeType: "application/json", temperature: 0.1 },
      }),
    },
  );

  if (!geminiRes.ok) {
    const detail = await geminiRes.text();
    return json({ error: `Gemini API error (${geminiRes.status})`, detail: detail.slice(0, 500) }, 502);
  }

  const geminiJson = await geminiRes.json();
  const text: string = geminiJson?.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
  let parsed: Record<string, unknown>;
  try {
    parsed = parseGeminiJson(text);
  } catch {
    return json({ error: "Gemini did not return valid JSON", raw: text.slice(0, 500) }, 502);
  }

  const items = (Array.isArray(parsed.items) ? parsed.items : [])
    .map(normaliseItem)
    .filter((i): i is CartItemOut => i !== null);

  const detected = toText(parsed.platform)?.toLowerCase() ?? "other";
  const platform = ["blinkit", "zepto", "instamart"].includes(detected) ? detected : "other";

  return json({ platform, items, notes: toText(parsed.notes) });
});
