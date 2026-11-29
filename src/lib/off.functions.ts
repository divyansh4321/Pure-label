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
    const headers = { "user-agent": "PureLabel/1.0" };
    // Open Food Facts' legacy cgi/search.pl endpoint is unreliable (frequent
    // 503 "Page temporarily unavailable"). Instead, find matching barcodes
    // through the dedicated search service, then hydrate each hit through
    // the stable product API — the same endpoint barcode lookups use.
    const searchUrl =
      `https://search.openfoodfacts.org/search?q=${encodeURIComponent(data.q)}` +
      `&page_size=8&fields=code`;
    let codes: string[] = [];
    let lastError: unknown = null;
    for (let attempt = 0; attempt < 2 && codes.length === 0; attempt++) {
      try {
        const res = await fetch(searchUrl, { headers });
        if (!res.ok) throw new Error(`Search failed (${res.status})`);
        const json = (await res.json()) as Raw;
        codes = (json.hits ?? [])
          .map((h: Raw) => (typeof h?.code === "string" ? h.code : null))
          .filter((c: string | null): c is string => !!c)
          .slice(0, 6);
        lastError = null;
      } catch (err) {
        lastError = err;
      }
    }
    if (codes.length === 0) {
      if (lastError) throw lastError instanceof Error ? lastError : new Error("Search failed");
      return [];
    }
    const products = await Promise.all(
      codes.map(async (code) => {
        try {
          const res = await fetch(
            `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}.json?fields=${FIELDS}`,
            { headers },
          );
          if (!res.ok) return null;
          const json = (await res.json()) as Raw;
          return json.status === 1 && json.product ? (json.product as Raw) : null;
        } catch {
          return null;
        }
      }),
    );
    return mapAll(products.filter(Boolean) as Raw[]);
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
