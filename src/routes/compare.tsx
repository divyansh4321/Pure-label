import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Barcode,
  Check,
  Info,
  Loader2,
  Scale,
  ScanLine,
  Search,
  Trophy,
  X,
} from "lucide-react";
import { BalanceScale } from "@/components/BalanceScale";
import { BarcodeScanner } from "@/components/BarcodeScanner";
import { BarcodeLaser } from "@/components/BarcodeLaser";
import { ScoreDial } from "@/components/ScoreDial";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { analyze, type ProductData } from "@/lib/analysis";
import { compareProducts, type CompareRow } from "@/lib/compare";
import { fetchProduct, ProductNotFound, searchProducts } from "@/lib/openfoodfacts";
import { useProfile, type HealthProfile } from "@/lib/profile";

type CompareSearch = { a: string; b: string };

export const Route = createFileRoute("/compare")({
  validateSearch: (search: Record<string, unknown>): CompareSearch => ({
    a: typeof search["a"] === "string" ? search["a"].trim().slice(0, 24) : "",
    b: typeof search["b"] === "string" ? search["b"].trim().slice(0, 24) : "",
  }),
  head: () => ({
    meta: [
      { title: "Compare products head to head — PureLabel" },
      {
        name: "description",
        content:
          "Pick any two packaged foods and see them compared side by side — safety score, sugar, salt, additives, processing and your own health profile — with a clear winner.",
      },
      { property: "og:title", content: "Compare products — PureLabel" },
      {
        property: "og:description",
        content: "Two products, one winner: a head-to-head safety and nutrition comparison.",
      },
    ],
  }),
  component: ComparePage,
});

type Side = "a" | "b";

function errorMessage(err: unknown, code: string): string {
  if (err instanceof ProductNotFound) return `No product found for barcode ${code}. Check the number and try again.`;
  return "Could not reach Open Food Facts to look that up. Check your connection and try again.";
}

/* ------------------------------------------------------------------ */
/*  Product picker slot                                                */
/* ------------------------------------------------------------------ */

function ProductSlot({
  sideLabel,
  product,
  loading,
  loadError,
  profile,
  onSelect,
  onClear,
}: {
  sideLabel: string;
  product: ProductData | null;
  loading: boolean;
  loadError: string | null;
  profile: HealthProfile;
  onSelect: (p: ProductData) => void;
  onClear: () => void;
}) {
  const [query, setQuery] = useState("");
  const [debounced, setDebounced] = useState("");
  const [open, setOpen] = useState(false);
  const [barcode, setBarcode] = useState("");
  const [barcodeBusy, setBarcodeBusy] = useState(false);
  const [barcodeError, setBarcodeError] = useState<string | null>(null);
  const [scanOpen, setScanOpen] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(query.trim()), 300);
    return () => clearTimeout(t);
  }, [query]);

  const search = useQuery({
    queryKey: ["compare-search", debounced],
    queryFn: () => searchProducts(debounced),
    enabled: debounced.length > 1,
    retry: false,
  });

  async function loadFromCode(rawCode: string) {
    const code = rawCode.trim();
    if (!code) return;
    setBarcodeBusy(true);
    setBarcodeError(null);
    try {
      const p = await fetchProduct(code);
      setBarcode("");
      onSelect(p);
    } catch (err) {
      setBarcodeError(errorMessage(err, code));
    } finally {
      setBarcodeBusy(false);
    }
  }

  if (loading && !product) {
    return (
      <Card className="animate-pop-in">
        <CardContent className="flex min-h-64 flex-col items-center justify-center gap-3 py-8 text-center">
          <BarcodeLaser label={`Loading ${sideLabel.toLowerCase()}…`} />
        </CardContent>
      </Card>
    );
  }

  if (product) {
    return (
      <Card className="animate-pop-in overflow-hidden">
        <CardContent className="relative py-6">
          <div className="flex items-center justify-between">
            <p className="text-eyebrow text-muted-foreground">{sideLabel}</p>
            <Button variant="ghost" size="sm" onClick={onClear} className="hover-press -mr-2 h-8 gap-1 text-xs">
              <X className="size-3.5" /> Change
            </Button>
          </div>
          {product.imageUrl ? (
            <img
              src={product.imageUrl}
              alt={product.name}
              loading="lazy"
              className="mx-auto mt-2 h-44 w-full max-w-56 object-contain"
            />
          ) : (
            <div className="mx-auto mt-2 grid h-44 w-full max-w-56 place-items-center rounded-xl border border-dashed border-border text-xs text-muted-foreground">
              No image available
            </div>
          )}
          <p className="mt-4 text-center text-eyebrow text-muted-foreground">{product.brand || "Unknown brand"}</p>
          <p className="mt-1 text-center font-display text-lg leading-snug font-semibold">{product.name}</p>
          {product.quantity && (
            <p className="mt-2 text-center">
              <span className="rounded-md bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                {product.quantity}
              </span>
            </p>
          )}
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="animate-pop-in">
      <CardContent className="space-y-4 py-5">
        <p className="text-eyebrow text-muted-foreground">{sideLabel}</p>

        {loadError && (
          <p className="flex items-start gap-2 rounded-lg border border-warn/50 bg-warn/10 p-3 text-sm">
            <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warn" />
            <span>{loadError}</span>
          </p>
        )}

        <div
          className="relative"
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node)) setOpen(false);
          }}
        >
          <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setOpen(true);
            }}
            onFocus={() => setOpen(true)}
            placeholder="Search by name or brand…"
            className="pl-9"
            aria-label={`Search for ${sideLabel.toLowerCase()}`}
          />
          {open && debounced.length > 1 && (
            <div className="absolute inset-x-0 top-full z-20 mt-1.5 overflow-hidden rounded-xl border border-border bg-card shadow-xl">
              {search.isPending ? (
                <p className="flex items-center gap-2 px-3 py-3 text-sm text-muted-foreground">
                  <Loader2 className="size-4 animate-spin" /> Searching…
                </p>
              ) : search.isError ? (
                <p className="px-3 py-3 text-sm text-muted-foreground">
                  Could not reach the food database. Try again in a moment.
                </p>
              ) : (search.data ?? []).length === 0 ? (
                <p className="px-3 py-3 text-sm text-muted-foreground">No products matched “{debounced}”.</p>
              ) : (
                <ul className="max-h-80 overflow-auto py-1">
                  {(search.data ?? []).slice(0, 6).map((p) => {
                    const report = analyze(p, profile);
                    return (
                      <li key={p.barcode}>
                        <button
                          type="button"
                          className="flex w-full items-center gap-3 px-3 py-2 text-left transition-colors hover:bg-secondary/70"
                          onClick={() => {
                            setQuery("");
                            setOpen(false);
                            onSelect(p);
                          }}
                        >
                          {p.imageUrl ? (
                            <img
                              src={p.imageUrl}
                              alt=""
                              loading="lazy"
                              className="size-11 shrink-0 rounded-md border border-border bg-white object-contain p-0.5"
                            />
                          ) : (
                            <span className="grid size-11 shrink-0 place-items-center rounded-md border border-dashed border-border text-[10px] text-muted-foreground">
                              No img
                            </span>
                          )}
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-medium">{p.name}</span>
                            <span className="block truncate text-xs text-muted-foreground">
                              {p.brand || "Unknown brand"}
                              {p.quantity ? ` · ${p.quantity}` : ""}
                            </span>
                          </span>
                          <Badge
                            variant={
                              report.band === "clean" ? "outline" : report.band === "moderate" ? "secondary" : "destructive"
                            }
                            className="shrink-0 tabular-nums"
                          >
                            {report.score}/100
                          </Badge>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}
        </div>

        <Button
          type="button"
          variant={scanOpen ? "secondary" : "outline"}
          className="hover-press w-full"
          onClick={() => setScanOpen((v) => !v)}
        >
          <ScanLine className="mr-2 size-4" />
          {scanOpen ? "Hide camera scanner" : "Scan barcode with camera"}
        </Button>
        {scanOpen && (
          <div className="animate-fade-up">
            <BarcodeScanner
              onDetected={(code) => {
                setScanOpen(false);
                void loadFromCode(code);
              }}
            />
            {barcodeBusy && (
              <p className="mt-2 flex items-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="size-4 animate-spin" /> Loading scanned product…
              </p>
            )}
          </div>
        )}

        <div className="flex items-center gap-3 text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
          <span className="h-px flex-1 bg-border" />
          or enter a barcode
          <span className="h-px flex-1 bg-border" />
        </div>

        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void loadFromCode(barcode);
          }}
        >
          <div className="relative flex-1">
            <Barcode className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={barcode}
              onChange={(e) => setBarcode(e.target.value)}
              placeholder="e.g. 3017620422003"
              inputMode="numeric"
              className="pl-9 tabular-nums"
              aria-label={`Barcode for ${sideLabel.toLowerCase()}`}
            />
          </div>
          <Button type="submit" variant="outline" disabled={barcodeBusy || !barcode.trim()} className="hover-press">
            {barcodeBusy ? <Loader2 className="size-4 animate-spin" /> : "Load"}
          </Button>
        </form>
        {barcodeError && (
          <p className="flex items-start gap-2 text-sm text-destructive">
            <AlertTriangle className="mt-0.5 size-4 shrink-0" />
            <span>{barcodeError}</span>
          </p>
        )}
      </CardContent>
    </Card>
  );
}

/* ------------------------------------------------------------------ */
/*  Comparison table                                                   */
/* ------------------------------------------------------------------ */

function ValueCell({ row, side }: { row: CompareRow; side: Side }) {
  const display = side === "a" ? row.displayA : row.displayB;
  const isWinner = row.winner === side;
  const isMissing = display === "No data";
  const align = side === "a" ? "items-end text-right" : "items-start text-left";

  if (isMissing) {
    return (
      <div className={`flex flex-col justify-center px-4 py-3.5 ${align}`}>
        <span className="text-xs text-muted-foreground/70 italic">No data</span>
      </div>
    );
  }
  const flag = side === "a" ? row.flagA : row.flagB;
  return (
    <div className={`flex flex-col justify-center px-4 py-3.5 ${align} ${isWinner ? "bg-safe/10" : ""}`}>
      <span
        className={`inline-flex items-center gap-1.5 text-[15px] leading-snug ${
          isWinner ? "font-bold" : row.winner === "tie" ? "font-medium" : "font-medium text-muted-foreground"
        }`}
      >
        {isWinner && <Check className="size-4 shrink-0 text-safe" />}
        <span>{display}</span>
      </span>
      {isWinner && (
        <span className="text-[10px] font-semibold tracking-wider text-safe uppercase">Better</span>
      )}
      {flag && (
        <span
          className={`mt-1 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold tracking-wide uppercase ${
            flag === "extreme" ? "bg-destructive/15 text-destructive" : "bg-warn/15 text-warn"
          }`}
        >
          <AlertTriangle className="size-3" />
          {flag === "extreme" ? "Extreme" : "High"}
        </span>
      )}
    </div>
  );
}

function CompareRowView({ row }: { row: CompareRow }) {
  return (
    <div
      className={`grid grid-cols-[1fr_6.5rem_1fr] items-stretch sm:grid-cols-[1fr_10rem_1fr] ${
        row.winner === "na" ? "opacity-60" : ""
      }`}
    >
      <ValueCell row={row} side="a" />
      <div className="flex flex-col items-center justify-center gap-0.5 border-x border-border/50 bg-secondary/30 px-2 py-3.5 text-center">
        <span className="text-[11px] leading-tight font-semibold tracking-wider text-muted-foreground uppercase">
          {row.label}
        </span>
        {row.detail && <span className="text-[11px] leading-tight text-muted-foreground">{row.detail}</span>}
      </div>
      <ValueCell row={row} side="b" />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Page                                                               */
/* ------------------------------------------------------------------ */

function ComparePage() {
  const { a: aCode, b: bCode } = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const { profile } = useProfile();

  const [productA, setProductA] = useState<ProductData | null>(null);
  const [productB, setProductB] = useState<ProductData | null>(null);
  const [loading, setLoading] = useState<Record<Side, boolean>>({ a: false, b: false });
  const [loadError, setLoadError] = useState<Record<Side, string | null>>({ a: null, b: null });
  const loadedRef = useRef<Record<Side, string>>({ a: "", b: "" });

  // Deep links: /compare?a=<barcode>&b=<barcode> auto-loads both products.
  useEffect(() => {
    let cancelled = false;
    (["a", "b"] as Side[]).forEach((side) => {
      const code = side === "a" ? aCode : bCode;
      if (!code || loadedRef.current[side] === code) return;
      loadedRef.current[side] = code;
      setLoading((prev) => ({ ...prev, [side]: true }));
      setLoadError((prev) => ({ ...prev, [side]: null }));
      fetchProduct(code)
        .then((p) => {
          if (cancelled || loadedRef.current[side] !== code) return;
          if (side === "a") setProductA(p);
          else setProductB(p);
        })
        .catch((err: unknown) => {
          if (cancelled || loadedRef.current[side] !== code) return;
          setLoadError((prev) => ({ ...prev, [side]: errorMessage(err, code) }));
        })
        .finally(() => {
          if (!cancelled) setLoading((prev) => ({ ...prev, [side]: false }));
        });
    });
    return () => {
      cancelled = true;
    };
  }, [aCode, bCode]);

  function selectProduct(side: Side, p: ProductData | null) {
    if (side === "a") setProductA(p);
    else setProductB(p);
    loadedRef.current[side] = p?.barcode ?? "";
    setLoadError((prev) => ({ ...prev, [side]: null }));
    navigate({
      search: {
        a: side === "a" ? (p?.barcode ?? "") : aCode,
        b: side === "b" ? (p?.barcode ?? "") : bCode,
      },
    });
  }

  const comparison = useMemo(
    () => (productA && productB ? compareProducts(productA, productB, profile) : null),
    [productA, productB, profile],
  );
  const sameProduct = !!productA && !!productB && productA.barcode === productB.barcode;
  const winnerSide: Side | null = comparison && comparison.winner !== "tie" ? comparison.winner : null;
  const winnerWins = comparison ? (comparison.winner === "a" ? comparison.winsA : comparison.winsB) : 0;
  const loserWins = comparison ? (comparison.winner === "a" ? comparison.winsB : comparison.winsA) : 0;
  const winnerPoints = comparison ? (comparison.winner === "a" ? comparison.pointsA : comparison.pointsB) : 0;
  const loserPoints = comparison ? (comparison.winner === "a" ? comparison.pointsB : comparison.pointsA) : 0;

  return (
    <div className="mx-auto max-w-6xl px-5 pt-14 pb-16">
      <p className="text-eyebrow text-muted-foreground">Compare</p>
      <h1 className="animate-blur-in mt-2 text-3xl font-semibold sm:text-4xl" style={{ animationDelay: "80ms" }}>
        Which one should you buy?
      </h1>
      <p className="animate-fade-up mt-3 max-w-2xl text-muted-foreground" style={{ animationDelay: "160ms" }}>
        Pick any two packaged foods and see them head to head — safety score, nutrition, additives and
        processing, checked against your own health profile, with a clear winner.
      </p>

      {/* Pickers */}
      <div className="relative mt-8">
        <div className="grid items-start gap-4 md:grid-cols-2">
          <ProductSlot
            sideLabel="Product A"
            product={productA}
            loading={loading.a}
            loadError={loadError.a}
            profile={profile}
            onSelect={(p) => selectProduct("a", p)}
            onClear={() => selectProduct("a", null)}
          />
          <ProductSlot
            sideLabel="Product B"
            product={productB}
            loading={loading.b}
            loadError={loadError.b}
            profile={profile}
            onSelect={(p) => selectProduct("b", p)}
            onClear={() => selectProduct("b", null)}
          />
        </div>
        <div className="pointer-events-none absolute top-10 left-1/2 hidden -translate-x-1/2 md:block">
          <span className="grid size-11 place-items-center rounded-full bg-primary font-display text-sm font-bold text-primary-foreground shadow-lg ring-4 ring-background">
            VS
          </span>
        </div>
      </div>

      {/* Empty state */}
      {!comparison && !sameProduct && (
        <div
          className="animate-fade-up mt-6 flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-grid-paper p-10 text-center"
          style={{ animationDelay: "240ms" }}
        >
          <span className="flex size-12 items-center justify-center rounded-2xl bg-primary/10">
            <Scale className="size-6 text-primary" />
          </span>
          <p className="mt-4 max-w-md text-sm text-muted-foreground">
            Pick any two products — search by name, or type a barcode — and see them head to head: which
            has less sugar, fewer additives, gentler processing, and which one is safer for{" "}
            <span className="font-medium text-foreground">your</span> profile.
          </p>
        </div>
      )}

      {sameProduct && (
        <p className="animate-fade-up mt-6 flex items-start gap-2 rounded-xl border border-warn/50 bg-warn/10 p-4 text-sm">
          <Info className="mt-0.5 size-4 shrink-0 text-warn" />
          You have picked the same product twice — choose a different second product to see a comparison.
        </p>
      )}

      {/* Comparison */}
      {comparison && !sameProduct && (
        <div className="mt-8 space-y-6">
          {comparison.differentCategory && (
            <p className="animate-fade-up flex items-start gap-2 rounded-xl border border-warn/50 bg-warn/10 p-4 text-sm">
              <Info className="mt-0.5 size-4 shrink-0 text-warn" />
              These products are from different categories, so treat this comparison as indicative only —
              per-100 g numbers still tell a useful story.
            </p>
          )}

          {/* Verdict banner */}
          <Card className={`animate-pop-in overflow-hidden ${winnerSide ? "border-safe/50 bg-safe/5" : ""}`}>
            <CardContent className="flex flex-col items-center gap-4 py-6 text-center sm:flex-row sm:gap-5 sm:text-left">
              <span
                className={`flex size-14 shrink-0 items-center justify-center rounded-2xl ${
                  winnerSide ? "bg-safe/15" : "bg-secondary"
                }`}
              >
                <Trophy className={`size-7 ${winnerSide ? "text-safe" : "text-muted-foreground"}`} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-eyebrow text-muted-foreground">The verdict</p>
                <h2 className="mt-0.5 font-display text-2xl leading-tight font-semibold">
                  {winnerSide ? `${comparison.winnerName} wins` : "It's a tie"}
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  {winnerSide
                    ? `${comparison.winnerName} wins on weighted points, ${winnerPoints} to ${loserPoints} (rows won ${winnerWins}–${loserWins}). Major risks — sugar, salt and your profile — count more than minor differences, and extreme values carry extra penalties.`
                    : `Dead even on weighted points, ${comparison.pointsA} to ${comparison.pointsB} — neither product pulls ahead once major risks are weighed.`}{" "}
                  Rows marked “No data” were left out of the verdict.
                </p>
                {comparison.topReasons.length > 0 && (
                  <div className="mt-3 flex flex-wrap justify-center gap-1.5 sm:justify-start">
                    {comparison.topReasons.map((reason) => (
                      <Badge key={reason} variant="outline" className="gap-1 border-safe/40 bg-safe/10 font-normal">
                        <Check className="size-3 text-safe" />
                        {reason}
                      </Badge>
                    ))}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* The weighing — the verdict performed on a balance scale */}
          <Card className="animate-fade-up overflow-hidden">
            <CardContent className="bg-grid-paper px-2 py-4">
              <p className="text-eyebrow pt-1 text-center text-muted-foreground">The balance decides</p>
              <BalanceScale
                key={`${comparison.a.product.barcode}-${comparison.b.product.barcode}`}
                a={{
                  name: comparison.a.product.name,
                  imageUrl: comparison.a.product.imageUrl,
                  score: comparison.a.report.score,
                }}
                b={{
                  name: comparison.b.product.name,
                  imageUrl: comparison.b.product.imageUrl,
                  score: comparison.b.report.score,
                }}
                winner={comparison.winner}
              />
            </CardContent>
          </Card>

          {/* Product headers */}
          <div className="grid gap-4 md:grid-cols-2">
            {([comparison.a, comparison.b] as const).map((sideData, i) => {
              const side: Side = i === 0 ? "a" : "b";
              const isWinner = comparison.winner === side;
              const p = sideData.product;
              return (
                <Card
                  key={side}
                  className={`animate-fade-up overflow-hidden ${isWinner ? "border-safe/60 bg-safe/5" : ""}`}
                  style={{ animationDelay: `${i * 90}ms` }}
                >
                  <CardContent className="flex flex-col items-center py-6 text-center">
                    <div className="flex h-7 items-center">
                      {isWinner ? (
                        <Badge variant="outline" className="gap-1 border-safe/40 bg-safe/10 text-safe">
                          <Trophy className="size-3" /> Winner
                        </Badge>
                      ) : (
                        <span className="text-eyebrow text-muted-foreground">{side === "a" ? "Product A" : "Product B"}</span>
                      )}
                    </div>
                    {p.imageUrl ? (
                      <img
                        src={p.imageUrl}
                        alt={p.name}
                        loading="lazy"
                        className="mt-3 h-36 w-full max-w-52 object-contain"
                      />
                    ) : (
                      <div className="mt-3 grid h-36 w-full max-w-52 place-items-center rounded-xl border border-dashed border-border text-xs text-muted-foreground">
                        No image available
                      </div>
                    )}
                    <p className="mt-4 text-eyebrow text-muted-foreground">{p.brand || "Unknown brand"}</p>
                    <p className="mt-1 max-w-sm font-display text-lg leading-snug font-semibold">{p.name}</p>
                    {p.quantity && <p className="mt-1 text-xs text-muted-foreground">{p.quantity}</p>}
                    <div className="mt-4">
                      <ScoreDial score={sideData.report.score} band={sideData.report.band} size={120} />
                    </div>
                    <p className="mt-2 max-w-xs text-xs text-muted-foreground">{sideData.report.headline}</p>
                    {(side === "a" ? comparison.flagsA : comparison.flagsB).length > 0 && (
                      <div className="mt-3 flex flex-wrap justify-center gap-1.5">
                        {(side === "a" ? comparison.flagsA : comparison.flagsB).map((f) => (
                          <Badge
                            key={f.key}
                            variant="outline"
                            className={
                              f.level === "extreme"
                                ? "gap-1 border-destructive/40 bg-destructive/10 font-normal text-destructive"
                                : "gap-1 border-warn/40 bg-warn/10 font-normal text-warn"
                            }
                          >
                            <AlertTriangle className="size-3" />
                            {f.level === "extreme" ? "Extreme" : "High"} {f.label.toLowerCase()} · {f.display}
                          </Badge>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>

          {/* Rows */}
          {comparison.sections.map((section, si) => (
            <div key={section.title} className="animate-fade-up" style={{ animationDelay: `${120 + si * 80}ms` }}>
              <h3 className="mb-2 text-eyebrow text-muted-foreground">{section.title}</h3>
              <Card className="overflow-hidden">
                <CardContent className="divide-y divide-border p-0">
                  <div className="grid grid-cols-[1fr_6.5rem_1fr] items-center bg-muted/30 sm:grid-cols-[1fr_10rem_1fr]">
                    <div className="flex items-center justify-end gap-2 px-4 py-2.5">
                      {productA?.imageUrl && (
                        <img
                          src={productA.imageUrl}
                          alt=""
                          className="size-6 shrink-0 rounded bg-white object-contain"
                        />
                      )}
                      <span className="truncate text-xs font-semibold">{productA?.name}</span>
                    </div>
                    <div className="text-center text-[10px] font-bold tracking-widest text-muted-foreground uppercase">
                      vs
                    </div>
                    <div className="flex items-center gap-2 px-4 py-2.5">
                      {productB?.imageUrl && (
                        <img
                          src={productB.imageUrl}
                          alt=""
                          className="size-6 shrink-0 rounded bg-white object-contain"
                        />
                      )}
                      <span className="truncate text-xs font-semibold">{productB?.name}</span>
                    </div>
                  </div>
                  {section.rows.map((row) => (
                    <CompareRowView key={row.key} row={row} />
                  ))}
                </CardContent>
              </Card>
            </div>
          ))}

          <p className="text-xs text-muted-foreground">
            Data from Open Food Facts, matched by barcode or name. Where a product has no reported value,
            the row shows “No data” and is excluded from the verdict — nothing is guessed. Scores use the
            same PureLabel engine as barcode scans, including your health profile. The verdict uses
            weighted points, not a simple row count: sugar, salt and personal-profile safety weigh most,
            and any nutrient above the UK Food Standards Agency “high” (red traffic-light) level is flagged
            — an extreme value costs extra points, and costs double when it is also at least twice the
            other product's amount, so one serious risk is never cancelled out by several minor wins. The
            same rules apply to every product.
          </p>
        </div>
      )}
    </div>
  );
}
