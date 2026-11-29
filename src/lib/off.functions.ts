import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { mapProduct } from "./openfoodfacts";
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

function mapAll(products: Raw[], skip?: string): ProductData[] {
  return products
    .filter((p: Raw) => p.product_name && p.code && p.code !== skip)
    .map((p: Raw) => mapProduct(p, p.code));
}

/**
 * Open Food Facts' search endpoints do not send CORS headers, so the browser
 * cannot call them directly. Running the request on the server also lets the
 * edge cache serve repeat searches instantly.
 */
export const searchProductsFn = createServerFn({ method: "GET" })
  .inputValidator((data: unknown) => z.object({ q: z.string().min(1).max(80) }).parse(data))
  .handler(async ({ data }): Promise<ProductData[]> => {
    const url =
      `https://world.openfoodfacts.org/cgi/search.pl?search_simple=1&action=process&json=1&page_size=12` +
      `&search_terms=${encodeURIComponent(data.q)}&fields=${FIELDS}`;
    const res = await fetch(url, { headers: { "user-agent": "PureLabel/1.0" } });
    if (!res.ok) throw new Error(`Search failed (${res.status})`);
    const json = (await res.json()) as Raw;
    return mapAll(json.products ?? []);
  });

export const searchCategoryFn = createServerFn({ method: "GET" })
  .inputValidator((data: unknown) => z.object({ category: z.string().min(1).max(80) }).parse(data))
  .handler(async ({ data }): Promise<ProductData[]> => {
    const url =
      `https://world.openfoodfacts.org/cgi/search.pl?action=process&json=1&page_size=40` +
      `&tagtype_0=categories&tag_contains_0=contains&tag_0=${encodeURIComponent(data.category)}` +
      `&sort_by=unique_scans_n&fields=${FIELDS}`;
    try {
      const res = await fetch(url, { headers: { "user-agent": "PureLabel/1.0" } });
      if (!res.ok) return [];
      const json = (await res.json()) as Raw;
      return mapAll(json.products ?? []).filter((p) => p.ingredientsText || p.nutrients.sugars !== null);
    } catch {
      return [];
    }
  });
