/**
 * Report a Reaction — anonymous, self-reported symptom reports per product.
 *
 * Privacy design (mirrors the Supabase backend):
 *  - Reports are tied to a persistent anonymous UUID stored only in this
 *    browser's localStorage — no name, no account, nothing identifying.
 *  - Raw rows are never publicly readable. Shoppers only see aggregates from
 *    the `reaction_notices` RPC, which returns a (symptom, shared-trait)
 *    group only once at least 3 distinct shoppers have reported it.
 *  - Linking health-profile traits to a report is explicit opt-in: only the
 *    traits the reporter ticks are stored.
 */
import { supabase } from "@/integrations/supabase/client";
import { ALLERGENS, CONDITIONS } from "./additives";
import type { HealthProfile } from "./profile";

/* eslint-disable @typescript-eslint/no-explicit-any */
const db = supabase as any;
/* eslint-enable @typescript-eslint/no-explicit-any */

// ---------------------------------------------------------------------------
// Vocabularies (must match the CHECK constraints in product_reactions.sql)
// ---------------------------------------------------------------------------

export const SYMPTOMS = [
  { key: "nausea", label: "Nausea" },
  { key: "stomach_pain", label: "Stomach pain" },
  { key: "bloating", label: "Bloating" },
  { key: "vomiting", label: "Vomiting" },
  { key: "diarrhea", label: "Diarrhoea" },
  { key: "rash", label: "Rash / hives" },
  { key: "headache", label: "Headache" },
  { key: "allergic_reaction", label: "Allergic reaction" },
  { key: "other", label: "Something else" },
] as const;

export type SymptomKey = (typeof SYMPTOMS)[number]["key"];

export const SEVERITIES = [
  { key: "mild", label: "Mild" },
  { key: "moderate", label: "Moderate" },
  { key: "severe", label: "Severe" },
] as const;

export type SeverityKey = (typeof SEVERITIES)[number]["key"];

export const ONSETS = [
  { key: "within_hour", label: "Within an hour" },
  { key: "same_day", label: "Later the same day" },
  { key: "next_day", label: "The next day" },
] as const;

export type OnsetKey = (typeof ONSETS)[number]["key"];

export function symptomLabel(key: string): string {
  return SYMPTOMS.find((s) => s.key === key)?.label ?? key;
}

export function severityLabel(key: string): string {
  return SEVERITIES.find((s) => s.key === key)?.label ?? key;
}

export function onsetLabel(key: string): string {
  return ONSETS.find((s) => s.key === key)?.label ?? key;
}

// ---------------------------------------------------------------------------
// Traits — a trait key is `allergy:<allergenKey>` or `condition:<conditionKey>`
// ---------------------------------------------------------------------------

export type Trait = { key: string; label: string };

/** All traits a profile could link to a report (allergies + conditions). */
export function profileTraits(profile: HealthProfile): Trait[] {
  const traits: Trait[] = [];
  for (const key of profile.allergies) {
    const allergen = ALLERGENS.find((a) => a.key === key);
    traits.push({ key: `allergy:${key}`, label: `${allergen?.label ?? key} allergy` });
  }
  for (const key of profile.conditions) {
    const condition = CONDITIONS.find((c) => c.key === key);
    traits.push({ key: `condition:${key}`, label: condition?.label ?? key });
  }
  return traits;
}

/**
 * Resolve a stored trait key back to a phrase that reads naturally inside
 * the notice sentence: "shoppers with a Milk / dairy allergy reported…",
 * "shoppers with IBS / sensitive gut reported…".
 */
export function traitLabel(traitKey: string): string {
  const [kind, key] = traitKey.split(":", 2);
  if (kind === "allergy") {
    const allergen = ALLERGENS.find((a) => a.key === key);
    return allergen ? `${allergen.label} allergy` : `${key ?? traitKey} allergy`;
  }
  if (kind === "condition") {
    const condition = CONDITIONS.find((c) => c.key === key);
    return condition?.label ?? key ?? traitKey;
  }
  return traitKey;
}

// ---------------------------------------------------------------------------
// Anonymous reporter identity
// ---------------------------------------------------------------------------

const REPORTER_KEY = "purelabel.reporterId";

/** Persistent anonymous reporter UUID for this browser; null during SSR. */
export function getReporterId(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const existing = window.localStorage.getItem(REPORTER_KEY);
    if (existing) return existing;
    const id =
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
            const r = (Math.random() * 16) | 0;
            const v = c === "x" ? r : (r & 0x3) | 0x8;
            return v.toString(16);
          });
    window.localStorage.setItem(REPORTER_KEY, id);
    return id;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Supabase calls
// ---------------------------------------------------------------------------

export type ReactionNotice = {
  symptom: string;
  trait: string;
  reportCount: number;
};

export async function submitReaction(input: {
  barcode: string;
  productName: string;
  symptom: SymptomKey;
  severity: SeverityKey;
  onset: OnsetKey;
  traits: string[];
}): Promise<{ ok: true }> {
  const reporterId = getReporterId();
  if (!reporterId) {
    throw new Error("Reporting isn't available in this browser right now. Please try again.");
  }
  try {
    // Submissions go through the submit_reaction RPC (SECURITY DEFINER):
    // with RLS on and no SELECT policy (raw reports stay private), Postgres
    // rejects a direct client upsert from the anon role.
    const { error } = await db.rpc("submit_reaction", {
      p_barcode: input.barcode,
      p_product_name: input.productName,
      p_reporter_id: reporterId,
      p_symptom: input.symptom,
      p_severity: input.severity,
      p_onset: input.onset,
      p_traits: input.traits,
    });
    if (error) throw error;
    return { ok: true };
  } catch {
    throw new Error("Reporting is unavailable right now. Your report was not saved — please try again later.");
  }
}

/**
 * Aggregate notices for a product, matched to the viewer's own trait keys.
 * Best-effort: any failure (offline, backend missing) returns [] so the
 * product page never breaks because of this feature.
 */
export async function fetchReactionNotices(barcode: string, traitKeys: string[]): Promise<ReactionNotice[]> {
  if (!barcode || traitKeys.length === 0) return [];
  try {
    const { data, error } = await db.rpc("reaction_notices", {
      p_barcode: barcode,
      p_traits: traitKeys,
    });
    if (error || !Array.isArray(data)) return [];
    return (data as Record<string, unknown>[]).map((row) => ({
      symptom: String(row["symptom"] ?? ""),
      trait: String(row["trait"] ?? ""),
      reportCount: Number(row["report_count"] ?? 0),
    }));
  } catch {
    return [];
  }
}
