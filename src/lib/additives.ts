export type RiskLevel = "high" | "moderate" | "low";

export type AdditiveInfo = {
  /** E-number or canonical id */
  code: string;
  name: string;
  /** lowercase match keys found in ingredient text */
  aliases: string[];
  category: string;
  risk: RiskLevel;
  concern: string;
};

/**
 * Curated food-safety reference used to flag chemical additives,
 * preservatives and common adulterants in an ingredient list.
 */
export const ADDITIVES: AdditiveInfo[] = [
  {
    code: "E102",
    name: "Tartrazine",
    aliases: ["e102", "tartrazine", "fd&c yellow 5", "yellow 5"],
    category: "Synthetic colour",
    risk: "high",
    concern: "Azo dye linked to hyperactivity in children and hives in sensitive people.",
  },
  {
    code: "E110",
    name: "Sunset Yellow FCF",
    aliases: ["e110", "sunset yellow", "yellow 6", "fd&c yellow 6"],
    category: "Synthetic colour",
    risk: "high",
    concern: "Azo dye associated with allergic reactions and behavioural effects.",
  },
  {
    code: "E122",
    name: "Carmoisine",
    aliases: ["e122", "carmoisine", "azorubine"],
    category: "Synthetic colour",
    risk: "high",
    concern: "Azo dye restricted in several countries; may worsen asthma symptoms.",
  },
  {
    code: "E124",
    name: "Ponceau 4R",
    aliases: ["e124", "ponceau 4r", "cochineal red a"],
    category: "Synthetic colour",
    risk: "high",
    concern: "Azo dye on the Southampton six list for hyperactivity in children.",
  },
  {
    code: "E129",
    name: "Allura Red AC",
    aliases: ["e129", "allura red", "red 40", "fd&c red 40"],
    category: "Synthetic colour",
    risk: "high",
    concern: "Azo dye linked to attention issues; banned in some markets.",
  },
  {
    code: "E150d",
    name: "Sulphite ammonia caramel",
    aliases: ["e150d", "caramel colour iv", "caramel color iv", "sulphite ammonia caramel"],
    category: "Colour",
    risk: "moderate",
    concern: "Processing can form 4-MEI, a compound flagged for long-term exposure.",
  },
  {
    code: "E171",
    name: "Titanium dioxide",
    aliases: ["e171", "titanium dioxide"],
    category: "Whitening agent",
    risk: "high",
    concern: "Banned as a food additive in the EU over genotoxicity concerns.",
  },
  {
    code: "E200",
    name: "Sorbic acid",
    aliases: ["e200", "sorbic acid", "potassium sorbate", "e202"],
    category: "Preservative",
    risk: "low",
    concern: "Generally well tolerated; occasional skin irritation reported.",
  },
  {
    code: "E210",
    name: "Benzoic acid / benzoates",
    aliases: ["e210", "e211", "benzoic acid", "sodium benzoate", "potassium benzoate"],
    category: "Preservative",
    risk: "moderate",
    concern: "With vitamin C it can form benzene; may aggravate asthma and hives.",
  },
  {
    code: "E220",
    name: "Sulphur dioxide & sulphites",
    aliases: [
      "e220",
      "e221",
      "e223",
      "e224",
      "sulphur dioxide",
      "sulfur dioxide",
      "sodium metabisulphite",
      "sodium metabisulfite",
      "sulphites",
      "sulfites",
    ],
    category: "Preservative",
    risk: "moderate",
    concern: "Common trigger for asthma attacks; must be declared as an allergen.",
  },
  {
    code: "E249",
    name: "Nitrites (potassium/sodium)",
    aliases: ["e249", "e250", "sodium nitrite", "potassium nitrite"],
    category: "Curing preservative",
    risk: "high",
    concern: "Forms nitrosamines when heated; associated with colorectal cancer risk.",
  },
  {
    code: "E251",
    name: "Nitrates (sodium/potassium)",
    aliases: ["e251", "e252", "sodium nitrate", "potassium nitrate"],
    category: "Curing preservative",
    risk: "high",
    concern: "Converts to nitrites in the body; limit intake from cured meats.",
  },
  {
    code: "E320",
    name: "BHA",
    aliases: ["e320", "bha", "butylated hydroxyanisole"],
    category: "Antioxidant",
    risk: "high",
    concern: "Classified as possibly carcinogenic to humans (IARC 2B).",
  },
  {
    code: "E321",
    name: "BHT",
    aliases: ["e321", "bht", "butylated hydroxytoluene"],
    category: "Antioxidant",
    risk: "moderate",
    concern: "Endocrine-disruption signals in animal studies; restricted in infant food.",
  },
  {
    code: "E338",
    name: "Phosphoric acid & phosphates",
    aliases: ["e338", "e339", "e340", "e341", "e451", "e452", "phosphoric acid", "sodium phosphate"],
    category: "Acidifier / stabiliser",
    risk: "moderate",
    concern: "High phosphate load strains kidneys and bone mineral balance.",
  },
  {
    code: "E407",
    name: "Carrageenan",
    aliases: ["e407", "carrageenan"],
    category: "Thickener",
    risk: "moderate",
    concern: "Degraded forms are linked to gut inflammation in sensitive individuals.",
  },
  {
    code: "E621",
    name: "Monosodium glutamate",
    aliases: ["e621", "monosodium glutamate", "msg", "flavour enhancer 621"],
    category: "Flavour enhancer",
    risk: "moderate",
    concern: "Can trigger headaches and flushing in sensitive people; drives overeating.",
  },
  {
    code: "E627",
    name: "Disodium guanylate / inosinate",
    aliases: ["e627", "e631", "disodium guanylate", "disodium inosinate"],
    category: "Flavour enhancer",
    risk: "moderate",
    concern: "Purine-based; avoid with gout or uric-acid issues.",
  },
  {
    code: "E900",
    name: "Dimethylpolysiloxane",
    aliases: ["e900", "dimethylpolysiloxane", "dimethyl silicone"],
    category: "Anti-foaming agent",
    risk: "moderate",
    concern: "Industrial anti-foaming agent used in deep-frying oils.",
  },
  {
    code: "E951",
    name: "Aspartame",
    aliases: ["e951", "aspartame"],
    category: "Sweetener",
    risk: "moderate",
    concern: "IARC lists it as possibly carcinogenic; unsafe in phenylketonuria.",
  },
  {
    code: "E952",
    name: "Cyclamate",
    aliases: ["e952", "cyclamic acid", "sodium cyclamate"],
    category: "Sweetener",
    risk: "high",
    concern: "Banned in the US and removed from India's permitted list in 2016; bladder-tumour findings in animal studies.",
  },
  {
    code: "E954",
    name: "Saccharin",
    aliases: ["e954", "saccharin"],
    category: "Sweetener",
    risk: "moderate",
    concern: "Long-debated bladder-cancer signal; alters gut microbiota.",
  },
  {
    code: "TFA",
    name: "Partially hydrogenated fat",
    aliases: [
      "partially hydrogenated",
      "hydrogenated vegetable oil",
      "hydrogenated palm oil",
      "vanaspati",
      "trans fat",
    ],
    category: "Industrial trans fat",
    risk: "high",
    concern: "Trans fats raise LDL and cardiovascular risk; WHO calls for elimination.",
  },
  {
    code: "HFCS",
    name: "High-fructose corn syrup",
    aliases: ["high fructose corn syrup", "high-fructose corn syrup", "glucose-fructose syrup", "corn syrup solids"],
    category: "Refined sweetener",
    risk: "moderate",
    concern: "Linked to fatty liver and insulin resistance at habitual intakes.",
  },
  {
    code: "ADULT-SUDAN",
    name: "Sudan dye",
    aliases: ["sudan i", "sudan red", "sudan dye"],
    category: "Illegal adulterant",
    risk: "high",
    concern: "Industrial textile dye illegally used in spices; genotoxic carcinogen.",
  },
  {
    code: "ADULT-MELAMINE",
    name: "Melamine",
    aliases: ["melamine"],
    category: "Illegal adulterant",
    risk: "high",
    concern: "Used to fake protein content in dairy; causes kidney stones and failure.",
  },
  {
    code: "ADULT-BROMATE",
    name: "Potassium bromate",
    aliases: ["potassium bromate", "e924"],
    category: "Banned flour treatment",
    risk: "high",
    concern: "Banned in the EU, UK and India; classified as a possible carcinogen.",
  },
  {
    code: "ADULT-PARABEN",
    name: "Parabens",
    aliases: ["methylparaben", "propylparaben", "e214", "e216", "e218"],
    category: "Preservative",
    risk: "high",
    concern: "Endocrine-disrupting preservative not permitted in most foods.",
  },
];

export type AllergenKey =
  | "milk"
  | "gluten"
  | "peanuts"
  | "tree-nuts"
  | "soy"
  | "eggs"
  | "fish"
  | "shellfish"
  | "sesame"
  | "mustard";

export const ALLERGENS: { key: AllergenKey; label: string; aliases: string[] }[] = [
  {
    key: "milk",
    label: "Milk / dairy",
    aliases: ["milk", "butter", "cream", "cheese", "whey", "casein", "lactose", "ghee", "paneer", "yoghurt", "yogurt"],
  },
  {
    key: "gluten",
    label: "Gluten",
    aliases: ["wheat", "gluten", "barley", "rye", "malt", "semolina", "maida", "spelt", "durum", "atta"],
  },
  { key: "peanuts", label: "Peanuts", aliases: ["peanut", "groundnut", "arachis"] },
  {
    key: "tree-nuts",
    label: "Tree nuts",
    aliases: ["almond", "cashew", "walnut", "hazelnut", "pistachio", "pecan", "macadamia", "brazil nut"],
  },
  { key: "soy", label: "Soy", aliases: ["soy", "soya", "soybean", "tofu", "edamame"] },
  { key: "eggs", label: "Eggs", aliases: ["egg", "albumen", "ovalbumin", "mayonnaise"] },
  { key: "fish", label: "Fish", aliases: ["fish", "anchovy", "tuna", "salmon", "cod", "sardine"] },
  { key: "shellfish", label: "Shellfish", aliases: ["shrimp", "prawn", "crab", "lobster", "crustacean", "mollusc"] },
  { key: "sesame", label: "Sesame", aliases: ["sesame", "tahini", "til"] },
  { key: "mustard", label: "Mustard", aliases: ["mustard", "sarson"] },
];

export type ConditionKey = "diabetes" | "hypertension" | "celiac" | "ckd" | "pku" | "ibs" | "gout" | "pregnancy";

export const CONDITIONS: { key: ConditionKey; label: string; note: string }[] = [
  { key: "diabetes", label: "Diabetes", note: "Watches added sugars, syrups and total carbohydrate load." },
  { key: "hypertension", label: "Hypertension", note: "Watches sodium, salt and sodium-based additives." },
  { key: "celiac", label: "Celiac disease", note: "Blocks all gluten-containing grains and malt." },
  { key: "ckd", label: "Kidney disease", note: "Watches phosphate additives and potassium salts." },
  { key: "pku", label: "Phenylketonuria", note: "Blocks aspartame and phenylalanine sources." },
  { key: "ibs", label: "IBS / sensitive gut", note: "Watches carrageenan, polyols and sugar alcohols." },
  { key: "gout", label: "Gout", note: "Watches purine-based flavour enhancers and yeast extract." },
  { key: "pregnancy", label: "Pregnancy", note: "Watches nitrites, high caffeine and unpasteurised dairy." },
];
