/**
 * Cart Auditor — data layer (Phase 1: screenshot-based).
 *
 * Flow: cart screenshots → `analyze-cart` Supabase Edge Function (Gemini
 * Vision) → editable item list → each item is matched on Open Food Facts
 * BY NAME and scored with the exact same analysis engine (`analyze`) and
 * alternatives mechanism (`suggestAlternatives`) as a barcode scan.
 *
 * Honesty rules, same as the rest of the app:
 * - When Supabase / the edge function / GEMINI_API_KEY are not set up yet,
 *   extraction reports that plainly instead of faking a result.
 * - When an item has no usable Open Food Facts match, it comes back as
 *   status "no-data" with a null score — never a fabricated number.
 */
import { supabase } from "@/integrations/supabase/client";
import { analyze, type ProductData, type Report } from "./analysis";
import { searchProducts } from "./openfoodfacts";
import { suggestAlternatives, type Suggestion } from "./alternatives";
import type { HealthProfile } from "./profile";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type CartPlatform = "blinkit" | "zepto" | "instamart" | "other";

export type CartItemInput = {
  name: string;
  brand: string | null;
  pack_size: string | null;
  quantity: number;
  price_inr: number | null;
};

export type CartExtraction = {
  platform: CartPlatform;
  items: CartItemInput[];
  notes: string | null;
};

export class CartExtractionError extends Error {
  code: "not_configured" | "failed";
  constructor(code: "not_configured" | "failed", message: string) {
    super(message);
    this.code = code;
  }
}

// ---------------------------------------------------------------------------
// 1. Screenshot → items (Gemini via the analyze-cart edge function)
// ---------------------------------------------------------------------------

/**
 * Sends 1–4 cart screenshots to the `analyze-cart` edge function.
 * Throws CartExtractionError('not_configured') when Supabase / the function /
 * GEMINI_API_KEY are not set up yet — the UI shows that state honestly.
 */
export async function extractCartItems(
  imagesBase64: string[],
  platform?: CartPlatform | "auto",
): Promise<CartExtraction> {
  if (imagesBase64.length === 0) {
    throw new CartExtractionError("failed", "Add at least one cart screenshot first.");
  }
  let data: unknown;
  let error: { message?: string } | null = null;
  try {
    const res = await supabase.functions.invoke("analyze-cart", {
      body: {
        imagesBase64: imagesBase64.slice(0, 4),
        ...(platform && platform !== "auto" ? { platform } : {}),
      },
    });
    data = res.data;
    error = res.error;
  } catch (e) {
    throw new CartExtractionError(
      "not_configured",
      `Cart AI is not configured yet (${e instanceof Error ? e.message : "Supabase not reachable"}). Deploy the analyze-cart edge function and set GEMINI_API_KEY.`,
    );
  }
  if (error || !data || typeof data !== "object") {
    throw new CartExtractionError(
      "not_configured",
      "Cart AI is not available yet — deploy the analyze-cart edge function and set the GEMINI_API_KEY secret in Supabase.",
    );
  }
  const raw = data as { platform?: unknown; items?: unknown; notes?: unknown; error?: unknown };
  if (typeof raw.error === "string") {
    throw new CartExtractionError("failed", raw.error);
  }
  const items: CartItemInput[] = (Array.isArray(raw.items) ? raw.items : [])
    .map((r): CartItemInput | null => {
      if (!r || typeof r !== "object") return null;
      const rec = r as Record<string, unknown>;
      const rawName = rec["name"];
      const rawBrand = rec["brand"];
      const rawPack = rec["pack_size"];
      const rawQty = rec["quantity"];
      const rawPrice = rec["price_inr"];
      const name = typeof rawName === "string" ? rawName.trim() : "";
      if (!name) return null;
      const qty = typeof rawQty === "number" && Number.isFinite(rawQty) ? Math.max(1, Math.round(rawQty)) : 1;
      return {
        name,
        brand: typeof rawBrand === "string" && rawBrand.trim() ? rawBrand.trim() : null,
        pack_size: typeof rawPack === "string" && rawPack.trim() ? rawPack.trim() : null,
        quantity: qty,
        price_inr: typeof rawPrice === "number" && Number.isFinite(rawPrice) ? rawPrice : null,
      };
    })
    .filter((i): i is CartItemInput => i !== null);
  const detected = typeof raw.platform === "string" ? raw.platform.toLowerCase() : "other";
  return {
    platform: (["blinkit", "zepto", "instamart"].includes(detected) ? detected : "other") as CartPlatform,
    items,
    notes: typeof raw.notes === "string" && raw.notes.trim() ? raw.notes.trim() : null,
  };
}

// ---------------------------------------------------------------------------
// 2. Dedupe across overlapping screenshots
// ---------------------------------------------------------------------------

function normaliseName(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Merges duplicates (the same product seen in two overlapping screenshots)
 * by normalised name + pack size, summing quantities and keeping the
 * richest brand/price info available.
 */
export function dedupeItems(items: CartItemInput[]): CartItemInput[] {
  const byKey = new Map<string, CartItemInput>();
  for (const item of items) {
    const key = `${normaliseName(item.name)}|${normaliseName(item.pack_size ?? "")}`;
    const existing = byKey.get(key);
    if (!existing) {
      byKey.set(key, { ...item });
      continue;
    }
    existing.quantity += item.quantity;
    existing.brand = existing.brand ?? item.brand;
    existing.price_inr = existing.price_inr ?? item.price_inr;
  }
  return [...byKey.values()];
}

// ---------------------------------------------------------------------------
// 3. Per-item audit: OFF name match → existing analysis engine → swaps
// ---------------------------------------------------------------------------

/** Items scoring below this get healthier-swap suggestions. */
export const SWAP_SCORE_THRESHOLD = 75;

export type CartItemAudit = {
  item: CartItemInput;
  status: "scored" | "no-data";
  /** Why it could not be scored (no match / match has no usable data). */
  note: string | null;
  matchedName: string | null;
  matchedBrand: string | null;
  /** 0–1 token similarity between the cart item and the OFF record used. */
  matchSimilarity: number;
  product: ProductData | null;
  report: Report | null;
  swaps: Suggestion[];
};

const STOPWORDS = new Set(["the", "of", "and", "with", "pack", "combo", "fresh", "premium"]);

function nameTokens(text: string): Set<string> {
  return new Set(
    normaliseName(text)
      .split(" ")
      .filter((t) => t.length > 1 && !STOPWORDS.has(t)),
  );
}

/** Jaccard token similarity with a bonus when one name contains the other. */
export function nameSimilarity(a: string, b: string): number {
  const ta = nameTokens(a);
  const tb = nameTokens(b);
  if (ta.size === 0 || tb.size === 0) return 0;
  let shared = 0;
  for (const t of ta) if (tb.has(t)) shared++;
  const jaccard = shared / (ta.size + tb.size - shared);
  const containment = shared / Math.min(ta.size, tb.size);
  return Math.max(jaccard, containment * 0.9);
}

const MIN_MATCH_SIMILARITY = 0.3;

function hasUsableData(p: ProductData): boolean {
  if (p.ingredientsText.trim().length > 0) return true;
  const n = p.nutrients;
  return [n.sugars, n.salt, n.satFat, n.fat, n.protein, n.energy].some((v) => v !== null);
}

/**
 * Matches one cart item on Open Food Facts by name, runs the existing
 * analysis engine with the user's profile, and (for low scorers) pulls
 * healthier swaps from the existing alternatives mechanism.
 */
export async function auditCartItem(item: CartItemInput, profile: HealthProfile): Promise<CartItemAudit> {
  const base: CartItemAudit = {
    item,
    status: "no-data",
    note: null,
    matchedName: null,
    matchedBrand: null,
    matchSimilarity: 0,
    product: null,
    report: null,
    swaps: [],
  };

  // Build a ladder of progressively shorter queries. The OFF search service
  // requires EVERY token to match, so long marketing names ("... | Potato
  // Chips", pack sizes like "26g", "(Tetra Pack)", descriptor words like
  // "Homogenised") match nothing even when the product exists in OFF.
  // Shorter queries built from the brand + distinctive word pairs find it;
  // the similarity check below keeps the matching honest.
  const cleanName = (item.name.split("|")[0] ?? item.name)
    .replace(/\([^)]*\)/g, " ")
    .trim()
    .replace(/\s+/g, " ");
  const brand = (item.brand ?? "").trim();
  const nameHasBrand = !!brand && normaliseName(cleanName).startsWith(normaliseName(brand));
  const allWords = cleanName.split(" ").filter(Boolean);
  // "Meaningful" words: drop pure pack-size / number tokens (26g, 510, 750ml…)
  const meaningful = allWords.filter((w) => !/\d/.test(w));
  const brandWord = nameHasBrand ? (meaningful[0] ?? brand) : brand;
  const rest = nameHasBrand ? meaningful.slice(1) : meaningful;
  const withBrand = (ws: string[]) => (brandWord ? [brandWord, ...ws] : ws).join(" ");
  const queryName = (nameHasBrand || !brand ? cleanName : `${brand} ${cleanName}`).slice(0, 80);
  const queries = [
    queryName,
    withBrand(rest.slice(0, 1)),
    withBrand(rest.slice(0, 2)),
    withBrand(rest.slice(0, 3)),
    withBrand(rest.slice(1, 3)),
    withBrand(rest.slice(2, 4)),
    withBrand(rest.slice(3, 5)),
  ]
    .filter((q, i, arr) => q.trim().length > 1 && arr.indexOf(q) === i)
    .map((q) => q.slice(0, 80));

  let best: ProductData | null = null;
  let bestSim = 0;
  let reached = false;
  let sawCandidates = false;
  for (const q of queries) {
    let candidates: ProductData[] = [];
    try {
      candidates = await searchProducts(q);
      reached = true;
    } catch {
      continue; // try the next query in the ladder
    }
    if (candidates.length === 0) continue;
    sawCandidates = true;
    for (const cand of candidates) {
      const sim = Math.max(
        nameSimilarity(queryName, `${cand.brand} ${cand.name}`),
        nameSimilarity(item.name, cand.name),
      );
      if (sim > bestSim) {
        bestSim = sim;
        best = cand;
      }
    }
    if (bestSim >= MIN_MATCH_SIMILARITY) break;
  }
  if (!reached) {
    return { ...base, note: "Could not reach Open Food Facts to look this item up. Check your connection and try again." };
  }
  if (!sawCandidates) {
    return { ...base, note: "No product with this name exists in Open Food Facts yet, so it can't be scored." };
  }
  if (!best || bestSim < MIN_MATCH_SIMILARITY) {
    return {
      ...base,
      note: "Found similarly-named products, but none matched this item closely enough to score honestly.",
      matchSimilarity: bestSim,
    };
  }
  if (!hasUsableData(best)) {
    return {
      ...base,
      note: `Matched “${best.name}” on Open Food Facts, but that record has no ingredient or nutrition data to score.`,
      matchedName: best.name,
      matchedBrand: best.brand || null,
      matchSimilarity: bestSim,
    };
  }

  const report = analyze(best, profile);
  let swaps: Suggestion[] = [];
  if (report.score < SWAP_SCORE_THRESHOLD) {
    try {
      swaps = (await suggestAlternatives(best, profile)).slice(0, 2);
    } catch {
      swaps = [];
    }
  }

  return {
    ...base,
    status: "scored",
    matchedName: best.name,
    matchedBrand: best.brand || null,
    matchSimilarity: bestSim,
    product: best,
    report,
    swaps,
  };
}

// ---------------------------------------------------------------------------
// 4. Platform search links + cart totals
// ---------------------------------------------------------------------------

/** Deep-link that opens a product search inside the quick-commerce app/web. */
export function platformSearchUrl(platform: CartPlatform, query: string): string {
  const q = encodeURIComponent(query.trim());
  switch (platform) {
    case "zepto":
      return `https://www.zeptonow.com/search?query=${q}`;
    case "instamart":
      return `https://www.swiggy.com/instamart/search?custom_back=true&query=${q}`;
    case "blinkit":
    case "other":
    default:
      return `https://blinkit.com/s/?q=${q}`;
  }
}

export type CartScoreSummary = {
  /** Quantity-weighted average score over scored items; null if none scored. */
  score: number | null;
  itemLines: number;
  totalQuantity: number;
  scoredLines: number;
  scoredQuantity: number;
  noDataLines: number;
  /** Sum of the line prices shown in the screenshots, over items that had a price. */
  totalValueInr: number | null;
  pricedLines: number;
};

export function computeCartScore(results: CartItemAudit[]): CartScoreSummary {
  let weighted = 0;
  let scoredQuantity = 0;
  let scoredLines = 0;
  let totalValue = 0;
  let pricedLines = 0;
  let totalQuantity = 0;

  for (const r of results) {
    const qty = Math.max(1, r.item.quantity);
    totalQuantity += qty;
    if (r.item.price_inr !== null) {
      // price_inr is the line total as displayed in the cart screenshot.
      totalValue += r.item.price_inr;
      pricedLines++;
    }
    if (r.status === "scored" && r.report) {
      weighted += r.report.score * qty;
      scoredQuantity += qty;
      scoredLines++;
    }
  }

  return {
    score: scoredQuantity > 0 ? Math.round(weighted / scoredQuantity) : null,
    itemLines: results.length,
    totalQuantity,
    scoredLines,
    scoredQuantity,
    noDataLines: results.length - scoredLines,
    totalValueInr: pricedLines > 0 ? Math.round(totalValue) : null,
    pricedLines,
  };
}
