import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Loader2, Search as SearchIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { searchProducts } from "@/lib/openfoodfacts";
import { analyze } from "@/lib/analysis";
import { useProfile } from "@/lib/profile";

type SearchParams = { q: string };

export const Route = createFileRoute("/search")({
  validateSearch: (search: Record<string, unknown>): SearchParams => ({
    q: typeof search["q"] === "string" ? search["q"].trim() : "",
  }),

  head: () => ({
    meta: [
      { title: "Search food products — PureLabel ingredient safety engine" },
      {
        name: "description",
        content:
          "Search millions of grocery products by name or brand and see their safety score, flagged additives and personalised health warnings instantly.",
      },
      { property: "og:title", content: "Search food products — PureLabel" },
      {
        property: "og:description",
        content: "Find any packaged food by name and check its additives before you buy.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: SearchPage,
});

const IDEAS = ["greek yogurt", "instant noodles", "peanut butter", "orange juice", "granola bar"];

function SearchPage() {
  const { q } = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const qc = useQueryClient();
  const [input, setInput] = useState(q);
  const { profile } = useProfile();

  const results = useQuery({
    queryKey: ["search", q],
    queryFn: () => searchProducts(q),
    enabled: q.length > 1,
    retry: false,
  });

  const scored = useMemo(
    () => (results.data ?? []).map((p) => ({ product: p, report: analyze(p, profile) })),
    [results.data, profile],
  );

  function run(value: string) {
    const term = value.trim();
    setInput(term);
    navigate({ search: { q: term } });
  }


  return (
    <div className="mx-auto max-w-5xl px-5 py-10">
      <p className="animate-fade-up text-eyebrow text-muted-foreground">Search engine</p>
      <h1 className="animate-blur-in mt-2 text-3xl font-semibold sm:text-4xl" style={{ animationDelay: "80ms" }}>
        Find any food product
      </h1>
      <p className="animate-fade-up mt-3 max-w-2xl text-muted-foreground" style={{ animationDelay: "160ms" }}>
        Search by product name, brand or category. Every result is scored by the same safety engine used for
        barcode scans, including your own health profile.
      </p>

      <form
        className="animate-fade-up mt-8 flex flex-wrap gap-2"
        style={{ animationDelay: "220ms" }}
        onSubmit={(e) => {
          e.preventDefault();
          run(input);
        }}
      >
        <div className="relative min-w-64 flex-1">
          <SearchIcon className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Search chocolate spread, oat milk, chips…"
            className="pl-9"
            aria-label="Search food products"
          />
        </div>
        <Button type="submit" className="hover-press hover-wiggle">
          <SearchIcon className="size-4" /> Search
        </Button>
      </form>

      <div className="animate-fade-up mt-4 flex flex-wrap gap-2" style={{ animationDelay: "280ms" }}>
        {IDEAS.map((idea) => (
          <button
            key={idea}
            onClick={() => run(idea)}
            className="hover-press rounded-full border border-border px-3 py-1 text-xs text-muted-foreground hover:border-primary hover:text-foreground"
          >
            {idea}
          </button>
        ))}
      </div>

      {results.isPending && q && (
        <div className="animate-shimmer mt-8 flex items-center gap-2 rounded-xl border border-border p-6 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" /> Searching for “{q}”…
        </div>
      )}

      {results.isError && (
        <p className="mt-8 rounded-xl border border-warn/50 bg-warn/10 p-6 text-sm">
          We could not reach the food database. Try again in a moment.
        </p>
      )}

      {results.data && results.data.length === 0 && (
        <p className="mt-8 text-sm text-muted-foreground">No products matched “{q}”.</p>
      )}

      {scored.length > 0 && (
        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          {scored.map(({ product: p, report }, i) => {
            return (
              <Link
                key={p.barcode}
                to="/scan"
                search={{ code: p.barcode }}
                onMouseEnter={() => qc.setQueryData(["product", p.barcode], p)}
                onFocus={() => qc.setQueryData(["product", p.barcode], p)}
                style={i < 8 ? { animationDelay: `${i * 50}ms` } : undefined}
                className={`content-auto hover-lift flex gap-4 rounded-xl border border-border bg-card p-4 ${
                  i < 8 ? "animate-fade-up" : ""
                }`}
              >
                {p.imageUrl ? (
                  <img
                    src={p.imageUrl}
                    alt={p.name}
                    loading="lazy"
                    decoding="async"
                    width={80}
                    height={80}
                    className="size-20 shrink-0 rounded-md border border-border object-contain"
                  />
                ) : (
                  <div className="grid size-20 shrink-0 place-items-center rounded-md border border-dashed border-border text-xs text-muted-foreground">
                    No image
                  </div>
                )}
                <div className="min-w-0">
                  <p className="truncate font-medium">{p.name}</p>
                  <p className="truncate text-xs text-muted-foreground">{p.brand || "Unknown brand"}</p>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <Badge
                      variant={
                        report.band === "clean" ? "outline" : report.band === "moderate" ? "secondary" : "destructive"
                      }
                    >
                      {report.score}/100
                    </Badge>
                    <span className="text-xs text-muted-foreground">
                      {p.additiveTags.length} additives · {report.flags.length} flags
                    </span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
