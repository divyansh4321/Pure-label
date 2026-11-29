import { useCallback, useEffect, useState } from "react";
import type { AllergenKey, ConditionKey } from "./additives";

export type DietKey = "vegetarian" | "vegan" | "halal" | "jain" | "low-sodium" | "no-added-sugar";

export const DIETS: { key: DietKey; label: string }[] = [
  { key: "vegetarian", label: "Vegetarian" },
  { key: "vegan", label: "Vegan" },
  { key: "halal", label: "Halal" },
  { key: "jain", label: "Jain" },
  { key: "low-sodium", label: "Low sodium" },
  { key: "no-added-sugar", label: "No added sugar" },
];

export type HealthProfile = {
  name: string;
  allergies: AllergenKey[];
  diets: DietKey[];
  conditions: ConditionKey[];
  avoidIngredients: string[];
};

export const EMPTY_PROFILE: HealthProfile = {
  name: "",
  allergies: [],
  diets: [],
  conditions: [],
  avoidIngredients: [],
};

const KEY = "purelabel.profile.v1";

export function readProfile(): HealthProfile {
  if (typeof window === "undefined") return EMPTY_PROFILE;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return EMPTY_PROFILE;
    return { ...EMPTY_PROFILE, ...(JSON.parse(raw) as Partial<HealthProfile>) };
  } catch {
    return EMPTY_PROFILE;
  }
}

export function writeProfile(profile: HealthProfile) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(KEY, JSON.stringify(profile));
  window.dispatchEvent(new Event("purelabel:profile"));
}

/** Reads the profile after hydration so SSR markup stays stable. */
export function useProfile() {
  const [profile, setProfile] = useState<HealthProfile>(EMPTY_PROFILE);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    setProfile(readProfile());
    setLoaded(true);
    const sync = () => setProfile(readProfile());
    window.addEventListener("purelabel:profile", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("purelabel:profile", sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const save = useCallback((next: HealthProfile) => {
    writeProfile(next);
    setProfile(next);
    // Mirror to the account when signed in so it follows the user.
    void import("./cloud-sync").then((m) => m.pushProfileToCloud(next)).catch(() => {});
  }, []);

  return { profile, loaded, save };
}

export function profileIsEmpty(p: HealthProfile) {
  return (
    p.allergies.length === 0 &&
    p.diets.length === 0 &&
    p.conditions.length === 0 &&
    p.avoidIngredients.length === 0
  );
}
