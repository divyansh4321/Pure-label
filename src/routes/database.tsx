import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { ADDITIVES, type RiskLevel } from "@/lib/additives";
import { RegulatoryStrip } from "@/components/RegulatoryStrip";

export const Route = createFileRoute("/database")({
  head: () => ({
    meta: [
      { title: "Additive index — E-numbers, preservatives & adulterants | PureLabel" },
      {
        name: "description",
        content:
          "Browse the PureLabel food safety reference: synthetic colours, preservatives, sweeteners, trans fats and illegal adulterants with their documented risks.",
      },
      { property: "og:title", content: "Additive index — PureLabel" },
      {
        property: "og:description",
        content: "What each E-number really does, and why it gets flagged on your scan.",
      },
    ],
  }),
  component: DatabasePage,
});

const RISK_ORDER: RiskLevel[] = ["high", "moderate", "low"];
const FILTERS = ["all", ...RISK_ORDER] as const;

function DatabasePage() {
  const [query, setQuery] = useState("");
  const [risk, setRisk] = useState<(typeof FILTERS)[number]>("all");

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ADDITIVES.filter(
      (a) =>
        (risk === "all" || a.risk === risk) &&
        (q === "" ||
          a.name.toLowerCase().includes(q) ||
          a.code.toLowerCase().includes(q) ||
          a.category.toLowerCase().includes(q) ||
          a.aliases.some((alias) => alias.includes(q))),
    ).sort((a, b) => RISK_ORDER.indexOf(a.risk) - RISK_ORDER.indexOf(b.risk));
  }, [query, risk]);

  return (
    <div className="mx-auto max-w-5xl px-5 py-10">
      <p className="animate-fade-up text-eyebrow text-muted-foreground">Reference</p>
      <h1 className="animate-blur-in mt-2 text-3xl font-semibold sm:text-4xl" style={{ animationDelay: "80ms" }}>
        Additive & adulterant index
      </h1>
      <p className="animate-fade-up mt-3 max-w-2xl text-muted-foreground" style={{ animationDelay: "160ms" }}>
        The substances PureLabel looks for in every ingredient list — synthetic colours, curing agents,
        sweeteners, industrial fats and illegal adulterants.
      </p>

      <div className="animate-fade-up mt-8 flex flex-wrap items-center gap-3" style={{ animationDelay: "240ms" }}>
        <div className="relative max-w-sm flex-1">
          <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search E102, MSG, nitrite…"
            className="pl-9"
            aria-label="Search additives"
          />
        </div>
        <div className="flex gap-2">
          {FILTERS.map((f) => (
            <button
              key={f}
              onClick={() => setRisk(f)}
              className={`hover-press rounded-full border px-3 py-1.5 text-sm capitalize ${
                risk === f
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border text-muted-foreground hover:text-foreground"
              }`}
            >
              {f}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-6 divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
        {rows.map((a, i) => (
          <article
            key={a.code}
            className={`content-auto p-5 transition-colors hover:bg-secondary/40 ${
              i < 10 ? "animate-slide-in-left" : ""
            }`}
            style={i < 10 ? { animationDelay: `${i * 45}ms` } : undefined}
          >
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs text-muted-foreground">{a.code}</span>
              <h2 className="text-base font-semibold">{a.name}</h2>
              <Badge variant="outline">{a.category}</Badge>
              <Badge variant={a.risk === "high" ? "destructive" : a.risk === "moderate" ? "secondary" : "outline"}>
                {a.risk} risk
              </Badge>
            </div>
            <p className="mt-2 text-sm text-muted-foreground">{a.concern}</p>
            <RegulatoryStrip code={a.code} />
          </article>
        ))}
        {rows.length === 0 && (
          <p className="p-6 text-sm text-muted-foreground">Nothing matches that search.</p>
        )}
      </div>
    </div>
  );
}
