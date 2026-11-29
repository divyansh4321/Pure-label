import { analyze, type ProductData, type Report } from "./analysis";
import type { HealthProfile } from "./profile";

export type Suggestion = {
  product: ProductData;
  report: Report;
  gain: number;
  reasons: string[];
};

const categoryCache = new Map<string, Promise<ProductData[]>>();

function searchCategory(category: string): Promise<ProductData[]> {
  const key = category.toLowerCase();
  const cached = categoryCache.get(key);
  if (cached) return cached;
  const promise = searchCategoryUncached(category);
  categoryCache.set(key, promise);
  return promise;
}

// Open Food Facts search has no CORS headers, so this runs server-side.
async function searchCategoryUncached(category: string): Promise<ProductData[]> {
  const { searchCategoryFn } = await import("./off.functions");
  try {
    return await searchCategoryFn({ data: { category } });
  } catch {
    return [];
  }
}

function reasonsFor(base: Report, baseP: ProductData, alt: Report, altP: ProductData): string[] {
  const out: string[] = [];
  const addDrop = baseP.additiveTags.length - altP.additiveTags.length;
  if (addDrop > 0) out.push(`${addDrop} fewer additives`);
  if (base.flags.length - alt.flags.length > 0)
    out.push(`${base.flags.length - alt.flags.length} fewer safety flags`);
  const s1 = baseP.nutrients.sugars;
  const s2 = altP.nutrients.sugars;
  if (s1 !== null && s2 !== null && s1 - s2 >= 1) out.push(`${(s1 - s2).toFixed(1)} g less sugar / 100 g`);
  const sa1 = baseP.nutrients.salt;
  const sa2 = altP.nutrients.salt;
  if (sa1 !== null && sa2 !== null && sa1 - sa2 >= 0.1) out.push(`${(sa1 - sa2).toFixed(2)} g less salt / 100 g`);
  if (base.alerts.length > 0 && alt.alerts.length === 0) out.push("No alerts for your health profile");
  if (altP.nutriscore && (!baseP.nutriscore || altP.nutriscore < baseP.nutriscore))
    out.push(`Nutri-Score ${altP.nutriscore.toUpperCase()}`);
  if (altP.novaGroup !== null && baseP.novaGroup !== null && altP.novaGroup < baseP.novaGroup)
    out.push(`Less processed (NOVA ${altP.novaGroup})`);
  return out.slice(0, 4);
}

/**
 * Finds products in the same category, scores each with the same safety engine
 * (including the user's profile) and returns only genuinely cleaner options.
 */
export async function suggestAlternatives(
  product: ProductData,
  profile: HealthProfile,
): Promise<Suggestion[]> {
  const base = analyze(product, profile);
  const candidateCats = [...product.categories].reverse().slice(0, 3);
  if (candidateCats.length === 0) return [];

  // most specific category first, broader ones only as fallback
  const pools = await Promise.all(candidateCats.map(searchCategory));

  const seen = new Set<string>([product.barcode]);
  const suggestions: Suggestion[] = [];

  for (const pool of pools) {
    for (const cand of pool) {
      if (seen.has(cand.barcode)) continue;
      seen.add(cand.barcode);
      // skip sparse entries — an empty ingredient list would fake a clean score
      if (cand.ingredientsText.trim().length < 20) continue;
      const key = (t: string) => t.toLowerCase().replace(/[^a-z0-9]/g, "");
      const a = key(cand.name);
      const bKey = key(product.name);
      // skip the same product under another barcode / packaging variant
      if (bKey.length >= 4 && (a.includes(bKey) || bKey.includes(a))) continue;
      // skip records with impossible per-100g values (bad crowd-sourced data)
      const bad = ([cand.nutrients.sugars, cand.nutrients.salt, cand.nutrients.satFat] as (number | null)[]).some(
        (v) => v !== null && (v < 0 || v > 100),
      );
      if (bad) continue;
      const report = analyze(cand, profile);
      // never suggest something that trips the user's own allergy/condition alerts
      if (report.alerts.some((a) => a.severity === "critical")) continue;
      const gain = report.score - base.score;
      if (gain < 8) continue;
      suggestions.push({ product: cand, report, gain, reasons: reasonsFor(base, product, report, cand) });
    }
    if (suggestions.length >= 3) break;
  }

  return suggestions
    .sort((a, b) => b.report.score - a.report.score || a.product.additiveTags.length - b.product.additiveTags.length)
    .slice(0, 3);
}
