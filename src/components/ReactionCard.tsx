import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  HeartPulse,
  Loader2,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import type { ProductData } from "@/lib/analysis";
import type { HealthProfile } from "@/lib/profile";
import {
  ONSETS,
  SEVERITIES,
  SYMPTOMS,
  fetchReactionNotices,
  profileTraits,
  submitReaction,
  symptomLabel,
  traitLabel,
  type OnsetKey,
  type ReactionNotice,
  type SeverityKey,
  type SymptomKey,
} from "@/lib/reactions";

/**
 * "Report a Reaction" — anonymous, self-reported symptom reports.
 *
 * Two parts:
 *  1. Notices: aggregate reports from shoppers who share a health-profile
 *     trait with the viewer (shown only once >= 3 distinct shoppers have
 *     reported the same symptom + trait — enforced by the backend RPC).
 *  2. A report form. Linking profile traits is explicit opt-in: every
 *     checkbox starts unticked, and only ticked traits are stored.
 */
export function ReactionCard({ product, profile }: { product: ProductData; profile: HealthProfile }) {
  const traits = useMemo(() => profileTraits(profile), [profile]);
  const traitKeys = useMemo(() => traits.map((t) => t.key), [traits]);

  const [notices, setNotices] = useState<ReactionNotice[]>([]);
  const [formOpen, setFormOpen] = useState(false);

  const [symptom, setSymptom] = useState<SymptomKey | null>(null);
  const [severity, setSeverity] = useState<SeverityKey>("mild");
  const [onset, setOnset] = useState<OnsetKey>("same_day");
  const [linkedTraits, setLinkedTraits] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  // Notices are best-effort and client-only (the profile lives in localStorage).
  useEffect(() => {
    let cancelled = false;
    if (traitKeys.length === 0) {
      setNotices([]);
      return;
    }
    void fetchReactionNotices(product.barcode, traitKeys).then((rows) => {
      if (!cancelled) setNotices(rows);
    });
    return () => {
      cancelled = true;
    };
  }, [product.barcode, traitKeys]);

  const showSevereHelp = severity === "severe" || symptom === "allergic_reaction";

  async function handleSubmit() {
    if (!symptom || submitting) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      await submitReaction({
        barcode: product.barcode,
        productName: product.name,
        symptom,
        severity,
        onset,
        traits: linkedTraits,
      });
      setSubmitted(true);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Reporting is unavailable right now.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      {notices.length > 0 && (
        <Card className="animate-fade-up border-warn/50 bg-warn/10">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Users className="size-4.5 text-warn" />
              Shoppers like you reported
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {notices.slice(0, 3).map((notice) => (
              <p key={`${notice.symptom}-${notice.trait}`} className="text-sm leading-relaxed">
                <strong className="font-semibold">{notice.reportCount} shoppers</strong> with a{" "}
                <strong className="font-semibold">{traitLabel(notice.trait)}</strong> reported{" "}
                <strong className="font-semibold">{symptomLabel(notice.symptom).toLowerCase()}</strong>{" "}
                after eating this product.
              </p>
            ))}
            <p className="border-t border-warn/30 pt-3 text-xs leading-relaxed text-muted-foreground">
              Self-reported by shoppers — the cause is not verified, and symptoms can have many causes.
              This is not medical advice; if you feel unwell, please see a doctor.
            </p>
          </CardContent>
        </Card>
      )}

      <Card className="animate-fade-up">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <HeartPulse className="size-4.5 text-primary" />
            Ate this and felt unwell?
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {submitted ? (
            <div className="flex items-start gap-3 rounded-lg border border-border bg-secondary/50 p-4">
              <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-safe" />
              <p className="text-sm leading-relaxed">
                Thanks — your anonymous report was saved. It becomes visible to similar shoppers only
                once at least 3 shoppers report the same thing.
              </p>
            </div>
          ) : (
            <>
              <p className="text-sm text-muted-foreground">
                You can report a reaction anonymously. Reports from shoppers with similar health
                profiles help warn each other — a notice only appears once at least 3 shoppers report
                the same symptom.
              </p>

              {!formOpen ? (
                <Button variant="outline" className="hover-press" onClick={() => setFormOpen(true)}>
                  <HeartPulse className="size-4" />
                  Report a reaction
                  <ChevronDown className="size-4 opacity-60" />
                </Button>
              ) : (
                <div className="animate-fade-up space-y-5">
                  <div className="space-y-2">
                    <Label>How did you feel?</Label>
                    <div className="flex flex-wrap gap-2">
                      {SYMPTOMS.map((s) => (
                        <button
                          key={s.key}
                          type="button"
                          onClick={() => setSymptom(s.key)}
                          className={`hover-press rounded-full border px-3 py-1.5 text-sm transition-colors ${
                            symptom === s.key
                              ? "border-primary bg-primary text-primary-foreground"
                              : "border-border bg-card hover:border-primary/60"
                          }`}
                        >
                          {s.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label>How bad was it?</Label>
                    <div className="flex flex-wrap gap-2">
                      {SEVERITIES.map((s) => (
                        <Button
                          key={s.key}
                          type="button"
                          variant={severity === s.key ? "default" : "outline"}
                          size="sm"
                          className="hover-press"
                          onClick={() => setSeverity(s.key)}
                        >
                          {s.label}
                        </Button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label>When did it start?</Label>
                    <div className="flex flex-wrap gap-2">
                      {ONSETS.map((o) => (
                        <Button
                          key={o.key}
                          type="button"
                          variant={onset === o.key ? "default" : "outline"}
                          size="sm"
                          className="hover-press"
                          onClick={() => setOnset(o.key)}
                        >
                          {o.label}
                        </Button>
                      ))}
                    </div>
                  </div>

                  {traits.length > 0 ? (
                    <div className="space-y-2">
                      <Label>Link my health profile (optional, anonymous)</Label>
                      <div className="space-y-2">
                        {traits.map((trait) => (
                          <label
                            key={trait.key}
                            className="flex cursor-pointer items-center gap-2.5 text-sm"
                          >
                            <Checkbox
                              checked={linkedTraits.includes(trait.key)}
                              onCheckedChange={(checked) =>
                                setLinkedTraits((prev) =>
                                  checked === true
                                    ? [...prev, trait.key]
                                    : prev.filter((k) => k !== trait.key),
                                )
                              }
                            />
                            {trait.label}
                          </label>
                        ))}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        Only the traits you tick are attached to your report. Your name is never shown.
                      </p>
                    </div>
                  ) : (
                    <p className="rounded-lg border border-dashed border-border bg-secondary/40 p-3 text-xs leading-relaxed text-muted-foreground">
                      Tip: add allergies or conditions in your Profile and you can link them to your
                      report so shoppers like you get warned.
                    </p>
                  )}

                  {showSevereHelp && (
                    <p className="flex items-start gap-2 rounded-lg border border-warn/50 bg-warn/10 p-3 text-sm leading-relaxed">
                      <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warn" />
                      <span>
                        If this was severe, please also consider seeing a doctor and reporting it to
                        FSSAI (Food Safety Connect / 1800-112-100).
                      </span>
                    </p>
                  )}

                  {submitError && (
                    <p className="flex items-start gap-2 text-sm text-destructive">
                      <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                      <span>{submitError}</span>
                    </p>
                  )}

                  <div className="flex flex-wrap items-center gap-3">
                    <Button
                      className="hover-press"
                      disabled={!symptom || submitting}
                      onClick={() => void handleSubmit()}
                    >
                      {submitting ? <Loader2 className="size-4 animate-spin" /> : <HeartPulse className="size-4" />}
                      {submitting ? "Saving…" : "Submit anonymous report"}
                    </Button>
                    {!symptom && (
                      <span className="text-xs text-muted-foreground">Pick how you felt to continue.</span>
                    )}
                  </div>

                  <p className="text-xs leading-relaxed text-muted-foreground">
                    Reports are anonymous. Submitting a report does not prove this product caused your
                    symptoms.
                  </p>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
