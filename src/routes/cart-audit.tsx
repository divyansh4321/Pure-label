import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  ImagePlus,
  Loader2,
  Minus,
  Plus,
  RotateCcw,
  ShieldAlert,
  ShoppingCart,
  Sparkles,
  Trash2,
  UserCog,
  X,
} from "lucide-react";
import { ScoreDial } from "@/components/ScoreDial";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { profileIsEmpty, useProfile } from "@/lib/profile";
import {
  auditCartItem,
  computeCartScore,
  dedupeItems,
  extractCartItems,
  platformSearchUrl,
  CartExtractionError,
  type CartItemAudit,
  type CartItemInput,
  type CartPlatform,
} from "@/lib/cartAudit";

export const Route = createFileRoute("/cart-audit")({
  head: () => ({
    meta: [
      { title: "Cart Auditor — PureLabel quick-commerce cart safety check" },
      {
        name: "description",
        content:
          "Upload a screenshot of your Blinkit, Zepto or Swiggy Instamart cart and get a safety score for every item, personalised warnings and healthier swaps before you pay.",
      },
      { property: "og:title", content: "Cart Auditor — PureLabel" },
      {
        property: "og:description",
        content: "Batch-scan your whole quick-commerce cart with one screenshot.",
      },
    ],
  }),
  component: CartAuditPage,
});

const MAX_SCREENSHOTS = 4;
const PLATFORM_OPTIONS: { value: CartPlatform | "auto"; label: string }[] = [
  { value: "auto", label: "Auto-detect" },
  { value: "blinkit", label: "Blinkit" },
  { value: "zepto", label: "Zepto" },
  { value: "instamart", label: "Swiggy Instamart" },
];

const PLATFORM_LABEL: Record<CartPlatform, string> = {
  blinkit: "Blinkit",
  zepto: "Zepto",
  instamart: "Swiggy Instamart",
  other: "Blinkit",
};

type EditRow = CartItemInput & { id: string };

let rowSeq = 0;
function toRow(item: CartItemInput): EditRow {
  return { ...item, id: `row-${++rowSeq}` };
}

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Could not read that image"));
    reader.readAsDataURL(file);
  });
}

/** Downscales a screenshot to max ~1280px JPEG before upload (falls back to the raw file). */
async function downscaleImage(file: File, maxDim = 1280): Promise<string> {
  try {
    const url = URL.createObjectURL(file);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error("decode failed"));
        el.src = url;
      });
      const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
      if (scale >= 1 && file.size < 1_500_000) return await fileToDataUrl(file);
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.naturalWidth * scale);
      canvas.height = Math.round(img.naturalHeight * scale);
      const ctx = canvas.getContext("2d");
      if (!ctx) return await fileToDataUrl(file);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      return canvas.toDataURL("image/jpeg", 0.85);
    } finally {
      URL.revokeObjectURL(url);
    }
  } catch {
    return fileToDataUrl(file);
  }
}

function scoreBadgeVariant(score: number): "secondary" | "outline" | "destructive" {
  return score >= 75 ? "secondary" : score >= 45 ? "outline" : "destructive";
}

function verdictFor(score: number): string {
  if (score >= 75) return "A mostly clean cart — only a few things worth a second look.";
  if (score >= 45) return "A mixed cart — the swaps below would lift it a lot.";
  return "A high-concern cart — consider the swaps below before you pay.";
}

function CartAuditPage() {
  const { profile } = useProfile();
  const [platformChoice, setPlatformChoice] = useState<CartPlatform | "auto">("auto");
  const [images, setImages] = useState<string[]>([]);
  const [dragOver, setDragOver] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const [extractError, setExtractError] = useState<string | null>(null);
  const [extractNote, setExtractNote] = useState<string | null>(null);
  const [detectedPlatform, setDetectedPlatform] = useState<CartPlatform | null>(null);
  const [rows, setRows] = useState<EditRow[] | null>(null);
  const [auditing, setAuditing] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [results, setResults] = useState<CartItemAudit[] | null>(null);

  const effectivePlatform: CartPlatform =
    platformChoice !== "auto" ? platformChoice : (detectedPlatform ?? "blinkit");

  const summary = useMemo(() => (results ? computeCartScore(results) : null), [results]);

  const sortedResults = useMemo(() => {
    if (!results) return [];
    return [...results].sort((a, b) => {
      if (a.status !== b.status) return a.status === "scored" ? -1 : 1;
      return (a.report?.score ?? 0) - (b.report?.score ?? 0);
    });
  }, [results]);

  async function addFiles(files: FileList | File[]) {
    const list = [...files].filter((f) => f.type.startsWith("image/"));
    if (list.length === 0) return;
    const room = MAX_SCREENSHOTS - images.length;
    if (room <= 0) return;
    const dataUrls = await Promise.all(list.slice(0, room).map((f) => downscaleImage(f)));
    setImages((prev) => [...prev, ...dataUrls].slice(0, MAX_SCREENSHOTS));
    setExtractError(null);
  }

  async function runExtract() {
    setExtracting(true);
    setExtractError(null);
    setExtractNote(null);
    setResults(null);
    try {
      const extraction = await extractCartItems(images, platformChoice);
      setDetectedPlatform(extraction.platform);
      const deduped = dedupeItems(extraction.items);
      setRows(deduped.map(toRow));
      if (extraction.notes) setExtractNote(extraction.notes);
      if (deduped.length === 0) {
        setExtractError(
          "The AI couldn't find any cart items in those screenshots. Try a clearer screenshot of the cart page itself (not the home page or bill summary).",
        );
      }
    } catch (e) {
      setExtractError(
        e instanceof CartExtractionError
          ? e.message
          : "Reading the screenshots failed unexpectedly. Please try again.",
      );
    } finally {
      setExtracting(false);
    }
  }

  async function runAudit() {
    if (!rows || rows.length === 0) return;
    setAuditing(true);
    setResults(null);
    setProgress({ done: 0, total: rows.length });
    const out: CartItemAudit[] = [];
    try {
      for (const row of rows) {
        const { id: _id, ...item } = row;
        out.push(await auditCartItem(item, profile));
        setProgress({ done: out.length, total: rows.length });
      }
      setResults(out);
    } finally {
      setAuditing(false);
      setProgress(null);
    }
  }

  function resetAll() {
    setImages([]);
    setRows(null);
    setResults(null);
    setDetectedPlatform(null);
    setExtractError(null);
    setExtractNote(null);
    setProgress(null);
  }

  const bands = useMemo(() => {
    const scored = sortedResults.filter((r) => r.status === "scored" && r.report);
    const clean = scored.filter((r) => (r.report?.score ?? 0) >= 75).length;
    const poor = scored.filter((r) => (r.report?.score ?? 0) < 45).length;
    return { total: scored.length, clean, moderate: scored.length - clean - poor, poor };
  }, [sortedResults]);

  function updateRow(id: string, patch: Partial<CartItemInput>) {
    setRows((prev) => (prev ? prev.map((r) => (r.id === id ? { ...r, ...patch } : r)) : prev));
  }

  return (
    <div className="mx-auto max-w-6xl px-5 pt-14 pb-16">
      <p className="text-eyebrow text-muted-foreground">Cart Auditor</p>
      <h1
        className="animate-blur-in mt-2 text-3xl font-semibold sm:text-4xl"
        style={{ animationDelay: "80ms" }}
      >
        Audit your whole cart before you pay
      </h1>
      <p className="animate-fade-up mt-3 max-w-2xl text-muted-foreground" style={{ animationDelay: "160ms" }}>
        Take a screenshot of your Blinkit, Zepto or Swiggy Instamart cart, upload it here, and PureLabel
        scores every item with the same safety engine as a barcode scan — plus healthier swaps you can
        find right inside the same app.
      </p>

      {profileIsEmpty(profile) && (
        <Card className="animate-fade-up mt-6 border-accent/50 bg-accent/10" style={{ animationDelay: "220ms" }}>
          <CardContent className="flex items-start gap-3 py-5">
            <UserCog className="mt-0.5 size-5 shrink-0 text-accent-foreground" />
            <div>
              <p className="font-medium">Tip: set up your health profile first</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Cart audits check every item against your allergies, diets and conditions when a profile
                exists. Without one you still get scores and flags — just no personal warnings.
              </p>
              <Button asChild size="sm" variant="outline" className="mt-3">
                <Link to="/profile">Set up profile</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,420px)_1fr]">
        <div className="space-y-4 self-start lg:sticky lg:top-24">
          {results ? (
            <Card className="animate-pop-in">
              <CardContent className="space-y-3 py-5">
                <p className="flex items-center gap-2 font-medium">
                  <CheckCircle2 className="size-5 shrink-0 text-safe" />
                  Report ready
                </p>
                <p className="text-sm text-muted-foreground">
                  {results.length} items audited from {PLATFORM_LABEL[effectivePlatform]} — the full
                  report is alongside. Fix your cart in the app, then re-audit to see your score climb.
                </p>
                <Button variant="outline" className="w-full" onClick={resetAll}>
                  <RotateCcw className="mr-2 size-4" />
                  Audit another cart
                </Button>
              </CardContent>
            </Card>
          ) : (
            <>
          <Card className="animate-pop-in" style={{ animationDelay: "260ms" }}>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <ShoppingCart className="size-4.5 text-primary" />
                1 · Upload cart screenshots
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label>Which app is the cart from?</Label>
                <div className="flex flex-wrap gap-2">
                  {PLATFORM_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      onClick={() => setPlatformChoice(opt.value)}
                      className={`hover-press rounded-full border px-3 py-1.5 text-sm transition-colors ${
                        platformChoice === opt.value
                          ? "border-primary bg-primary/10 text-foreground"
                          : "border-border text-muted-foreground hover:border-primary hover:text-foreground"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOver(true);
                }}
                onDragLeave={() => setDragOver(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragOver(false);
                  void addFiles(e.dataTransfer.files);
                }}
                className={`rounded-lg border border-dashed p-4 text-center transition-colors ${
                  dragOver ? "border-primary bg-primary/5" : "border-border bg-secondary/50"
                }`}
              >
                <ImagePlus className="mx-auto size-6 text-muted-foreground" />
                <p className="mt-2 text-sm text-muted-foreground">
                  Drop up to {MAX_SCREENSHOTS} screenshots here, or
                </p>
                <label className="mt-2 inline-block">
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    className="sr-only"
                    onChange={(e) => {
                      if (e.target.files) void addFiles(e.target.files);
                      e.target.value = "";
                    }}
                  />
                  <span className="hover-press inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-border bg-card px-3 py-1.5 text-sm font-medium hover:border-primary hover:text-primary">
                    Choose images
                  </span>
                </label>
                <p className="mt-2 text-xs text-muted-foreground">
                  Long cart? Scroll and take 2–3 screenshots — duplicates are merged automatically.
                </p>
              </div>

              {images.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {images.map((src, i) => (
                    <div key={i} className="relative">
                      <img
                        src={src}
                        alt={`Cart screenshot ${i + 1}`}
                        className="h-24 w-[4.25rem] rounded-lg border border-border object-cover shadow-sm"
                      />
                      <button
                        aria-label={`Remove screenshot ${i + 1}`}
                        onClick={() => setImages((prev) => prev.filter((_, j) => j !== i))}
                        className="absolute -top-1.5 -right-1.5 flex size-5 items-center justify-center rounded-full border border-border bg-card text-muted-foreground hover:text-destructive"
                      >
                        <X className="size-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <Button onClick={runExtract} disabled={extracting || images.length === 0} className="w-full">
                {extracting ? (
                  <Loader2 className="mr-2 size-4 animate-spin" />
                ) : (
                  <Sparkles className="mr-2 size-4" />
                )}
                {extracting ? "Reading your cart…" : "Extract items from screenshots"}
              </Button>

              {extractError && (
                <p className="flex items-start gap-2 rounded-lg border border-warn/50 bg-warn/12 p-3 text-sm">
                  <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warn" /> {extractError}
                </p>
              )}
              {extractNote && !extractError && (
                <p className="text-xs text-muted-foreground">AI note: {extractNote}</p>
              )}
              {detectedPlatform && platformChoice === "auto" && (
                <p className="text-xs text-muted-foreground">
                  Detected platform: {PLATFORM_LABEL[detectedPlatform]}
                </p>
              )}
            </CardContent>
          </Card>

          {rows !== null && (
            <Card className="animate-fade-up">
              <CardHeader>
                <CardTitle className="text-base">2 · Confirm your items ({rows.length})</CardTitle>
                <p className="text-sm text-muted-foreground">
                  AI can misread a blurry screenshot — fix names or quantities, remove anything wrong,
                  then run the audit.
                </p>
              </CardHeader>
              <CardContent className="space-y-3">
                {rows.map((row) => (
                  <div key={row.id} className="space-y-2 rounded-lg border border-border bg-secondary/40 p-3">
                    <Input
                      value={row.name}
                      onChange={(e) => updateRow(row.id, { name: e.target.value })}
                      aria-label="Product name"
                      className="bg-card"
                    />
                    <div className="flex items-center gap-2">
                      <div className="flex items-center gap-1">
                        <button
                          aria-label="Decrease quantity"
                          onClick={() => updateRow(row.id, { quantity: Math.max(1, row.quantity - 1) })}
                          className="flex size-7 items-center justify-center rounded-md border border-border bg-card hover:border-primary"
                        >
                          <Minus className="size-3.5" />
                        </button>
                        <Input
                          value={row.quantity}
                          inputMode="numeric"
                          aria-label="Quantity"
                          className="w-14 bg-card text-center"
                          onChange={(e) => {
                            const n = parseInt(e.target.value.replace(/\D/g, ""), 10);
                            updateRow(row.id, { quantity: Number.isFinite(n) && n > 0 ? n : 1 });
                          }}
                        />
                        <button
                          aria-label="Increase quantity"
                          onClick={() => updateRow(row.id, { quantity: row.quantity + 1 })}
                          className="flex size-7 items-center justify-center rounded-md border border-border bg-card hover:border-primary"
                        >
                          <Plus className="size-3.5" />
                        </button>
                      </div>
                      <span className="flex-1 truncate text-xs text-muted-foreground">
                        {[row.brand, row.pack_size, row.price_inr !== null ? `₹${row.price_inr}` : null]
                          .filter(Boolean)
                          .join(" · ") || " "}
                      </span>
                      <button
                        aria-label={`Remove ${row.name}`}
                        onClick={() => setRows((prev) => (prev ? prev.filter((r) => r.id !== row.id) : prev))}
                        className="flex size-7 shrink-0 items-center justify-center rounded-md border border-border bg-card text-muted-foreground hover:border-destructive hover:text-destructive"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </div>
                  </div>
                ))}

                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      setRows((prev) => [
                        ...(prev ?? []),
                        toRow({ name: "", brand: null, pack_size: null, quantity: 1, price_inr: null }),
                      ])
                    }
                  >
                    <Plus className="mr-1.5 size-4" /> Add an item manually
                  </Button>
                  <Button onClick={runAudit} disabled={auditing || rows.length === 0} className="flex-1">
                    {auditing ? (
                      <Loader2 className="mr-2 size-4 animate-spin" />
                    ) : (
                      <ShieldAlert className="mr-2 size-4" />
                    )}
                    {auditing && progress
                      ? `Analysing… ${progress.done} of ${progress.total}`
                      : "Analyse my cart"}
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}
            </>
          )}
        </div>

        <div>
          {!results && !auditing && (
            <div
              className="animate-fade-up flex h-full min-h-64 flex-col items-center justify-center rounded-xl border border-dashed border-border bg-grid-paper p-10 text-center"
              style={{ animationDelay: "300ms" }}
            >
              <p className="max-w-sm text-sm text-muted-foreground">
                Your Cart Report will appear here: one overall cart score, every item scored worst-first,
                personal warnings from your health profile, and healthier swaps for the worst offenders.
              </p>
            </div>
          )}

          {auditing && (
            <div className="animate-shimmer animate-fade-up flex items-center gap-2 rounded-xl border border-border p-6 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin" />
              Checking item {progress ? progress.done + 1 : 1} of {progress?.total ?? rows?.length ?? 0}
              against Open Food Facts and your health profile…
            </div>
          )}

          {results && summary && (
            <div className="space-y-6">
              <Card className="animate-pop-in overflow-hidden">
                <div className="flex flex-col gap-6 p-6 md:flex-row md:items-center">
                  <div className="flex-1">
                    <p className="text-eyebrow text-muted-foreground">Cart Report · {PLATFORM_LABEL[effectivePlatform]}</p>
                    <h2 className="mt-1 text-2xl leading-tight font-semibold">Your cart, audited</h2>
                    {summary.score !== null ? (
                      <p className="mt-3 text-sm text-muted-foreground">{verdictFor(summary.score)}</p>
                    ) : (
                      <p className="mt-3 text-sm text-muted-foreground">
                        None of the items could be scored — Open Food Facts has no usable data for them
                        yet. They are listed below with the reason for each.
                      </p>
                    )}
                    <div className="mt-4 flex flex-wrap gap-2 text-sm">
                      <Badge variant="secondary">
                        {summary.scoredLines} of {summary.itemLines} items scored
                      </Badge>
                      {summary.noDataLines > 0 && <Badge variant="outline">{summary.noDataLines} no data</Badge>}
                      <Badge variant="outline">{summary.totalQuantity} units total</Badge>
                      {summary.totalValueInr !== null && (
                        <Badge variant="outline">Cart value ≈ ₹{summary.totalValueInr.toLocaleString("en-IN")}</Badge>
                      )}
                    </div>
                    {bands.total > 0 && (
                      <div className="mt-5 max-w-md">
                        <div className="flex h-2.5 overflow-hidden rounded-full bg-muted">
                          {bands.clean > 0 && (
                            <div
                              style={{ width: `${(bands.clean / bands.total) * 100}%`, background: "var(--color-safe)" }}
                            />
                          )}
                          {bands.moderate > 0 && (
                            <div
                              style={{
                                width: `${(bands.moderate / bands.total) * 100}%`,
                                background: "var(--color-warn)",
                              }}
                            />
                          )}
                          {bands.poor > 0 && (
                            <div
                              style={{
                                width: `${(bands.poor / bands.total) * 100}%`,
                                background: "var(--color-destructive)",
                              }}
                            />
                          )}
                        </div>
                        <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                          <span>
                            <span
                              className="mr-1.5 inline-block size-2 rounded-full"
                              style={{ background: "var(--color-safe)" }}
                            />
                            Clean × {bands.clean}
                          </span>
                          <span>
                            <span
                              className="mr-1.5 inline-block size-2 rounded-full"
                              style={{ background: "var(--color-warn)" }}
                            />
                            Caution × {bands.moderate}
                          </span>
                          <span>
                            <span
                              className="mr-1.5 inline-block size-2 rounded-full"
                              style={{ background: "var(--color-destructive)" }}
                            />
                            High concern × {bands.poor}
                          </span>
                        </p>
                      </div>
                    )}
                  </div>
                  {summary.score !== null && (
                    <ScoreDial
                      score={summary.score}
                      band={summary.score >= 75 ? "clean" : summary.score >= 45 ? "moderate" : "poor"}
                    />
                  )}
                </div>
              </Card>

              {sortedResults.map((r, i) => (
                <Card
                  key={`${r.item.name}-${i}`}
                  className="animate-fade-up overflow-hidden border-l-4"
                  style={{
                    animationDelay: `${Math.min(i, 8) * 70}ms`,
                    borderLeftColor:
                      r.status === "scored" && r.report
                        ? r.report.score >= 75
                          ? "var(--color-safe)"
                          : r.report.score >= 45
                            ? "var(--color-warn)"
                            : "var(--color-destructive)"
                        : "var(--color-border)",
                  }}
                >
                  <CardContent className="space-y-3 py-5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      {r.product?.imageUrl && (
                        <img
                          src={r.product.imageUrl}
                          alt=""
                          loading="lazy"
                          onError={(e) => {
                            e.currentTarget.style.display = "none";
                          }}
                          className="size-16 shrink-0 rounded-xl border border-border bg-white object-contain p-1"
                        />
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="text-base leading-snug font-semibold">
                          {(r.item.name.split("|")[0] ?? r.item.name).trim()}
                          {r.item.quantity > 1 ? ` × ${r.item.quantity}` : ""}
                        </p>
                        <p className="mt-1.5 flex flex-wrap gap-1.5">
                          {[r.item.brand, r.item.pack_size, r.item.price_inr !== null ? `₹${r.item.price_inr}` : null]
                            .filter(Boolean)
                            .map((chip, ci) => (
                              <span
                                key={ci}
                                className="rounded-md bg-muted px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground"
                              >
                                {chip}
                              </span>
                            ))}
                        </p>
                        {r.status === "scored" &&
                          r.matchedName &&
                          r.matchedName.trim().toLowerCase() !== r.item.name.trim().toLowerCase() && (
                            <p className="mt-1.5 flex items-center gap-1.5 text-xs text-muted-foreground">
                              <span className="rounded bg-primary/10 px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-primary uppercase">
                                OFF match
                              </span>
                              {r.matchedBrand ? `${r.matchedBrand} ` : ""}
                              {r.matchedName}
                            </p>
                          )}
                      </div>
                      {r.status === "scored" && r.report ? (
                        <Badge variant={scoreBadgeVariant(r.report.score)} className="tabular-nums">
                          {r.report.score}/100
                        </Badge>
                      ) : (
                        <Badge variant="outline">Not scored</Badge>
                      )}
                    </div>

                    {r.status === "no-data" ? (
                      <p className="flex items-start gap-2 text-sm text-muted-foreground">
                        <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warn" />
                        Couldn't score — no data found. {r.note}
                      </p>
                    ) : (
                      r.report && (
                        <>
                          {r.report.alerts.length > 0 && (
                            <div className="space-y-2">
                              {r.report.alerts.map((alert) => (
                                <div
                                  key={alert.id}
                                  className="flex items-start gap-2.5 rounded-xl border border-destructive/40 bg-destructive/5 p-3"
                                >
                                  <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-destructive/10">
                                    <ShieldAlert className="size-4 text-destructive" />
                                  </span>
                                  <span className="text-sm leading-snug">
                                    <span className="font-semibold">{alert.title}.</span>{" "}
                                    <span className="text-muted-foreground">{alert.detail}</span>
                                  </span>
                                </div>
                              ))}
                            </div>
                          )}
                          <div className="overflow-hidden rounded-xl border border-border">
                            <p className="border-b border-border bg-muted/40 px-3 py-2 text-eyebrow text-muted-foreground">
                              Why this score
                            </p>
                            {r.report.flags.length > 0 ? (
                              <>
                                <ul className="divide-y divide-border">
                                  {r.report.flags.slice(0, 3).map((flag) => {
                                    const parts = flag.detail.split(" — ");
                                    const value = parts.length > 1 ? parts[0] : null;
                                    const desc = parts.length > 1 ? parts.slice(1).join(" — ") : flag.detail;
                                    const sev =
                                      flag.severity === "high"
                                        ? { bg: "bg-destructive/10", text: "text-destructive" }
                                        : flag.severity === "moderate"
                                          ? { bg: "bg-warn/10", text: "text-warn" }
                                          : { bg: "bg-muted", text: "text-muted-foreground" };
                                    return (
                                      <li key={flag.id} className="flex items-start gap-2.5 px-3 py-2.5">
                                        <span
                                          className={`flex size-7 shrink-0 items-center justify-center rounded-lg ${sev.bg}`}
                                        >
                                          <AlertTriangle className={`size-4 ${sev.text}`} />
                                        </span>
                                        <span className="min-w-0 flex-1">
                                          <span className="flex flex-wrap items-center gap-2">
                                            <span className="text-sm leading-snug font-semibold">{flag.title}</span>
                                            {value && (
                                              <span className="rounded-md bg-muted px-1.5 py-0.5 text-[11px] font-semibold tabular-nums">
                                                {value}
                                              </span>
                                            )}
                                          </span>
                                          <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">
                                            {desc}
                                          </span>
                                        </span>
                                      </li>
                                    );
                                  })}
                                </ul>
                                {r.report.flags.length > 3 && (
                                  <p className="border-t border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
                                    + {r.report.flags.length - 3} more flags in the full product report
                                  </p>
                                )}
                              </>
                            ) : (
                              <p className="flex items-center gap-2 px-3 py-2.5 text-sm text-muted-foreground">
                                <CheckCircle2 className="size-4 shrink-0 text-safe" />
                                No flagged additives or nutrition concerns for this item.
                              </p>
                            )}
                          </div>

                          {r.swaps.length > 0 && (
                            <div className="space-y-2 border-t border-border pt-3">
                              <p className="flex items-center gap-2 text-sm font-medium">
                                <Sparkles className="size-4 text-primary" /> Healthier swaps
                              </p>
                              <div className="grid gap-2 sm:grid-cols-2">
                                {r.swaps.map((swap) => (
                                  <div key={swap.product.barcode} className="rounded-lg border border-border p-3">
                                    <div className="flex items-center justify-between gap-2">
                                      <p className="text-eyebrow text-muted-foreground">
                                        {swap.product.brand || "Unbranded"}
                                      </p>
                                      <Badge variant="secondary" className="tabular-nums">
                                        {swap.report.score}/100
                                      </Badge>
                                    </div>
                                    <div className="mt-1.5 flex items-start gap-2.5">
                                      {swap.product.imageUrl && (
                                        <img
                                          src={swap.product.imageUrl}
                                          alt=""
                                          loading="lazy"
                                          onError={(e) => {
                                            e.currentTarget.style.display = "none";
                                          }}
                                          className="size-11 shrink-0 rounded-lg border border-border bg-white object-contain p-0.5"
                                        />
                                      )}
                                      <p className="text-sm leading-snug font-medium">{swap.product.name}</p>
                                    </div>
                                    <p className="mt-1 text-xs font-medium text-primary">
                                      +{swap.gain} safety points
                                    </p>
                                    {swap.reasons.length > 0 && (
                                      <p className="mt-1 text-xs text-muted-foreground">
                                        {swap.reasons.slice(0, 2).join(" · ")}
                                      </p>
                                    )}
                                    <a
                                      href={platformSearchUrl(
                                        effectivePlatform,
                                        `${swap.product.brand} ${swap.product.name}`,
                                      )}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="hover-press mt-3 inline-flex items-center gap-1.5 rounded-md border border-border px-2.5 py-1.5 text-xs font-medium transition-colors hover:border-primary hover:text-primary"
                                    >
                                      <ShoppingCart className="size-3.5" />
                                      Find on {PLATFORM_LABEL[effectivePlatform]}
                                      <ExternalLink className="size-3 opacity-60" />
                                    </a>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                        </>
                      )
                    )}
                  </CardContent>
                </Card>
              ))}

              <p className="text-xs text-muted-foreground">
                Scores use the same engine as barcode scans, matched by product name on Open Food Facts —
                a name match is less certain than a barcode, so check the matched product name on each
                card. Swap buttons open a search inside the app; live stock there isn't guaranteed.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
