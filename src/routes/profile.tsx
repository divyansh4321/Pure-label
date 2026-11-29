import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Plus, Save, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ALLERGENS, CONDITIONS } from "@/lib/additives";
import { DIETS, EMPTY_PROFILE, useProfile, type HealthProfile } from "@/lib/profile";

export const Route = createFileRoute("/profile")({
  head: () => ({
    meta: [
      { title: "Health profile — personalised food warnings | PureLabel" },
      {
        name: "description",
        content:
          "Save your allergies, dietary rules and medical conditions so every barcode scan triggers instant personalised ingredient warnings.",
      },
      { property: "og:title", content: "Health profile — PureLabel" },
      {
        property: "og:description",
        content: "Allergies, diabetes, hypertension, celiac and more — checked automatically on every scan.",
      },
    ],
  }),
  component: ProfilePage,
});

function Chip({
  active,
  label,
  onClick,
}: {
  active: boolean;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`hover-press rounded-full border px-3.5 py-1.5 text-sm ${
        active
          ? "animate-pop-in border-primary bg-primary text-primary-foreground"
          : "border-border bg-card text-muted-foreground hover:border-primary/50 hover:text-foreground"
      }`}
    >
      {label}
    </button>
  );
}

function toggle<T>(list: T[], value: T): T[] {
  return list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
}

function ProfilePage() {
  const { profile, loaded, save } = useProfile();
  const [draft, setDraft] = useState<HealthProfile>(EMPTY_PROFILE);
  const [avoid, setAvoid] = useState("");

  useEffect(() => {
    if (loaded) setDraft(profile);
  }, [loaded, profile]);

  function commit(next: HealthProfile) {
    setDraft(next);
  }

  return (
    <div className="mx-auto max-w-4xl px-5 py-10">
      <p className="animate-fade-up text-eyebrow text-muted-foreground">Personalised health engine</p>
      <h1
        className="animate-blur-in mt-2 text-3xl font-semibold sm:text-4xl"
        style={{ animationDelay: "80ms" }}
      >
        Your health profile
      </h1>
      <p className="animate-fade-up mt-3 max-w-2xl text-muted-foreground" style={{ animationDelay: "160ms" }}>
        Everything here stays on this device. On each scan we cross-check the ingredient list against these
        rules and raise instant warnings.
      </p>

      <div className="mt-8 space-y-6">
        <Card className="animate-fade-up hover-lift" style={{ animationDelay: "200ms" }}>
          <CardHeader>
            <CardTitle className="text-base">Who is shopping</CardTitle>
            <CardDescription>Optional label so shared devices can tell profiles apart.</CardDescription>
          </CardHeader>
          <CardContent>
            <Label htmlFor="name" className="sr-only">
              Name
            </Label>
            <Input
              id="name"
              value={draft.name}
              placeholder="e.g. Rhythm"
              onChange={(e) => commit({ ...draft, name: e.target.value })}
              className="max-w-sm"
            />
          </CardContent>
        </Card>

        <Card className="animate-fade-up hover-lift" style={{ animationDelay: "290ms" }}>
          <CardHeader>
            <CardTitle className="text-base">Food allergies</CardTitle>
            <CardDescription>Any match triggers a red "do not consume" alert.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            {ALLERGENS.map((a) => (
              <Chip
                key={a.key}
                label={a.label}
                active={draft.allergies.includes(a.key)}
                onClick={() => commit({ ...draft, allergies: toggle(draft.allergies, a.key) })}
              />
            ))}
          </CardContent>
        </Card>

        <Card className="animate-fade-up hover-lift" style={{ animationDelay: "380ms" }}>
          <CardHeader>
            <CardTitle className="text-base">Dietary restrictions</CardTitle>
            <CardDescription>Preference-level rules, flagged as cautions.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            {DIETS.map((d) => (
              <Chip
                key={d.key}
                label={d.label}
                active={draft.diets.includes(d.key)}
                onClick={() => commit({ ...draft, diets: toggle(draft.diets, d.key) })}
              />
            ))}
          </CardContent>
        </Card>

        <Card className="animate-fade-up hover-lift" style={{ animationDelay: "470ms" }}>
          <CardHeader>
            <CardTitle className="text-base">Medical conditions</CardTitle>
            <CardDescription>Each condition adds its own ingredient and nutrient thresholds.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex flex-wrap gap-2">
              {CONDITIONS.map((c) => (
                <Chip
                  key={c.key}
                  label={c.label}
                  active={draft.conditions.includes(c.key)}
                  onClick={() => commit({ ...draft, conditions: toggle(draft.conditions, c.key) })}
                />
              ))}
            </div>
            <ul className="space-y-1.5 text-sm text-muted-foreground">
              {CONDITIONS.filter((c) => draft.conditions.includes(c.key)).map((c) => (
                <li key={c.key}>
                  <span className="text-foreground">{c.label}:</span> {c.note}
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>

        <Card className="animate-fade-up hover-lift" style={{ animationDelay: "560ms" }}>
          <CardHeader>
            <CardTitle className="text-base">Personal avoid list</CardTitle>
            <CardDescription>Anything else you never want in your basket.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <form
              className="flex max-w-md gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                const value = avoid.trim();
                if (!value) return;
                commit({ ...draft, avoidIngredients: [...new Set([...draft.avoidIngredients, value])] });
                setAvoid("");
              }}
            >
              <Input
                value={avoid}
                onChange={(e) => setAvoid(e.target.value)}
                placeholder="e.g. palm oil"
                aria-label="Ingredient to avoid"
              />
              <Button type="submit" variant="secondary">
                <Plus className="size-4" /> Add
              </Button>
            </form>
            <div className="flex flex-wrap gap-2">
              {draft.avoidIngredients.map((item) => (
                <span
                  key={item}
                  className="flex items-center gap-2 rounded-full border border-border bg-secondary px-3 py-1 text-sm"
                >
                  {item}
                  <button
                    type="button"
                    aria-label={`Remove ${item}`}
                    onClick={() =>
                      commit({
                        ...draft,
                        avoidIngredients: draft.avoidIngredients.filter((i) => i !== item),
                      })
                    }
                  >
                    <Trash2 className="size-3.5 text-muted-foreground" />
                  </button>
                </span>
              ))}
            </div>
          </CardContent>
        </Card>

        <div className="flex flex-wrap items-center gap-3">
          <Button
            onClick={() => {
              save(draft);
              toast.success("Health profile saved", {
                description: "Future scans will use these rules.",
              });
            }}
          >
            <Save className="size-4" /> Save profile
          </Button>
          <Button
            variant="ghost"
            onClick={() => {
              save(EMPTY_PROFILE);
              setDraft(EMPTY_PROFILE);
              toast("Profile cleared");
            }}
          >
            Clear everything
          </Button>
        </div>
      </div>
    </div>
  );
}
