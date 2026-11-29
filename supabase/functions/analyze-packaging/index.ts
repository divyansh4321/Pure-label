// Counterfeit & Safety Radar — analyze-packaging
// Supabase Edge Function (Deno). Calls the free Google Gemini API to run
// packaging forensics on front/back packet photos.
//
// Deploy:
//   supabase functions deploy analyze-packaging
//   supabase secrets set GEMINI_API_KEY=<your free Google AI Studio key>
// Optional: GEMINI_MODEL (defaults to gemini-3.5-flash-lite, per product spec)
//
// Request JSON:
//   { frontImageBase64, backImageBase64, barcode, offWeight, offBrand, offProductName }
//   Images may be raw base64 or full data URLs ("data:image/jpeg;base64,...").
// Response: strict JSON — see PackagingAnalysis in src/lib/counterfeitRadar.ts.

const GEMINI_MODEL = Deno.env.get("GEMINI_MODEL") ?? "gemini-3.5-flash-lite";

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

function stripDataUrl(value: string | null | undefined): { data: string; mimeType: string } | null {
  if (!value) return null;
  const match = value.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.*)$/s);
  if (match) return { mimeType: match[1], data: match[2] };
  return { mimeType: "image/jpeg", data: value };
}

function parseWeight(text: string | null | undefined): { value: number; family: "mass" | "volume" } | null {
  if (!text) return null;
  const m = text.replace(",", ".").match(/(\d+(?:\.\d+)?)\s*(kg|g|gm|grams?|l|litres?|liters?|ml|cl)\b/i);
  if (!m) return null;
  const raw = Number(m[1]);
  const unit = m[2].toLowerCase();
  if (Number.isNaN(raw)) return null;
  if (unit === "kg") return { value: raw * 1000, family: "mass" };
  if (unit === "g" || unit === "gm" || unit.startsWith("gram")) return { value: raw, family: "mass" };
  if (unit === "l" || unit.startsWith("lit")) return { value: raw * 1000, family: "volume" };
  if (unit === "cl") return { value: raw * 10, family: "volume" };
  return { value: raw, family: "volume" };
}

const PROMPT = `You are a packaging-forensics expert for an Indian food-safety app.
You are given photos of the FRONT and BACK of a packaged food product.
Extract the printed details and inspect the packaging for counterfeit signs.

Return STRICT JSON only (no markdown, no commentary) with exactly these keys:
{
  "brand_name": string|null,
  "fssai_numbers": string[],            // every 14-digit FSSAI licence number visible, digits only
  "batch_number": string|null,          // batch / lot number from the stamp
  "mfg_date": string|null,              // as printed
  "exp_date": string|null,              // expiry / use-by date as printed
  "net_weight": string|null,            // e.g. "500 g"
  "manufacturer_state": string|null,    // Indian state of the manufacturer, as printed in the address
  "typos": [{ "text": string, "suggestion": string|null, "location": string|null }],
  "ink_findings": [{ "type": string, "detail": string, "severity": "low"|"moderate"|"high" }],
  "ai_visual_score": number,            // 0-100, 100 = packaging looks completely genuine
  "forensic_findings": string[]         // plain-language summary of everything suspicious (or reassuring)
}

Forensics to check:
1. Spelling/grammar typos on the label — genuine brands rarely misspell words
   like "Ingredients" or "Manufactured" (fakes often print "Ingridients",
   "Manufatured"). List every typo in "typos".
2. The expiry/batch date stamp: look for ink smudging, uneven or re-printed
   digits, overstamping, or signs the stamp was tampered with. Report these
   in "ink_findings" (type examples: "smudging", "overstamp", "uneven-ink",
   "misaligned-stamp").
3. Blurry/low-quality printing, wrong-looking logo or colours, missing
   mandatory marks (FSSAI logo & licence number, veg/non-veg dot, MRP block).
Lower ai_visual_score for every serious finding. If a photo is unreadable,
say so in forensic_findings and score conservatively.`;

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "POST only" }, 405);

  const apiKey = Deno.env.get("GEMINI_API_KEY");
  if (!apiKey) {
    return json(
      { error: "GEMINI_API_KEY is not set. Run: supabase secrets set GEMINI_API_KEY=<key> (free from Google AI Studio)." },
      503,
    );
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return json({ error: "Invalid JSON body" }, 400);
  }

  const front = stripDataUrl(body.frontImageBase64 as string | null);
  const back = stripDataUrl(body.backImageBase64 as string | null);
  if (!front && !back) return json({ error: "Provide at least one of frontImageBase64 / backImageBase64" }, 400);

  const context =
    `\nScanned barcode: ${body.barcode ?? "unknown"}.` +
    (body.offBrand ? ` Open Food Facts brand: ${body.offBrand}.` : "") +
    (body.offProductName ? ` Open Food Facts product: ${body.offProductName}.` : "") +
    (body.offWeight ? ` Open Food Facts net weight: ${body.offWeight} — flag any mismatch with the printed net weight in forensic_findings.` : "");

  const parts: unknown[] = [{ text: PROMPT + context }];
  if (front) parts.push({ text: "FRONT of packet:" }, { inlineData: { mimeType: front.mimeType, data: front.data } });
  if (back) parts.push({ text: "BACK of packet:" }, { inlineData: { mimeType: back.mimeType, data: back.data } });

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
  let analysis: Record<string, unknown>;
  try {
    analysis = JSON.parse(text);
  } catch {
    return json({ error: "Gemini did not return valid JSON", raw: text.slice(0, 500) }, 502);
  }

  // Server-side barcode-to-weight cross-check against Open Food Facts.
  const printed = parseWeight(analysis.net_weight as string | null);
  const reference = parseWeight(body.offWeight as string | null);
  let weightComparison: { status: string; detail: string };
  if (!printed || !reference) {
    weightComparison = {
      status: "unknown",
      detail: `Could not compare weights (pack: ${analysis.net_weight ?? "—"}, Open Food Facts: ${body.offWeight ?? "—"}).`,
    };
  } else if (printed.family !== reference.family || Math.abs(printed.value - reference.value) / reference.value > 0.02) {
    weightComparison = {
      status: "mismatch",
      detail: `Printed net weight (${analysis.net_weight}) does NOT match Open Food Facts (${body.offWeight}) for this barcode.`,
    };
    const findings = Array.isArray(analysis.forensic_findings) ? analysis.forensic_findings : [];
    findings.push(weightComparison.detail);
    analysis.forensic_findings = findings;
    const score = typeof analysis.ai_visual_score === "number" ? analysis.ai_visual_score : 50;
    analysis.ai_visual_score = Math.min(score, 40);
  } else {
    weightComparison = {
      status: "match",
      detail: `Printed net weight (${analysis.net_weight}) matches Open Food Facts (${body.offWeight}).`,
    };
  }

  return json({ ...analysis, weight_comparison: weightComparison });
});
