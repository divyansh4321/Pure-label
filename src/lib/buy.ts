/** Quick-commerce search links for a product (Blinkit / Zepto). */
export type BuyLink = { store: "Blinkit" | "Zepto"; url: string };

function term(name: string, brand: string) {
  const cleaned = `${brand} ${name}`
    .replace(/\s+/g, " ")
    .replace(/[^\p{L}\p{N} %-]/gu, "")
    .trim()
    .slice(0, 60);
  return encodeURIComponent(cleaned || name.trim());
}

export function buyLinks(name: string, brand = ""): BuyLink[] {
  const q = term(name, brand);
  return [
    { store: "Blinkit", url: `https://blinkit.com/s/?q=${q}` },
    { store: "Zepto", url: `https://www.zeptonow.com/search?query=${q}` },
  ];
}
