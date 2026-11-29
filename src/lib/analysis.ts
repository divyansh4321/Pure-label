import { ADDITIVES, ALLERGENS, CONDITIONS, type AdditiveInfo, type RiskLevel } from "./additives";
import type { HealthProfile } from "./profile";

export type ProductData = {
  barcode: string;
  name: string;
  brand: string;
  imageUrl: string | null;
  quantity: string;
  categories: string[];
  ingredientsText: string;
  additiveTags: string[];
  allergenTags: string[];
  novaGroup: number | null;
  nutriscore: string | null;
  nutrients: {
    sugars: number | null;
    salt: number | null;
    sodium: number | null;
    satFat: number | null;
    fat: number | null;
    fiber: number | null;
    protein: number | null;
    energy: number | null;
  };
};

export type Flag = {
  id: string;
  title: string;
  detail: string;
  severity: RiskLevel;
  kind: "additive" | "nutrition" | "processing";
  category: string;
};

export type PersonalAlert = {
  id: string;
  title: string;
  detail: string;
  severity: "critical" | "caution";
};

export type Report = {
  score: number;
  band: "clean" | "moderate" | "poor";
  headline: string;
  flags: Flag[];
  alerts: PersonalAlert[];
  cleanCount: number;
  ingredientCount: number;
};

const RISK_PENALTY: Record<RiskLevel, number> = { high: 18, moderate: 9, low: 3 };

function norm(text: string) {
  return ` ${text.toLowerCase().replace(/[_*[\]()]/g, " ").replace(/\s+/g, " ")} `;
}

function hasAlias(haystack: string, alias: string) {
  return haystack.includes(` ${alias} `) || haystack.includes(`${alias},`) || haystack.includes(` ${alias}`);
}

export function findAdditives(product: ProductData): AdditiveInfo[] {
  const text = norm(`${product.ingredientsText} ${product.additiveTags.join(" ")}`);
  const found: AdditiveInfo[] = [];
  for (const additive of ADDITIVES) {
    if (additive.aliases.some((alias) => hasAlias(text, alias))) found.push(additive);
  }
  return found;
}

export function splitIngredients(text: string): string[] {
  return text
    .split(/,|;|\.\s/)
    .map((part) => part.replace(/[()[\]]/g, " ").trim())
    .filter((part) => part.length > 1 && part.length < 60);
}

export function analyze(product: ProductData, profile: HealthProfile): Report {
  const flags: Flag[] = [];
  const additives = findAdditives(product);

  for (const a of additives) {
    flags.push({
      id: a.code,
      title: `${a.name}${a.code.startsWith("E") ? ` (${a.code})` : ""}`,
      detail: a.concern,
      severity: a.risk,
      kind: a.category.toLowerCase().includes("adulter") ? "additive" : "additive",
      category: a.category,
    });
  }

  const n = product.nutrients;
  if (n.sugars !== null && n.sugars >= 22.5) {
    flags.push({
      id: "nutri-sugar",
      title: `High sugar — ${n.sugars.toFixed(1)} g / 100 g`,
      detail: "Above the 22.5 g/100 g high-sugar threshold used by front-of-pack labelling.",
      severity: "high",
      kind: "nutrition",
      category: "Nutrition",
    });
  } else if (n.sugars !== null && n.sugars >= 10) {
    flags.push({
      id: "nutri-sugar-med",
      title: `Moderate sugar — ${n.sugars.toFixed(1)} g / 100 g`,
      detail: "Sits in the medium band; watch portion size across the day.",
      severity: "moderate",
      kind: "nutrition",
      category: "Nutrition",
    });
  }
  if (n.salt !== null && n.salt >= 1.5) {
    flags.push({
      id: "nutri-salt",
      title: `High salt — ${n.salt.toFixed(2)} g / 100 g`,
      detail: "Above the 1.5 g/100 g high-salt threshold; raises blood-pressure load.",
      severity: "high",
      kind: "nutrition",
      category: "Nutrition",
    });
  }
  if (n.satFat !== null && n.satFat >= 5) {
    flags.push({
      id: "nutri-satfat",
      title: `High saturated fat — ${n.satFat.toFixed(1)} g / 100 g`,
      detail: "Above the 5 g/100 g high band for saturated fat.",
      severity: "moderate",
      kind: "nutrition",
      category: "Nutrition",
    });
  }
  if (product.novaGroup === 4) {
    flags.push({
      id: "nova-4",
      title: "Ultra-processed formulation (NOVA 4)",
      detail: "Built largely from industrial ingredients rather than whole foods.",
      severity: "moderate",
      kind: "processing",
      category: "Processing",
    });
  }

  let score = 100;
  for (const a of additives) score -= RISK_PENALTY[a.risk];
  for (const f of flags.filter((f) => f.kind !== "additive")) {
    score -= f.severity === "high" ? 12 : 7;
  }
  if (!product.ingredientsText) score -= 8;
  score = Math.max(4, Math.min(100, Math.round(score)));

  const band: Report["band"] = score >= 75 ? "clean" : score >= 45 ? "moderate" : "poor";
  const headline =
    band === "clean"
      ? "Clean label — nothing serious detected"
      : band === "moderate"
        ? "Eat with awareness — some flagged ingredients"
        : "High concern — several risky ingredients";

  const ingredients = splitIngredients(product.ingredientsText);

  return {
    score,
    band,
    headline,
    flags: flags.sort((a, b) => RISK_PENALTY[b.severity] - RISK_PENALTY[a.severity]),
    alerts: personalAlerts(product, profile),
    cleanCount: Math.max(0, ingredients.length - additives.length),
    ingredientCount: ingredients.length,
  };
}

export function personalAlerts(product: ProductData, profile: HealthProfile): PersonalAlert[] {
  const alerts: PersonalAlert[] = [];
  const text = norm(`${product.ingredientsText} ${product.allergenTags.join(" ")} ${product.name}`);
  const additives = findAdditives(product);
  const hasAdditive = (code: string) => additives.some((a) => a.code === code);

  for (const key of profile.allergies) {
    const allergen = ALLERGENS.find((a) => a.key === key);
    if (!allergen) continue;
    const hit = allergen.aliases.find((alias) => hasAlias(text, alias));
    if (hit) {
      alerts.push({
        id: `allergy-${key}`,
        title: `Contains ${allergen.label.toLowerCase()}`,
        detail: `Matched "${hit}" in the ingredient list — you flagged this as an allergy.`,
        severity: "critical",
      });
    }
  }

  for (const raw of profile.avoidIngredients) {
    const needle = raw.trim().toLowerCase();
    if (needle.length > 1 && text.includes(needle)) {
      alerts.push({
        id: `avoid-${needle}`,
        title: `Contains ${raw.trim()}`,
        detail: "On your personal avoid list.",
        severity: "critical",
      });
    }
  }

  const n = product.nutrients;
  for (const key of profile.conditions) {
    const cond = CONDITIONS.find((c) => c.key === key);
    if (!cond) continue;
    if (key === "diabetes" && n.sugars !== null && n.sugars >= 10) {
      alerts.push({
        id: "cond-diabetes",
        title: `Sugar load is high for diabetes (${n.sugars.toFixed(1)} g / 100 g)`,
        detail: "Consider an unsweetened variant or a much smaller serving.",
        severity: n.sugars >= 22.5 ? "critical" : "caution",
      });
    }
    if (key === "hypertension" && n.salt !== null && n.salt >= 0.9) {
      alerts.push({
        id: "cond-htn",
        title: `Salt is high for blood-pressure management (${n.salt.toFixed(2)} g / 100 g)`,
        detail: "Sodium at this level makes daily targets hard to hold.",
        severity: n.salt >= 1.5 ? "critical" : "caution",
      });
    }
    if (key === "celiac") {
      const gluten = ALLERGENS.find((a) => a.key === "gluten")!;
      const hit = gluten.aliases.find((alias) => hasAlias(text, alias));
      if (hit) {
        alerts.push({
          id: "cond-celiac",
          title: "Gluten source detected",
          detail: `Matched "${hit}" — not safe with celiac disease.`,
          severity: "critical",
        });
      }
    }
    if (key === "ckd" && hasAdditive("E338")) {
      alerts.push({
        id: "cond-ckd",
        title: "Phosphate additives present",
        detail: "Added phosphates are absorbed almost fully and burden the kidneys.",
        severity: "critical",
      });
    }
    if (key === "pku" && (hasAdditive("E951") || text.includes("phenylalanine"))) {
      alerts.push({
        id: "cond-pku",
        title: "Aspartame / phenylalanine source",
        detail: "Must be avoided with phenylketonuria.",
        severity: "critical",
      });
    }
    if (key === "ibs" && (hasAdditive("E407") || /sorbitol|maltitol|xylitol|inulin/.test(text))) {
      alerts.push({
        id: "cond-ibs",
        title: "Gut irritants detected",
        detail: "Carrageenan or polyols commonly trigger bloating and cramping.",
        severity: "caution",
      });
    }
    if (key === "gout" && (hasAdditive("E627") || text.includes("yeast extract"))) {
      alerts.push({
        id: "cond-gout",
        title: "Purine-rich flavour enhancers",
        detail: "May raise uric acid and trigger a flare.",
        severity: "caution",
      });
    }
    if (key === "pregnancy" && (hasAdditive("E249") || hasAdditive("E251"))) {
      alerts.push({
        id: "cond-preg",
        title: "Cured with nitrites/nitrates",
        detail: "Usually advised against during pregnancy.",
        severity: "critical",
      });
    }
  }

  for (const diet of profile.diets) {
    if (diet === "vegan" && /milk|butter|cream|cheese|whey|casein|honey|egg|gelatin/.test(text)) {
      alerts.push({
        id: "diet-vegan",
        title: "Not vegan",
        detail: "Animal-derived ingredients detected.",
        severity: "caution",
      });
    }
    if (diet === "vegetarian" && /gelatin|lard|tallow|anchovy|fish|meat extract|carmine|e120/.test(text)) {
      alerts.push({
        id: "diet-veg",
        title: "Not vegetarian",
        detail: "Contains ingredients of animal slaughter origin.",
        severity: "caution",
      });
    }
    if (diet === "jain" && /onion|garlic|potato|carrot|ginger/.test(text)) {
      alerts.push({
        id: "diet-jain",
        title: "Contains root vegetables / alliums",
        detail: "Not compatible with a Jain diet.",
        severity: "caution",
      });
    }
    if (diet === "low-sodium" && n.salt !== null && n.salt >= 0.6) {
      alerts.push({
        id: "diet-sodium",
        title: `Salt above your low-sodium goal (${n.salt.toFixed(2)} g / 100 g)`,
        detail: "Look for a no-added-salt version.",
        severity: "caution",
      });
    }
    if (diet === "no-added-sugar" && /sugar|syrup|dextrose|maltodextrin|fructose/.test(text)) {
      alerts.push({
        id: "diet-sugar",
        title: "Added sweeteners present",
        detail: "Contains added sugar or syrup despite your preference.",
        severity: "caution",
      });
    }
  }

  const seen = new Set<string>();
  return alerts.filter((a) => (seen.has(a.id) ? false : (seen.add(a.id), true)));
}
