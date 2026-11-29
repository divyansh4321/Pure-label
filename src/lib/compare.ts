import { analyze, findAdditives, type ProductData, type Report } from "./analysis";
import { profileIsEmpty, type HealthProfile } from "./profile";

export type RowWinner = "a" | "b" | "tie" | "na";

/** "high" = above the UK FSA red traffic-light level; "extreme" = far above it. */
export type FlagLevel = "high" | "extreme";

export type NutrientFlag = {
  key: string;
  label: string;
  level: FlagLevel;
  /** e.g. "56.3 g / 100 g" */
  display: string;
};

export type CompareRow = {
  key: string;
  label: string;
  displayA: string;
  displayB: string;
  winner: RowWinner;
  detail?: string;
  /** Red-flag level of side A's value on this row, when it crosses a limit. */
  flagA?: FlagLevel;
  /** Red-flag level of side B's value on this row, when it crosses a limit. */
  flagB?: FlagLevel;
};

export type CompareSection = {
  title: string;
  rows: CompareRow[];
};

export type ComparisonResult = {
  a: { product: ProductData; report: Report };
  b: { product: ProductData; report: Report };
  sections: CompareSection[];
  /** All rows, flattened in display order. */
  rows: CompareRow[];
  winsA: number;
  winsB: number;
  /** Weighted verdict points (major risks count more; red flags subtract). */
  pointsA: number;
  pointsB: number;
  /** Nutrients whose per-100 g value crosses a high/extreme limit, per side. */
  flagsA: NutrientFlag[];
  flagsB: NutrientFlag[];
  ties: number;
  /** Rows that could actually be compared (winner !== "na"). */
  comparedRows: number;
  winner: "a" | "b" | "tie";
  /** Display name of the winning product, or null on a tie. */
  winnerName: string | null;
  /** Up to 3 decisive differences, phrased from the winner's side. */
  topReasons: string[];
  /** True when the two products share no category — comparison is indicative only. */
  differentCategory: boolean;
};

type ReasonCandidate = {
  side: "a" | "b";
  /** Decisiveness ranking — bigger means a more meaningful difference. */
  gap: number;
  text: string;
};

const NO_DATA = "No data";

/**
 * Universal red-flag limits per 100 g — the same for every product.
 * "high" follows the UK Food Standards Agency red traffic-light thresholds;
 * "extreme" is set well beyond them. A flag never depends on the other
 * product: it marks an objectively large amount.
 */
const FLAG_LIMITS: Record<string, { label: string; digits: number; high: number; extreme: number }> = {
  sugar: { label: "Sugar", digits: 1, high: 22.5, extreme: 40 },
  salt: { label: "Salt", digits: 2, high: 1.5, extreme: 2.5 },
  satfat: { label: "Saturated fat", digits: 1, high: 5, extreme: 10 },
  fat: { label: "Total fat", digits: 1, high: 17.5, extreme: 30 },
};

function flagLevel(key: string, v: number | null): FlagLevel | undefined {
  const lim = FLAG_LIMITS[key];
  if (!lim || v === null) return undefined;
  if (v > lim.extreme) return "extreme";
  if (v > lim.high) return "high";
  return undefined;
}

/** How much each row counts in the verdict — major risks outweigh minor wins. */
const ROW_WEIGHTS: Record<string, number> = {
  score: 3,
  profile: 3,
  sugar: 3,
  salt: 3,
  satfat: 2,
  fat: 1,
  protein: 1,
  fiber: 1,
  energy: 1,
  additives: 2,
  "additives-risky": 2,
  nova: 2,
  nutriscore: 2,
};

function roundTo(value: number, digits: number): number {
  const f = 10 ** digits;
  return Math.round(value * f) / f;
}

function pctLess(winnerValue: number, loserValue: number): number {
  if (loserValue <= 0) return 0;
  return Math.round(((loserValue - winnerValue) / loserValue) * 100);
}

function pctMore(winnerValue: number, loserValue: number): number {
  if (loserValue <= 0) return winnerValue > 0 ? 100 : 0;
  return Math.round(((winnerValue - loserValue) / loserValue) * 100);
}

/** A per-100g nutrient row. Returns the row plus an optional verdict-reason candidate. */
function nutrientRow(args: {
  key: string;
  label: string;
  va: number | null;
  vb: number | null;
  lowerBetter: boolean;
  unit: string;
  digits: number;
  reasonLess: (pct: number) => string;
  reasonMore: (pct: number) => string;
}): { row: CompareRow; reason: ReasonCandidate | null } {
  const { key, label, va, vb, lowerBetter, unit, digits } = args;
  const display = (v: number | null) => (v === null ? NO_DATA : `${v.toFixed(digits)} ${unit}`);
  const flagA = flagLevel(key, va);
  const flagB = flagLevel(key, vb);
  const flags = {
    ...(flagA ? { flagA } : {}),
    ...(flagB ? { flagB } : {}),
  };

  if (va === null || vb === null) {
    return {
      row: { key, label, displayA: display(va), displayB: display(vb), winner: "na", ...flags },
      reason: null,
    };
  }

  const ra = roundTo(va, digits);
  const rb = roundTo(vb, digits);
  if (ra === rb) {
    return { row: { key, label, displayA: display(va), displayB: display(vb), winner: "tie", ...flags }, reason: null };
  }

  const aWins = lowerBetter ? ra < rb : ra > rb;
  const side: "a" | "b" = aWins ? "a" : "b";
  const winnerValue = aWins ? va : vb;
  const loserValue = aWins ? vb : va;
  const gap = lowerBetter
    ? loserValue > 0
      ? (loserValue - winnerValue) / loserValue
      : 0
    : loserValue > 0
      ? (winnerValue - loserValue) / winnerValue
      : 1;
  const text = lowerBetter ? args.reasonLess(pctLess(winnerValue, loserValue)) : args.reasonMore(pctMore(winnerValue, loserValue));

  return {
    row: { key, label, displayA: display(va), displayB: display(vb), winner: side, ...flags },
    reason: { side, gap, text },
  };
}

function countRow(args: {
  key: string;
  label: string;
  ca: number;
  cb: number;
  format: (n: number) => string;
  reason: (diff: number, winnerCount: number) => string;
  gapScale?: number;
}): { row: CompareRow; reason: ReasonCandidate | null } {
  const { key, label, ca, cb, format } = args;
  if (ca === cb) {
    return {
      row: { key, label, displayA: format(ca), displayB: format(cb), winner: "tie" },
      reason: null,
    };
  }
  const side: "a" | "b" = ca < cb ? "a" : "b";
  const diff = Math.abs(ca - cb);
  const gap = (diff / Math.max(ca, cb, 1)) * (args.gapScale ?? 1);
  return {
    row: { key, label, displayA: format(ca), displayB: format(cb), winner: side },
    reason: { side, gap, text: args.reason(diff, side === "a" ? ca : cb) },
  };
}

const NOVA_LABELS: Record<number, string> = {
  1: "minimally processed",
  2: "culinary ingredients",
  3: "processed",
  4: "ultra-processed",
};

function shortName(p: ProductData): string {
  const name = p.brand && !p.name.toLowerCase().startsWith(p.brand.toLowerCase()) ? `${p.brand} ${p.name}` : p.name;
  return name.length > 28 ? `${name.slice(0, 27)}…` : name;
}

/**
 * Head-to-head comparison of two products using the same analysis engine as
 * barcode scans. Missing data is never guessed: the row is marked "na" and
 * excluded from the verdict.
 */
export function compareProducts(a: ProductData, b: ProductData, profile: HealthProfile): ComparisonResult {
  const reportA = analyze(a, profile);
  const reportB = analyze(b, profile);
  const reasons: ReasonCandidate[] = [];

  // --- Overall safety score -------------------------------------------------
  const scoreRow: CompareRow = {
    key: "score",
    label: "Safety score",
    displayA: `${reportA.score} / 100`,
    displayB: `${reportB.score} / 100`,
    winner: reportA.score === reportB.score ? "tie" : reportA.score > reportB.score ? "a" : "b",
  };
  if (scoreRow.winner !== "tie") {
    const side = scoreRow.winner as "a" | "b";
    const w = side === "a" ? reportA.score : reportB.score;
    const l = side === "a" ? reportB.score : reportA.score;
    reasons.push({ side, gap: Math.abs(reportA.score - reportB.score) / 100, text: `Safety score ${w} vs ${l}` });
  }

  // --- Personal profile safety ----------------------------------------------
  let profileRow: CompareRow;
  if (profileIsEmpty(profile)) {
    profileRow = {
      key: "profile",
      label: "For your profile",
      displayA: "No profile set",
      displayB: "No profile set",
      winner: "na",
      detail: "Set up a health profile to compare personal safety",
    };
  } else {
    const alertsA = reportA.alerts.length;
    const alertsB = reportB.alerts.length;
    const fmtAlerts = (n: number) => (n === 0 ? "Safe for your profile" : n === 1 ? "1 personal alert" : `${n} personal alerts`);
    const winner: RowWinner = alertsA === alertsB ? "tie" : alertsA < alertsB ? "a" : "b";
    profileRow = {
      key: "profile",
      label: "For your profile",
      displayA: fmtAlerts(alertsA),
      displayB: fmtAlerts(alertsB),
      winner,
    };
    if (winner !== "tie") {
      const loserAlerts = winner === "a" ? reportB.alerts : reportA.alerts;
      const loserCount = winner === "a" ? alertsB : alertsA;
      if (loserAlerts[0]) profileRow.detail = `Flagged on the other: ${loserAlerts[0].title}`;
      reasons.push({
        side: winner,
        gap: 2, // personal safety always outranks nutrient gaps
        text:
          loserCount === 1
            ? "Safe for your profile — the other has a personal alert"
            : `Safe for your profile — the other has ${loserCount} personal alerts`,
      });
    }
  }

  // --- Nutrition per 100 g ----------------------------------------------------
  const nA = a.nutrients;
  const nB = b.nutrients;
  const nutrition = [
    nutrientRow({
      key: "sugar", label: "Sugar", va: nA.sugars, vb: nB.sugars, lowerBetter: true, unit: "g", digits: 1,
      reasonLess: (p) => (p >= 100 ? "No sugar at all" : `${p}% less sugar`),
      reasonMore: (p) => `${p}% more sugar`,
    }),
    nutrientRow({
      key: "salt", label: "Salt", va: nA.salt, vb: nB.salt, lowerBetter: true, unit: "g", digits: 2,
      reasonLess: (p) => (p >= 100 ? "No salt at all" : `${p}% less salt`),
      reasonMore: (p) => `${p}% more salt`,
    }),
    nutrientRow({
      key: "satfat", label: "Saturated fat", va: nA.satFat, vb: nB.satFat, lowerBetter: true, unit: "g", digits: 1,
      reasonLess: (p) => `${p}% less saturated fat`,
      reasonMore: (p) => `${p}% more saturated fat`,
    }),
    nutrientRow({
      key: "fat", label: "Total fat", va: nA.fat, vb: nB.fat, lowerBetter: true, unit: "g", digits: 1,
      reasonLess: (p) => `${p}% less fat`,
      reasonMore: (p) => `${p}% more fat`,
    }),
    nutrientRow({
      key: "protein", label: "Protein", va: nA.protein, vb: nB.protein, lowerBetter: false, unit: "g", digits: 1,
      reasonLess: (p) => `${p}% less protein`,
      reasonMore: (p) => `${p}% more protein`,
    }),
    nutrientRow({
      key: "fiber", label: "Fiber", va: nA.fiber, vb: nB.fiber, lowerBetter: false, unit: "g", digits: 1,
      reasonLess: (p) => `${p}% less fiber`,
      reasonMore: (p) => `${p}% more fiber`,
    }),
    nutrientRow({
      key: "energy", label: "Energy", va: nA.energy, vb: nB.energy, lowerBetter: true, unit: "kcal", digits: 0,
      reasonLess: (p) => `${p}% fewer calories`,
      reasonMore: (p) => `${p}% more calories`,
    }),
  ];
  for (const r of nutrition) if (r.reason) reasons.push(r.reason);

  // --- Processing & additives -------------------------------------------------
  const additivesA = findAdditives(a);
  const additivesB = findAdditives(b);
  const additivesTotal = countRow({
    key: "additives",
    label: "Additives found",
    ca: additivesA.length,
    cb: additivesB.length,
    format: (n) => (n === 0 ? "None found" : `${n}`),
    reason: (diff, winnerCount) => (winnerCount === 0 ? "No additives found at all" : diff === 1 ? "1 fewer additive" : `${diff} fewer additives`),
    gapScale: 0.9,
  });
  const riskyTotal = countRow({
    key: "additives-risky",
    label: "High-risk additives",
    ca: additivesA.filter((x) => x.risk === "high").length,
    cb: additivesB.filter((x) => x.risk === "high").length,
    format: (n) => (n === 0 ? "None" : `${n}`),
    reason: (diff, winnerCount) =>
      winnerCount === 0 ? "No high-risk additives" : diff === 1 ? "1 fewer high-risk additive" : `${diff} fewer high-risk additives`,
  });
  if (additivesTotal.reason) reasons.push(additivesTotal.reason);
  if (riskyTotal.reason) reasons.push(riskyTotal.reason);

  let novaRow: CompareRow;
  if (a.novaGroup === null || b.novaGroup === null) {
    novaRow = {
      key: "nova",
      label: "Processing (NOVA)",
      displayA: a.novaGroup === null ? NO_DATA : `NOVA ${a.novaGroup} — ${NOVA_LABELS[a.novaGroup] ?? ""}`,
      displayB: b.novaGroup === null ? NO_DATA : `NOVA ${b.novaGroup} — ${NOVA_LABELS[b.novaGroup] ?? ""}`,
      winner: "na",
    };
  } else {
    const winner: RowWinner = a.novaGroup === b.novaGroup ? "tie" : a.novaGroup < b.novaGroup ? "a" : "b";
    novaRow = {
      key: "nova",
      label: "Processing (NOVA)",
      displayA: `NOVA ${a.novaGroup} — ${NOVA_LABELS[a.novaGroup] ?? ""}`,
      displayB: `NOVA ${b.novaGroup} — ${NOVA_LABELS[b.novaGroup] ?? ""}`,
      winner,
    };
    if (winner !== "tie") {
      const w = winner === "a" ? a.novaGroup : b.novaGroup;
      const l = winner === "a" ? b.novaGroup : a.novaGroup;
      reasons.push({ side: winner, gap: 0.55, text: `Less processed — NOVA ${w} vs ${l}` });
    }
  }

  const gradeA = a.nutriscore && /^[a-e]$/i.test(a.nutriscore) ? a.nutriscore.toLowerCase() : null;
  const gradeB = b.nutriscore && /^[a-e]$/i.test(b.nutriscore) ? b.nutriscore.toLowerCase() : null;
  let nutriRow: CompareRow;
  if (gradeA === null || gradeB === null) {
    nutriRow = {
      key: "nutriscore",
      label: "Nutri-Score",
      displayA: gradeA === null ? NO_DATA : gradeA.toUpperCase(),
      displayB: gradeB === null ? NO_DATA : gradeB.toUpperCase(),
      winner: "na",
    };
  } else {
    const winner: RowWinner = gradeA === gradeB ? "tie" : gradeA < gradeB ? "a" : "b";
    nutriRow = {
      key: "nutriscore",
      label: "Nutri-Score",
      displayA: gradeA.toUpperCase(),
      displayB: gradeB.toUpperCase(),
      winner,
    };
    if (winner !== "tie") {
      const w = (winner === "a" ? gradeA : gradeB).toUpperCase();
      const l = (winner === "a" ? gradeB : gradeA).toUpperCase();
      const distance = Math.abs(gradeA.charCodeAt(0) - gradeB.charCodeAt(0));
      reasons.push({ side: winner, gap: 0.4 + 0.1 * distance, text: `Better Nutri-Score — ${w} vs ${l}` });
    }
  }

  const sections: CompareSection[] = [
    { title: "Overall", rows: [scoreRow, profileRow] },
    { title: "Nutrition per 100 g", rows: nutrition.map((r) => r.row) },
    { title: "Processing & additives", rows: [additivesTotal.row, riskyTotal.row, novaRow, nutriRow] },
  ];
  const rows = sections.flatMap((s) => s.rows);

  // --- Red flags (universal limits — identical for every product) --------------
  const flagsFor = (n: ProductData["nutrients"]): NutrientFlag[] => {
    const values: Record<string, number | null> = {
      sugar: n.sugars,
      salt: n.salt,
      satfat: n.satFat,
      fat: n.fat,
    };
    const out: NutrientFlag[] = [];
    for (const [key, lim] of Object.entries(FLAG_LIMITS)) {
      const v = values[key] ?? null;
      const level = flagLevel(key, v);
      if (level && v !== null) {
        out.push({ key, label: lim.label, level, display: `${v.toFixed(lim.digits)} g / 100 g` });
      }
    }
    return out;
  };
  const flagsA = flagsFor(a.nutrients);
  const flagsB = flagsFor(b.nutrients);

  // An extreme flag on one side only is a top-tier reason for the other side.
  const NUTRIENT_FIELD = { sugar: "sugars", salt: "salt", satfat: "satFat", fat: "fat" } as const;
  for (const key of Object.keys(FLAG_LIMITS)) {
    const lim = FLAG_LIMITS[key];
    if (!lim) continue;
    const field = NUTRIENT_FIELD[key as keyof typeof NUTRIENT_FIELD];
    const fa = flagsA.find((f) => f.key === key);
    const fb = flagsB.find((f) => f.key === key);
    if (fa?.level === "extreme" && fb?.level !== "extreme") {
      const other = b.nutrients[field];
      const vs = other !== null ? ` vs ${other.toFixed(lim.digits)} g / 100 g` : "";
      reasons.push({ side: "b", gap: 3, text: `Extreme ${fa.label.toLowerCase()} in the other (${fa.display}${vs})` });
    } else if (fb?.level === "extreme" && fa?.level !== "extreme") {
      const other = a.nutrients[field];
      const vs = other !== null ? ` vs ${other.toFixed(lim.digits)} g / 100 g` : "";
      reasons.push({ side: "a", gap: 3, text: `Extreme ${fb.label.toLowerCase()} in the other (${fb.display}${vs})` });
    }
  }

  // --- Verdict (weighted points — major risks outweigh minor wins) -------------
  const winsA = rows.filter((r) => r.winner === "a").length;
  const winsB = rows.filter((r) => r.winner === "b").length;
  const ties = rows.filter((r) => r.winner === "tie").length;
  const comparedRows = rows.filter((r) => r.winner !== "na").length;

  const rowPoints = (side: "a" | "b") =>
    rows.reduce((sum, r) => sum + (r.winner === side ? (ROW_WEIGHTS[r.key] ?? 1) : 0), 0);
  /**
   * Flag penalties: high −1, extreme −4. An extreme value that is also at
   * least DOUBLE the other product's amount costs a further −4 (a "knockout":
   * the amount is extreme even though a far lighter alternative exists).
   */
  const flagPenalty = (flags: NutrientFlag[], mine: ProductData["nutrients"], other: ProductData["nutrients"]) =>
    flags.reduce((sum, f) => {
      let p = f.level === "extreme" ? 4 : 1;
      if (f.level === "extreme") {
        const field = NUTRIENT_FIELD[f.key as keyof typeof NUTRIENT_FIELD];
        const mv = mine[field];
        const ov = other[field];
        if (mv !== null && ov !== null && ov > 0 && mv >= 2 * ov) p += 4;
      }
      return sum + p;
    }, 0);
  const rawA = rowPoints("a") - flagPenalty(flagsA, a.nutrients, b.nutrients);
  const rawB = rowPoints("b") - flagPenalty(flagsB, b.nutrients, a.nutrients);
  // Display points are shifted so the lower side reads 0 — margins stay exact.
  const base = Math.min(rawA, rawB, 0);
  const pointsA = rawA - base;
  const pointsB = rawB - base;

  let winner: "a" | "b" | "tie";
  if (rawA !== rawB) {
    winner = rawA > rawB ? "a" : "b";
  } else if (scoreRow.winner === "a" || scoreRow.winner === "b") {
    winner = scoreRow.winner;
  } else {
    winner = "tie";
  }
  const winnerName = winner === "tie" ? null : shortName(winner === "a" ? a : b);

  const sortedReasons = [...reasons].sort((x, y) => y.gap - x.gap);
  let topReasons: string[];
  if (winner === "tie") {
    topReasons = sortedReasons.slice(0, 3).map((r) => `${shortName(r.side === "a" ? a : b)}: ${r.text}`);
  } else {
    topReasons = sortedReasons
      .filter((r) => r.side === winner)
      .slice(0, 3)
      .map((r) => r.text);
  }

  const differentCategory =
    a.categories.length > 0 &&
    b.categories.length > 0 &&
    !a.categories.some((c) => b.categories.includes(c));

  return {
    a: { product: a, report: reportA },
    b: { product: b, report: reportB },
    sections,
    rows,
    winsA,
    winsB,
    pointsA,
    pointsB,
    flagsA,
    flagsB,
    ties,
    comparedRows,
    winner,
    winnerName,
    topReasons,
    differentCategory,
  };
}
