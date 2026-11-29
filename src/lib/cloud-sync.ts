import { supabase } from "@/integrations/supabase/client";
import { EMPTY_PROFILE, writeProfile, type DietKey, type HealthProfile } from "@/lib/profile";
import type { AllergenKey, ConditionKey } from "@/lib/additives";

/** Loads the signed-in user's saved health profile into local state. */
export async function pullProfileFromCloud(): Promise<HealthProfile | null> {
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return null;

  const { data, error } = await supabase
    .from("profiles")
    .select("display_name, allergies, diets, conditions, avoid_ingredients")
    .eq("id", auth.user.id)
    .maybeSingle();

  if (error || !data) return null;

  const profile: HealthProfile = {
    ...EMPTY_PROFILE,
    name: data.display_name ?? "",
    allergies: (data.allergies ?? []) as AllergenKey[],
    diets: (data.diets ?? []) as DietKey[],
    conditions: (data.conditions ?? []) as ConditionKey[],
    avoidIngredients: data.avoid_ingredients ?? [],
  };
  writeProfile(profile);
  return profile;
}

/** Saves the health profile to the account so it follows the user across devices. */
export async function pushProfileToCloud(profile: HealthProfile) {
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return;

  await supabase.from("profiles").upsert({
    id: auth.user.id,
    display_name: profile.name,
    allergies: profile.allergies,
    diets: profile.diets,
    conditions: profile.conditions,
    avoid_ingredients: profile.avoidIngredients,
  });
}

export type ScanHistoryEntry = {
  code: string;
  product_name: string;
  brand: string;
  image_url: string | null;
  score: number | null;
  flags: number | null;
  scanned_at: string;
};

export async function recordScan(entry: Omit<ScanHistoryEntry, "scanned_at">) {
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return;

  await supabase.from("scan_history").upsert(
    { ...entry, user_id: auth.user.id, scanned_at: new Date().toISOString() },
    { onConflict: "user_id,code" },
  );
}

export async function fetchScanHistory(limit = 8): Promise<ScanHistoryEntry[]> {
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return [];

  const { data } = await supabase
    .from("scan_history")
    .select("code, product_name, brand, image_url, score, flags, scanned_at")
    .order("scanned_at", { ascending: false })
    .limit(limit);

  return data ?? [];
}
