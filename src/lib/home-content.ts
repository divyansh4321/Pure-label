import { AlertTriangle, HeartPulse, ScanLine, Sparkles } from "lucide-react";

export const STEPS = [
  {
    icon: ScanLine,
    title: "Scan the barcode",
    body: "Your camera decodes the barcode on-device and pulls the full ingredient and nutrition panel.",
  },
  {
    icon: AlertTriangle,
    title: "Cross-check the chemistry",
    body: "Every ingredient is matched against our additive, preservative and adulterant reference.",
  },
  {
    icon: HeartPulse,
    title: "Filter through your body",
    body: "Allergies, diabetes, hypertension, celiac and kidney rules raise instant personal alerts.",
  },
  {
    icon: Sparkles,
    title: "Swap to something cleaner",
    body: "We surface lower-additive products from the same category so you can put it back and move on.",
  },
];

export const FLAGS = [
  { label: "Sodium nitrite (E250)", note: "Forms nitrosamines when heated", tone: "high" },
  { label: "Tartrazine (E102)", note: "Azo dye linked to hyperactivity", tone: "high" },
  { label: "Monosodium glutamate (E621)", note: "Headache trigger in sensitive people", tone: "moderate" },
  { label: "Partially hydrogenated fat", note: "Industrial trans fat", tone: "high" },
];

export const TESTIMONIALS = [
  {
    name: "Ananya R.",
    initials: "AR",
    meta: "Celiac · switched brands after one scan",
    quote:
      "I scanned my usual bread and PureLabel flagged hidden gluten cross-contamination I never knew about. Two weeks later my bloating stopped completely.",
  },
  {
    name: "Marcus T.",
    initials: "MT",
    meta: "Type-2 diabetic · cut hidden sugars",
    quote:
      "The sugar warnings caught three 'sugar-free' products that were full of maltodextrin. My fasting glucose dropped 18 points in a month.",
  },
  {
    name: "Priya & Dev",
    initials: "PD",
    meta: "Parents of a peanut-allergic child",
    quote:
      "Scanning the school snack shelf used to take 20 minutes of label reading. Now it's one tap, and we caught two undeclared nut traces before they reached our son.",
  },
];
