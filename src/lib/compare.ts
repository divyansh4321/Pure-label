import { analyze, findAdditives, type ProductData, type Report } from "./analysis";
import { profileIsEmpty, type HealthProfile } from "./profile";

export type RowWinner = "a" | "b" | "tie" | "na";

export type CompareRow = {
  key: string;
  label: string;
  displayA: string;
  displayB: string;
  winner: RowWinner;
  detail?: string;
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

  if (va === null || vb === null) {
    return {
      row: { key, label, displayA: display(va), displayB: display(vb), winner: "na" },
      reason: null,
    };
  }

  const ra = roundTo(va, digits);
  const rb = roundTo(vb, digits);
  if (ra === rb) {
    return { row: { key, label, displayA: display(va), displayB: display(vb), winner: "tie" }, reason: null };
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
    row: { key, label, displayA: display(va), displayB: display(vb), winner: side },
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

  // --- Verdict ------------------------------------------------------------------
  const winsA = rows.filter((r) => r.winner === "a").length;
  const winsB = rows.filter((r) => r.winner === "b").length;
  const ties = rows.filter((r) => r.winner === "tie").length;
  const comparedRows = rows.filter((r) => r.winner !== "na").length;

  let winner: "a" | "b" | "tie";
  if (winsA !== winsB) {
    winner = winsA > winsB ? "a" : "b";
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
    ties,
    comparedRows,
    winner,
    winnerName,
    topReasons,
    differentCategory,
  };
}
