import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { FlaskConical, Plus, Save, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ALLERGENS, CONDITIONS } from "@/lib/additives";
import { DIETS, EMPTY_PROFILE, profileIsEmpty, useProfile, type HealthProfile } from "@/lib/profile";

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

/** One parameter block of the report: mono index + name on the left, findings on the right. */
function LabSection({
  no,
  title,
  flag,
  children,
  last = false,
}: {
  no: string;
  title: string;
  flag: string;
  children: React.ReactNode;
  last?: boolean;
}) {
  return (
    <section
      className={`grid gap-3 py-5 sm:grid-cols-[168px_1fr] sm:gap-5 ${last ? "" : "border-b border-dashed border-foreground/15"}`}
    >
      <div>
        <p className="font-mono text-[11px] tracking-[0.18em] text-muted-foreground">{no}</p>
        <h2 className="font-display mt-1 text-[15px] font-semibold tracking-wide">{title}</h2>
        <p className="mt-1 font-mono text-[11px] leading-relaxed text-muted-foreground">{flag}</p>
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  );
}

/** The round lab stamp that lands on the report once it holds any rules. */
function LabStamp({ active, rules }: { active: boolean; rules: number }) {
  return (
    <div
      aria-hidden
      className={`pointer-events-none flex size-[104px] shrink-0 rotate-[-9deg] flex-col items-center justify-center rounded-full border-[3px] text-center uppercase ${
        active ? "border-safe text-safe" : "border-warn text-warn"
      }`}
      style={{ boxShadow: "inset 0 0 0 2px var(--color-card), inset 0 0 0 4px currentColor", opacity: 0.92 }}
    >
      <span className="font-mono text-[7px] tracking-[0.12em]">PureLabel Lab</span>
      <span className="font-display text-sm leading-tight font-bold">{active ? "On file" : "Not set"}</span>
      <span className="font-mono text-[7px] tracking-[0.1em]">{active ? `${rules} rule${rules === 1 ? "" : "s"} active` : "No parameters"}</span>
    </div>
  );
}

/** Deterministic little barcode for the report footer, from a seed string. */
function ReportBarcode({ seed }: { seed: string }) {
  let h = 7;
  for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) % 9973;
  const bars: { w: number; gap: number }[] = [];
  let x = h;
  for (let i = 0; i < 42; i++) {
    x = (x * 1103515245 + 12345) % 2147483648;
    bars.push({ w: 1 + (x % 3), gap: 1 + ((x >> 3) % 3) });
  }
  return (
    <div aria-hidden className="flex h-8 items-stretch" role="presentation">
      {bars.map((b, i) => (
        <span key={i} className="bg-foreground/80" style={{ width: b.w, marginRight: b.gap }} />
      ))}
    </div>
  );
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

  const rulesCount =
    draft.allergies.length + draft.diets.length + draft.conditions.length + draft.avoidIngredients.length;
  const isEmpty = profileIsEmpty(draft);
  const today = new Date();
  const issued = today.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
  const reportNo = `PL-${today.getFullYear()}${String(today.getMonth() + 1).padStart(2, "0")}${String(
    today.getDate(),
  ).padStart(2, "0")}-${String(rulesCount).padStart(2, "0")}`;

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

      {/* The report sheet, with a second sheet peeking from behind the file. */}
      <div className="animate-fade-up relative mt-8" style={{ animationDelay: "220ms" }}>
        <div
          aria-hidden
          className="absolute inset-0 translate-y-1.5 rotate-[0.35deg] rounded-md border border-foreground/10 bg-card"
        />
        <div className="relative rounded-md border border-foreground/15 bg-[#fffef8] shadow-[0_18px_40px_-18px_rgba(60,50,20,0.35)]">
          {/* punched file holes */}
          <span aria-hidden className="absolute top-[26%] left-2.5 size-3.5 rounded-full bg-background shadow-inner ring-1 ring-foreground/15" />
          <span aria-hidden className="absolute top-[68%] left-2.5 size-3.5 rounded-full bg-background shadow-inner ring-1 ring-foreground/15" />

          <div className="pr-5 pl-9 sm:pr-7 sm:pl-11">
            {/* letterhead */}
            <header
              className="flex flex-wrap items-start justify-between gap-4 pt-6 pb-4"
              style={{ borderBottom: "3px double rgba(30,30,20,0.55)" }}
            >
              <div className="flex items-start gap-3">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-sm border-2 border-primary text-primary">
                  <FlaskConical className="size-6" />
                </span>
                <div>
                  <p className="font-display text-xl leading-none font-bold tracking-wide">PURELABEL LABORATORY</p>
                  <p className="mt-1.5 font-mono text-[10px] tracking-[0.24em] text-muted-foreground">
                    FOOD SAFETY · PERSONAL HEALTH DIVISION
                  </p>
                </div>
              </div>
              <dl className="font-mono text-[11px] leading-relaxed text-muted-foreground">
                <div className="flex gap-2">
                  <dt className="tracking-[0.14em]">REPORT NO.</dt>
                  <dd className="text-foreground">{reportNo}</dd>
                </div>
                <div className="flex gap-2">
                  <dt className="tracking-[0.14em]">ISSUED</dt>
                  <dd className="text-foreground">{issued}</dd>
                </div>
                <div className="flex gap-2">
                  <dt className="tracking-[0.14em]">TYPE</dt>
                  <dd className="text-foreground">PERSONAL PROFILE</dd>
                </div>
              </dl>
            </header>

            {/* subject strip */}
            <div className="flex flex-wrap items-center gap-x-8 gap-y-4 border-b border-dashed border-foreground/15 py-4">
              <div className="min-w-52 flex-1">
                <Label htmlFor="name" className="font-mono text-[11px] tracking-[0.18em] text-muted-foreground">
                  SUBJECT NAME (OPTIONAL)
                </Label>
                <Input
                  id="name"
                  value={draft.name}
                  placeholder="e.g. Rhythm"
                  onChange={(e) => commit({ ...draft, name: e.target.value })}
                  className="mt-1 max-w-sm rounded-none border-0 border-b border-foreground/30 bg-transparent px-0 font-display text-lg shadow-none focus-visible:border-primary focus-visible:ring-0"
                />
                <p className="mt-1.5 text-xs text-muted-foreground">
                  So shared devices can tell profiles apart.
                </p>
              </div>
              <dl className="font-mono text-[11px] leading-relaxed text-muted-foreground">
                <div className="flex gap-2">
                  <dt className="tracking-[0.14em]">STORAGE</dt>
                  <dd className="text-foreground">THIS DEVICE ONLY</dd>
                </div>
                <div className="flex gap-2">
                  <dt className="tracking-[0.14em]">CHECKED ON</dt>
                  <dd className="text-foreground">EVERY SCAN</dd>
                </div>
                <div className="flex gap-2">
                  <dt className="tracking-[0.14em]">STATUS</dt>
                  <dd className="text-foreground">{isEmpty ? "NO PARAMETERS SET" : `ACTIVE — ${rulesCount} RULE${rulesCount === 1 ? "" : "S"}`}</dd>
                </div>
              </dl>
              <LabStamp active={!isEmpty} rules={rulesCount} />
            </div>

            {/* parameters */}
            <LabSection no="PARAMETER 01" title="FOOD ALLERGIES" flag="ANY MATCH = DO NOT CONSUME (RED ALERT)">
              <div className="flex flex-wrap gap-2 pt-1">
                {ALLERGENS.map((a) => (
                  <Chip
                    key={a.key}
                    label={a.label}
                    active={draft.allergies.includes(a.key)}
                    onClick={() => commit({ ...draft, allergies: toggle(draft.allergies, a.key) })}
                  />
                ))}
              </div>
              {draft.allergies.length === 0 && (
                <p className="mt-2 font-mono text-[11px] text-muted-foreground">RESULT: NONE REPORTED</p>
              )}
            </LabSection>

            <LabSection no="PARAMETER 02" title="DIETARY RULES" flag="PREFERENCE LEVEL — FLAGGED AS CAUTION">
              <div className="flex flex-wrap gap-2 pt-1">
                {DIETS.map((d) => (
                  <Chip
                    key={d.key}
                    label={d.label}
                    active={draft.diets.includes(d.key)}
                    onClick={() => commit({ ...draft, diets: toggle(draft.diets, d.key) })}
                  />
                ))}
              </div>
              {draft.diets.length === 0 && (
                <p className="mt-2 font-mono text-[11px] text-muted-foreground">RESULT: NONE REPORTED</p>
              )}
            </LabSection>

            <LabSection no="PARAMETER 03" title="MEDICAL CONDITIONS" flag="EACH ADDS ITS OWN NUTRIENT THRESHOLDS">
              <div className="flex flex-wrap gap-2 pt-1">
                {CONDITIONS.map((c) => (
                  <Chip
                    key={c.key}
                    label={c.label}
                    active={draft.conditions.includes(c.key)}
                    onClick={() => commit({ ...draft, conditions: toggle(draft.conditions, c.key) })}
                  />
                ))}
              </div>
              {draft.conditions.length === 0 ? (
                <p className="mt-2 font-mono text-[11px] text-muted-foreground">RESULT: NONE REPORTED</p>
              ) : (
                <ul className="mt-3 space-y-1.5 text-sm text-muted-foreground">
                  {CONDITIONS.filter((c) => draft.conditions.includes(c.key)).map((c) => (
                    <li key={c.key}>
                      <span className="font-mono text-[11px] tracking-[0.14em] text-foreground">REMARK — </span>
                      <span className="text-foreground">{c.label}:</span> {c.note}
                    </li>
                  ))}
                </ul>
              )}
            </LabSection>

            <LabSection no="PARAMETER 04" title="PERSONAL AVOID LIST" flag="NEVER IN THE BASKET — YOUR OWN RULES" last>
              <div className="space-y-3 pt-1">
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
                {draft.avoidIngredients.length === 0 ? (
                  <p className="font-mono text-[11px] text-muted-foreground">RESULT: NONE REPORTED</p>
                ) : (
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
                )}
              </div>
            </LabSection>

            {/* sign-off */}
            <div className="flex flex-wrap items-center gap-3 border-t border-dashed border-foreground/15 py-5">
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
              <p className="ml-auto hidden font-mono text-[11px] text-muted-foreground italic sm:block">
                Checked by: PureLabel Health Engine
              </p>
            </div>
          </div>

          {/* footer strip */}
          <footer className="flex items-end justify-between gap-4 border-t border-foreground/15 px-5 py-4 pl-9 sm:pl-11">
            <p className="font-mono text-[10px] leading-relaxed tracking-[0.14em] text-muted-foreground">
              THIS REPORT LIVES ONLY ON THIS DEVICE · NO CLOUD COPY
              <br />
              PURELABEL LABORATORY — CHECK BEFORE YOU EAT
            </p>
            <ReportBarcode seed={reportNo + draft.name} />
          </footer>
        </div>
      </div>
    </div>
  );
}
