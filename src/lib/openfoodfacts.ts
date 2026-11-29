import type { ProductData } from "./analysis";

const FIELDS = [
  "code",
  "product_name",
  "brands",
  "image_front_url",
  "quantity",
  "categories_tags",
  "ingredients_text",
  "additives_tags",
  "allergens_tags",
  "traces_tags",
  "nova_group",
  "nutriscore_grade",
  "nutriments",
].join(",");

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Raw = any;

function num(value: unknown): number | null {
  const n = typeof value === "string" ? Number(value) : value;
  return typeof n === "number" && Number.isFinite(n) ? n : null;
}

function clean(tag: string) {
  return tag.replace(/^[a-z]{2}:/, "").replace(/-/g, " ");
}

export function mapProduct(raw: Raw, barcode: string): ProductData {
  const nutr = raw.nutriments ?? {};
  return {
    barcode: raw.code ?? barcode,
    name: raw.product_name?.trim() || "Unnamed product",
    brand: (raw.brands ?? "").split(",")[0]?.trim() ?? "",
    imageUrl: raw.image_front_url ?? null,
    quantity: raw.quantity ?? "",
    categories: (raw.categories_tags ?? []).slice(0, 6).map(clean),
    ingredientsText: raw.ingredients_text ?? "",
    additiveTags: (raw.additives_tags ?? []).map(clean),
    allergenTags: [...(raw.allergens_tags ?? []), ...(raw.traces_tags ?? [])].map(clean),
    novaGroup: num(raw.nova_group),
    nutriscore: raw.nutriscore_grade ?? null,
    nutrients: {
      sugars: num(nutr.sugars_100g),
      salt: num(nutr.salt_100g),
      sodium: num(nutr.sodium_100g),
      satFat: num(nutr["saturated-fat_100g"]),
      fat: num(nutr.fat_100g),
      fiber: num(nutr.fiber_100g),
      protein: num(nutr.proteins_100g),
      energy: num(nutr["energy-kcal_100g"]),
    },
  };
}

export class ProductNotFound extends Error {
  constructor(public barcode: string) {
    super(`No product found for barcode ${barcode}`);
  }
}

const productCache = new Map<string, Promise<ProductData>>();
const searchCache = new Map<string, Promise<ProductData[]>>();

/** Deduped + memoised lookup so repeat visits and back-navigation are instant. */
export function fetchProduct(barcode: string): Promise<ProductData> {
  const cached = productCache.get(barcode);
  if (cached) return cached;
  const promise = fetchProductUncached(barcode);
  productCache.set(barcode, promise);
  promise.catch(() => productCache.delete(barcode));
  return promise;
}

async function fetchProductUncached(barcode: string): Promise<ProductData> {
  const url = `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(barcode)}.json?fields=${FIELDS}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Lookup failed (${res.status})`);
  const json = (await res.json()) as Raw;
  if (json.status === 0 || !json.product) throw new ProductNotFound(barcode);
  return mapProduct(json.product, barcode);
}

export function searchProducts(query: string): Promise<ProductData[]> {
  const key = query.trim().toLowerCase();
  const cached = searchCache.get(key);
  if (cached) return cached;
  const promise = searchProductsUncached(query);
  searchCache.set(key, promise);
  promise.catch(() => searchCache.delete(key));
  return promise;
}

async function searchProductsUncached(query: string): Promise<ProductData[]> {
  const { searchProductsFn } = await import("./off.functions");
  return searchProductsFn({ data: { q: query } });
}

/** Cleaner options from the same category, ranked by Nutri-Score and additive count. */
export async function fetchAlternatives(product: ProductData): Promise<ProductData[]> {
  const category = product.categories[product.categories.length - 1];
  if (!category) return [];
  const url = `https://world.openfoodfacts.org/api/v2/search?categories_tags_en=${encodeURIComponent(
    category,
  )}&nutrition_grades_tags=a,b&page_size=18&fields=${FIELDS}`;
  const res = await fetch(url);
  if (!res.ok) return [];
  const json = (await res.json()) as Raw;
  return (json.products ?? [])
    .filter((p: Raw) => p.product_name && p.code !== product.barcode)
    .map((p: Raw) => mapProduct(p, p.code))
    .sort(
      (a: ProductData, b: ProductData) =>
        a.additiveTags.length - b.additiveTags.length ||
        (a.nutrients.sugars ?? 99) - (b.nutrients.sugars ?? 99),
    )
    .slice(0, 3);
}
