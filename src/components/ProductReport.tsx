import { useMemo } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Info,
  ShieldAlert,
  ShoppingCart,
  Sparkles,
} from "lucide-react";
import { Link } from "@tanstack/react-router";
import { buyLinks } from "@/lib/buy";
import { RadarCard } from "./RadarCard";
import { RegulatoryStrip } from "./RegulatoryStrip";
import { ReactionCard } from "./ReactionCard";
import { ScoreDial } from "./ScoreDial";
import { SwapToss } from "./SwapToss";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { analyze, splitIngredients, type ProductData, type Report } from "@/lib/analysis";
import type { HealthProfile } from "@/lib/profile";
import type { Suggestion } from "@/lib/alternatives";

const SEVERITY_STYLE = {
  high: "border-destructive/40 bg-destructive/8",
  moderate: "border-warn/50 bg-warn/12",
  low: "border-border bg-secondary",
} as const;

/* The verdict stamp that slams onto the packet when the report opens —
   same family as the intro's VERIFIED stamp. Word + ink colour follow
   the report's band: clean = SAFE (green), moderate = CAUTION (amber),
   poor = AVOID (red). */
const STAMP_BY_BAND = {
  clean: { word: "SAFE", tone: "border-safe text-safe" },
  moderate: { word: "CAUTION", tone: "border-warn text-warn" },
  poor: { word: "AVOID", tone: "border-destructive text-destructive" },
} as const;

function VerdictStamp({
  band,
  score,
  className,
}: {
  band: Report["band"];
  score: number;
  className: string;
}) {
  const stamp = STAMP_BY_BAND[band];
  return (
    <div
      className={`score-stamp pointer-events-none flex rotate-[-10deg] flex-col items-center justify-center rounded-full border-[3px] bg-card/90 text-center shadow-md backdrop-blur-[1px] ${stamp.tone} ${className}`}
      role="img"
      aria-label={`Verdict: ${stamp.word}, score ${score} out of 100`}
    >
      <span
        className="pointer-events-none absolute inset-1 rounded-full border border-current opacity-60"
        aria-hidden="true"
      />
      <span className="font-mono text-[7px] font-semibold tracking-[0.22em]">PURELABEL</span>
      <span className="font-display text-[19px] leading-tight font-bold tracking-wide">
        {stamp.word}
      </span>
      <span className="font-mono text-[10px] font-semibold">{score}/100</span>
    </div>
  );
}

const SEVERITY_LABEL = { high: "High risk", moderate: "Moderate", low: "Low" } as const;

function Stat({ label, value, ratio }: { label: string; value: string; ratio?: number | null }) {
  return (
    <div className="animate-pop-in hover-lift rounded-lg border border-border bg-card px-4 py-3">
      <p className="text-eyebrow text-muted-foreground">{label}</p>
      <p className="mt-1 font-display text-lg tabular-nums">{value}</p>
      {typeof ratio === "number" && (
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-secondary">
          <div
            className={`animate-bar-grow h-full rounded-full ${
              ratio > 0.66 ? "bg-destructive" : ratio > 0.33 ? "bg-warn" : "bg-safe"
            }`}
            style={{ "--bar-scale": Math.min(Math.max(ratio, 0.03), 1) } as React.CSSProperties}
          />
        </div>
      )}
    </div>
  );
}

export function ProductReport({
  product,
  profile,
  alternatives,
  alternativesLoading,
}: {
  product: ProductData;
  profile: HealthProfile;
  alternatives?: Suggestion[] | undefined;
  alternativesLoading?: boolean;
}) {
  const qc = useQueryClient();
  const report: Report = useMemo(() => analyze(product, profile), [product, profile]);
  const n = product.nutrients;
  const ingredients = useMemo(() => splitIngredients(product.ingredientsText), [product.ingredientsText]);

  return (
    <div className="space-y-6">
      <Card className="animate-pop-in relative overflow-hidden">
        <div className="flex flex-col gap-6 p-6 md:flex-row md:items-center">
          <div className="flex flex-1 items-start gap-4">
            {product.imageUrl ? (
              /* The packet drops onto the lab table; the stamp slams onto
                 its corner a beat later and the packet jolts. Keyed by
                 barcode so a new product replays the entrance. */
              <div key={product.barcode} className="packet-jolt relative shrink-0 self-start">
                <img
                  src={product.imageUrl}
                  alt={product.name}
                  loading="lazy"
                  decoding="async"
                  className="packet-drop size-24 rounded-lg border border-border bg-secondary object-contain p-1"
                />
                <div
                  className="packet-shadow absolute -bottom-2 left-1/2 h-2.5 w-20 rounded-full bg-black blur-[5px]"
                  aria-hidden="true"
                />
                <VerdictStamp
                  band={report.band}
                  score={report.score}
                  className="absolute -right-5 -bottom-5 z-10 size-[92px]"
                />
              </div>
            ) : (
              <VerdictStamp
                band={report.band}
                score={report.score}
                className="absolute -top-3 right-4 z-10 size-[92px]"
              />
            )}
            <div className="min-w-0">
              <p className="text-eyebrow text-muted-foreground">{product.brand || "Unbranded"}</p>
              <h2 className="mt-1 text-2xl leading-tight font-semibold">{product.name}</h2>
              <p className="mt-1 font-mono text-xs text-muted-foreground">
                {product.barcode}
                {product.quantity ? ` · ${product.quantity}` : ""}
              </p>
              <p className="mt-3 text-sm text-muted-foreground">{report.headline}</p>
            </div>
          </div>
          <ScoreDial score={report.score} band={report.band} />
        </div>
      </Card>

      {/* The rest of the report unfolds out of the packet. */}
      <div className="report-unfold space-y-6">
        <RadarCard product={product} />

      <ReactionCard product={product} profile={profile} />

      {report.alerts.length > 0 && (
        <Card className="animate-fade-up border-destructive/45 bg-destructive/6" style={{ animationDelay: "120ms" }}>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <ShieldAlert className="size-4.5 text-destructive" />
              Personal alerts from your health profile
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {report.alerts.map((alert, i) => (
              <div
                key={alert.id}
                className="animate-slide-in-left hover-lift rounded-lg border border-border bg-card p-4"
                style={{ animationDelay: `${200 + i * 80}ms` }}
              >
                <div className="flex items-start justify-between gap-3">
                  <p className="font-medium">{alert.title}</p>
                  <Badge variant={alert.severity === "critical" ? "destructive" : "secondary"}>
                    {alert.severity === "critical" ? "Do not consume" : "Caution"}
                  </Badge>
                </div>
                <p className="mt-1 text-sm text-muted-foreground">{alert.detail}</p>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat
          label="Sugar / 100g"
          value={n.sugars !== null ? `${n.sugars.toFixed(1)} g` : "—"}
          ratio={n.sugars !== null ? n.sugars / 50 : null}
        />
        <Stat
          label="Salt / 100g"
          value={n.salt !== null ? `${n.salt.toFixed(2)} g` : "—"}
          ratio={n.salt !== null ? n.salt / 5 : null}
        />
        <Stat
          label="Sat. fat / 100g"
          value={n.satFat !== null ? `${n.satFat.toFixed(1)} g` : "—"}
          ratio={n.satFat !== null ? n.satFat / 20 : null}
        />
        <Stat
          label="Processing (NOVA)"
          value={product.novaGroup ? `Group ${product.novaGroup}` : "Unknown"}
        />
      </div>

      <Card className="content-auto animate-fade-up" style={{ animationDelay: "220ms" }}>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <AlertTriangle className="size-4.5 text-warn" />
            Flagged ingredients ({report.flags.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {report.flags.length === 0 ? (
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <CheckCircle2 className="size-4 text-safe" />
              No flagged additives, preservatives or adulterants matched our safety database.
            </p>
          ) : (
            report.flags.map((flag, i) => (
              <div
                key={flag.id}
                className={`animate-slide-in-left hover-lift rounded-lg border p-4 ${SEVERITY_STYLE[flag.severity]}`}
                style={{ animationDelay: `${280 + i * 70}ms` }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-medium">{flag.title}</p>
                  <div className="flex items-center gap-2">
                    <Badge variant="outline">{flag.category}</Badge>
                    <Badge variant={flag.severity === "high" ? "destructive" : "secondary"}>
                      {SEVERITY_LABEL[flag.severity]}
                    </Badge>
                  </div>
                </div>
                <p className="mt-1 text-sm text-muted-foreground">{flag.detail}</p>
                {flag.kind === "additive" && <RegulatoryStrip code={flag.id} />}
              </div>
            ))
          )}
        </CardContent>
      </Card>

      <Card className="content-auto animate-fade-up" style={{ animationDelay: "320ms" }}>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Info className="size-4.5 text-muted-foreground" />
            Full ingredient list
          </CardTitle>
        </CardHeader>
        <CardContent>
          {ingredients.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              This product has no ingredient list on record yet, so the score leans on nutrition data only.
            </p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {ingredients.map((ing, i) => {
                const flagged = report.flags.some(
                  (f) => f.kind === "additive" && ing.toLowerCase().includes(f.title.split(" (")[0]!.toLowerCase()),
                );
                return (
                  <span
                    key={`${ing}-${i}`}
                    style={i < 20 ? { animationDelay: `${350 + i * 35}ms` } : undefined}
                    className={`rounded-md border px-2.5 py-1 text-sm ${
                      i < 20 ? "animate-pop-in " : ""
                    }${
                      flagged ? "border-destructive/45 bg-destructive/8" : "border-border bg-secondary"
                    }`}
                  >
                    {ing}
                  </span>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {(alternativesLoading || (alternatives && alternatives.length > 0)) && (
        <Card className="content-auto animate-fade-up" style={{ animationDelay: "420ms" }}>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Sparkles className="size-4.5 text-primary" />
              Healthier alternatives
            </CardTitle>
            <p className="text-sm text-muted-foreground">
              Same category, scored with the same engine and checked against your health profile.
            </p>
          </CardHeader>
          <CardContent className="space-y-4">
            {alternatives && alternatives.length > 0 && alternatives[0] && (
              <SwapToss
                current={{ name: product.name, imageUrl: product.imageUrl, score: report.score }}
                alt={alternatives[0]}
              />
            )}
            <div className="grid gap-3 sm:grid-cols-3">
            {alternativesLoading && !alternatives
              ? [0, 1, 2].map((i) => (
                  <div key={i} className="animate-shimmer h-52 rounded-lg border border-border bg-secondary" />
                ))
              : alternatives!.map((alt, ai) => (
                  <div
                    key={alt.product.barcode}
                    className="animate-pop-in hover-lift flex flex-col rounded-lg border border-border p-4"
                    style={{ animationDelay: `${ai * 90}ms` }}
                  >
                    {alt.product.imageUrl ? (
                      <img
                        src={alt.product.imageUrl}
                        alt={alt.product.name}
                        loading="lazy"
                decoding="async"
                        className="mb-3 h-24 w-full rounded-md bg-secondary object-contain p-1"
                      />
                    ) : null}
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-eyebrow text-muted-foreground">{alt.product.brand || "Unbranded"}</p>
                      <Badge variant="secondary" className="tabular-nums">
                        {alt.report.score}/100
                      </Badge>
                    </div>
                    <Link
                      to="/product/$code"
                      params={{ code: alt.product.barcode }}
                      onMouseEnter={() => qc.setQueryData(["product", alt.product.barcode], alt.product)}
                      onFocus={() => qc.setQueryData(["product", alt.product.barcode], alt.product)}
                      className="mt-1 text-sm leading-snug font-medium underline-offset-2 hover:text-primary hover:underline"
                    >
                      {alt.product.name}
                    </Link>
                    <p className="mt-2 text-xs font-medium text-primary">+{alt.gain} safety points</p>
                    <Link
                      to="/product/$code"
                      params={{ code: alt.product.barcode }}
                      onMouseEnter={() => qc.setQueryData(["product", alt.product.barcode], alt.product)}
                      onFocus={() => qc.setQueryData(["product", alt.product.barcode], alt.product)}
                      className="mt-1 text-xs font-medium text-muted-foreground underline underline-offset-2 hover:text-primary"
                    >
                      View rating & ingredients →
                    </Link>

                    <ul className="mt-2 space-y-1 text-xs text-muted-foreground">
                      {alt.reasons.map((r) => (
                        <li key={r} className="flex items-start gap-1.5">
                          <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-primary" />
                          {r}
                        </li>
                      ))}
                    </ul>
                    <div className="mt-auto pt-3">
                      <p className="text-eyebrow mb-1.5 text-muted-foreground">Buy it</p>
                      <div className="flex flex-wrap gap-2">
                        {buyLinks(alt.product.name, alt.product.brand).map((link) => (
                          <a
                            key={link.store}
                            href={link.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="hover-press inline-flex items-center gap-1 rounded-md border border-border px-2.5 py-1 text-xs font-medium transition-colors hover:border-primary hover:text-primary"
                          >
                            <ShoppingCart className="size-3.5" />
                            {link.store}
                            <ExternalLink className="size-3 opacity-60" />
                          </a>
                        ))}
                      </div>
                    </div>
                  </div>
                ))}
            </div>
          </CardContent>
        </Card>
      )}
      </div>
    </div>
  );
}
