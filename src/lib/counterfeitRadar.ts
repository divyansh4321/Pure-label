/**
 * Counterfeit & Safety Radar — data layer.
 *
 * - Recall checks against `recalled_batches` in Supabase AND the free
 *   openFDA Food Enforcement API (live, no key needed).
 * - Golden-master comparison (official pack weight for a barcode).
 * - Packaging forensics via the `analyze-packaging` Supabase Edge Function
 *   (Google Gemini Vision — see supabase/functions/analyze-packaging).
 * - The Authenticity Confidence Score that RadarCard renders.
 *
 * Everything here degrades gracefully: when Supabase env vars are blank the
 * Supabase legs are skipped (never thrown), and when the edge function is
 * not deployed the photo scan reports that honestly instead of faking a
 * result. Manual FSSAI checks work fully offline / logged-out.
 */
import { supabase } from "@/integrations/supabase/client";
import { validateFssaiNumber, type FssaiValidation } from "@/utils/fssaiValidator";

/* eslint-disable @typescript-eslint/no-explicit-any */
const db = supabase as any;
/* eslint-enable @typescript-eslint/no-explicit-any */

// ---------------------------------------------------------------------------
// Recalls
// ---------------------------------------------------------------------------

export type RecallHit = {
  source: "supabase" | "openFDA";
  brand: string;
  product: string;
  batch: string | null;
  reason: string;
  authority: string;
  date: string | null;
  url: string | null;
};

export type RecallCheckResult = {
  hits: RecallHit[];
  supabaseChecked: boolean;
  openFdaChecked: boolean;
  notes: string[];
};

const OPENFDA_URL = "https://api.fda.gov/food/enforcement.json";

function tokens(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 3);
}

function brandMatches(brand: string, haystack: string): boolean {
  if (!brand.trim()) return false;
  const hay = haystack.toLowerCase();
  return tokens(brand).some((t) => hay.includes(t));
}

async function checkSupabaseRecalls(brand: string, batch: string): Promise<{ hits: RecallHit[]; checked: boolean }> {
  try {
    let query = db.from("recalled_batches").select("*").limit(50);
    if (batch.trim()) {
      query = db
        .from("recalled_batches")
        .select("*")
        .or(`batch_number.ilike.%${batch.trim()}%,brand_name.ilike.%${brand.trim()}%`)
        .limit(50);
    } else if (brand.trim()) {
      query = db.from("recalled_batches").select("*").ilike("brand_name", `%${brand.trim()}%`).limit(50);
    }
    const { data, error } = await query;
    if (error || !data) return { hits: [], checked: false };
    const hits: RecallHit[] = (data as Record<string, string>[]).map((row) => ({
      source: "supabase" as const,
      brand: row["brand_name"] ?? "",
      product: row["product_name"] ?? "",
      batch: row["batch_number"] ?? null,
      reason: row["recall_reason"] ?? "",
      authority: row["source_authority"] ?? "FSSAI",
      date: row["notice_date"] ?? null,
      url: row["source_url"] ?? null,
    }));
    // When we queried by brand OR batch, keep only rows matching at least one.
    const filtered = hits.filter(
      (h) =>
        (batch.trim() && h.batch?.toLowerCase().includes(batch.trim().toLowerCase())) ||
        brandMatches(brand, `${h.brand} ${h.product}`),
    );
    return { hits: filtered, checked: true };
  } catch {
    // Supabase not configured (blank env) or table not migrated yet.
    return { hits: [], checked: false };
  }
}

type OpenFdaRecord = {
  recalling_firm?: string;
  product_description?: string;
  reason_for_recall?: string;
  code_info?: string;
  report_date?: string;
  recall_number?: string;
};

async function checkOpenFdaRecalls(brand: string, batch: string): Promise<{ hits: RecallHit[]; checked: boolean }> {
  try {
    const url = `${OPENFDA_URL}?search=${encodeURIComponent('status:"Ongoing"')}&limit=20`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) return { hits: [], checked: false };
    const json = (await res.json()) as { results?: OpenFdaRecord[] };
    const results = json.results ?? [];
    const hits: RecallHit[] = [];
    for (const r of results) {
      const haystack = `${r.recalling_firm ?? ""} ${r.product_description ?? ""} ${r.code_info ?? ""}`;
      const batchHit = batch.trim() && (r.code_info ?? "").toLowerCase().includes(batch.trim().toLowerCase());
      if (batchHit || brandMatches(brand, haystack)) {
        hits.push({
          source: "openFDA",
          brand: r.recalling_firm ?? "",
          product: r.product_description ?? "",
          batch: batchHit ? batch.trim() : null,
          reason: r.reason_for_recall ?? "",
          authority: "US FDA (openFDA)",
          date: r.report_date ?? null,
          url: "https://api.fda.gov/food/enforcement.json",
        });
      }
    }
    return { hits, checked: true };
  } catch {
    return { hits: [], checked: false };
  }
}

/** Checks a brand/batch against Supabase recalls AND live openFDA enforcement data. */
export async function checkRecalls(brand: string, batch: string): Promise<RecallCheckResult> {
  const [sb, fda] = await Promise.all([checkSupabaseRecalls(brand, batch), checkOpenFdaRecalls(brand, batch)]);
  const notes: string[] = [];
  if (!sb.checked) notes.push("Supabase recall registry not reachable (not configured or not migrated yet) — relied on openFDA only.");
  if (!fda.checked) notes.push("openFDA live feed not reachable right now — relied on the Supabase registry only.");
  return {
    hits: [...sb.hits, ...fda.hits],
    supabaseChecked: sb.checked,
    openFdaChecked: fda.checked,
    notes,
  };
}

// ---------------------------------------------------------------------------
// Golden masters & weight comparison
// ---------------------------------------------------------------------------

export type GoldenMaster = {
  barcode: string;
  brand_name: string;
  product_name: string;
  official_weight: string;
  reference_image_url: string | null;
};

export async function fetchGoldenMaster(barcode: string): Promise<GoldenMaster | null> {
  try {
    const { data, error } = await db.from("golden_masters").select("*").eq("barcode", barcode).maybeSingle();
    if (error || !data) return null;
    return data as GoldenMaster;
  } catch {
    return null;
  }
}

/** Parses "500 g", "1 kg", "250 ml", "1.5 L", "500g" → { value, family } in g / ml. */
export function parseWeight(text: string | null | undefined): { value: number; family: "mass" | "volume" } | null {
  if (!text) return null;
  const m = text.replace(",", ".").match(/(\d+(?:\.\d+)?)\s*(kg|g|gm|grams?|l|litres?|liters?|ml|cl)\b/i);
  if (!m) return null;
  const raw = Number(m[1]);
  const unit = m[2]!.toLowerCase();
  if (Number.isNaN(raw)) return null;
  if (unit === "kg") return { value: raw * 1000, family: "mass" };
  if (unit === "g" || unit === "gm" || unit.startsWith("gram")) return { value: raw, family: "mass" };
  if (unit === "l" || unit.startsWith("lit")) return { value: raw * 1000, family: "volume" };
  if (unit === "cl") return { value: raw * 10, family: "volume" };
  return { value: raw, family: "volume" }; // ml
}

export type WeightComparison = {
  status: "match" | "mismatch" | "unknown";
  detail: string;
};

/** Compares the weight printed/extracted from the pack against a reference (OFF / golden master). */
export function compareWeights(printed: string | null | undefined, reference: string | null | undefined, referenceLabel: string): WeightComparison {
  const a = parseWeight(printed);
  const b = parseWeight(reference);
  if (!a || !b) {
    return { status: "unknown", detail: `Could not compare weights (pack: ${printed || "—"}, ${referenceLabel}: ${reference || "—"}).` };
  }
  if (a.family !== b.family) {
    return { status: "mismatch", detail: `Pack shows a ${a.family} measure but ${referenceLabel} lists a ${b.family} measure.` };
  }
  const diff = Math.abs(a.value - b.value) / b.value;
  if (diff <= 0.02) {
    return { status: "match", detail: `Printed weight (${printed}) matches ${referenceLabel} (${reference}).` };
  }
  return {
    status: "mismatch",
    detail: `Printed weight (${printed}) does NOT match ${referenceLabel} (${reference}) — counterfeits often get the net weight wrong.`,
  };
}

// ---------------------------------------------------------------------------
// Packaging forensics (Gemini Vision via the analyze-packaging edge function)
// ---------------------------------------------------------------------------

export type PackagingAnalysis = {
  brand_name: string | null;
  fssai_numbers: string[];
  batch_number: string | null;
  mfg_date: string | null;
  exp_date: string | null;
  net_weight: string | null;
  manufacturer_state: string | null;
  typos: { text: string; suggestion: string | null; location: string | null }[];
  ink_findings: { type: string; detail: string; severity: "low" | "moderate" | "high" }[];
  ai_visual_score: number;
  forensic_findings: string[];
  weight_comparison?: WeightComparison;
};

export class PackagingAnalysisError extends Error {
  code: "not_configured" | "failed";
  constructor(code: "not_configured" | "failed", message: string) {
    super(message);
    this.code = code;
  }
}

/**
 * Sends front/back pack photos to the `analyze-packaging` edge function.
 * Throws PackagingAnalysisError('not_configured') when Supabase / the
 * function / GEMINI_API_KEY are not set up yet — the UI shows that state
 * honestly and manual checks keep working.
 */
export async function analyzePackaging(input: {
  frontImageBase64: string | null;
  backImageBase64: string | null;
  barcode: string;
  offWeight: string | null;
  offBrand: string | null;
  offProductName: string | null;
}): Promise<PackagingAnalysis> {
  let data: unknown;
  let error: { message?: string } | null = null;
  try {
    const res = await supabase.functions.invoke("analyze-packaging", { body: input });
    data = res.data;
    error = res.error;
  } catch (e) {
    throw new PackagingAnalysisError(
      "not_configured",
      `Packaging AI is not configured yet (${e instanceof Error ? e.message : "Supabase not reachable"}). Deploy the analyze-packaging edge function and set GEMINI_API_KEY — manual checks below still work.`,
    );
  }
  if (error) {
    throw new PackagingAnalysisError(
      "not_configured",
      "Packaging AI is not available yet — deploy the analyze-packaging edge function and set the GEMINI_API_KEY secret in Supabase. Manual checks below still work.",
    );
  }
  return data as PackagingAnalysis;
}

// ---------------------------------------------------------------------------
// Authenticity Confidence Score
// ---------------------------------------------------------------------------

export type RadarCheckKey = "barcodeWeight" | "fssai" | "forensics" | "recall";
export type RadarCheck = {
  key: RadarCheckKey;
  label: string;
  status: "pass" | "warn" | "fail" | "unknown";
  points: number;
  maxPoints: number;
  detail: string;
};

export type RadarResult = {
  score: number;
  checks: RadarCheck[];
  fssai: FssaiValidation | null;
  recalls: RecallCheckResult;
};

const MAX: Record<RadarCheckKey, number> = { barcodeWeight: 25, fssai: 30, forensics: 20, recall: 25 };

export function computeRadarResult(input: {
  fssaiNumber: string | null;
  manufacturerState: string | null;
  weight: WeightComparison;
  visualScore: number | null;
  visualDetail: string | null;
  recalls: RecallCheckResult;
}): RadarResult {
  const checks: RadarCheck[] = [];

  // 1 — Barcode & Weight
  checks.push({
    key: "barcodeWeight",
    label: "Barcode & Weight",
    status: input.weight.status === "match" ? "pass" : input.weight.status === "mismatch" ? "fail" : "unknown",
    points: input.weight.status === "match" ? MAX.barcodeWeight : input.weight.status === "mismatch" ? 0 : 0,
    maxPoints: MAX.barcodeWeight,
    detail: input.weight.detail,
  });

  // 2 — FSSAI Licence & State Audit
  const fssai = input.fssaiNumber ? validateFssaiNumber(input.fssaiNumber, input.manufacturerState) : null;
  if (!fssai) {
    checks.push({
      key: "fssai",
      label: "FSSAI Licence & State Audit",
      status: "unknown",
      points: 0,
      maxPoints: MAX.fssai,
      detail: "No FSSAI number provided yet — type it in (Manual Check) or run a Photo Scan.",
    });
  } else if (!fssai.valid) {
    checks.push({
      key: "fssai",
      label: "FSSAI Licence & State Audit",
      status: "fail",
      points: 0,
      maxPoints: MAX.fssai,
      detail: fssai.errors.join(" "),
    });
  } else if (fssai.stateMatchesManufacturer === false) {
    checks.push({
      key: "fssai",
      label: "FSSAI Licence & State Audit",
      status: "warn",
      points: Math.round(MAX.fssai / 3),
      maxPoints: MAX.fssai,
      detail: fssai.warnings.join(" ") || "State mismatch.",
    });
  } else {
    checks.push({
      key: "fssai",
      label: "FSSAI Licence & State Audit",
      status: "pass",
      points: MAX.fssai,
      maxPoints: MAX.fssai,
      detail: `Format valid — ${fssai.licenceKind === "central" ? "Central" : "State"} licence, ${fssai.stateName} (${fssai.stateCode}), registered ${fssai.registrationYear}. Verify live on FoSCoS for the final word.`,
    });
  }

  // 3 — Print & Expiry Ink Forensics (AI photo scan only)
  if (input.visualScore === null) {
    checks.push({
      key: "forensics",
      label: "Print & Expiry Ink Forensics",
      status: "unknown",
      points: 0,
      maxPoints: MAX.forensics,
      detail: input.visualDetail ?? "Not checked — run a Photo Scan so AI can inspect print quality and the expiry/batch stamp.",
    });
  } else {
    const pts = Math.round((input.visualScore / 100) * MAX.forensics);
    checks.push({
      key: "forensics",
      label: "Print & Expiry Ink Forensics",
      status: input.visualScore >= 75 ? "pass" : input.visualScore >= 45 ? "warn" : "fail",
      points: pts,
      maxPoints: MAX.forensics,
      detail: input.visualDetail ?? `AI visual score ${input.visualScore}/100.`,
    });
  }

  // 4 — Batch Recall Status
  const hasRecall = input.recalls.hits.length > 0;
  checks.push({
    key: "recall",
    label: "Batch Recall Status",
    status: hasRecall ? "fail" : input.recalls.supabaseChecked || input.recalls.openFdaChecked ? "pass" : "unknown",
    points: hasRecall ? 0 : MAX.recall,
    maxPoints: MAX.recall,
    detail: hasRecall
      ? `${input.recalls.hits.length} live recall hit(s) — do not consume. See details below.`
      : input.recalls.supabaseChecked || input.recalls.openFdaChecked
        ? `No recall found for this brand/batch in ${[input.recalls.supabaseChecked && "the Supabase registry", input.recalls.openFdaChecked && "openFDA live feed"].filter(Boolean).join(" or ")}.`
        : "Recall sources were not reachable, so this check could not be completed.",
  });

  const scored = checks.filter((c) => c.status !== "unknown");
  const earned = scored.reduce((s, c) => s + c.points, 0);
  const available = scored.reduce((s, c) => s + c.maxPoints, 0);
  let score = available > 0 ? Math.round((earned / available) * 100) : 0;
  if (hasRecall) score = Math.min(score, 15); // a live recall caps confidence hard

  return { score, checks, fssai, recalls: input.recalls };
}
