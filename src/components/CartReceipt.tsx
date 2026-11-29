import { useEffect, useState, type ReactNode } from "react";
import { RotateCcw } from "lucide-react";
import type { CartItemAudit } from "@/lib/cartAudit";

/*
 * The Cart Report, printed as a shop receipt.
 *
 * A little printer sits at the top of the report and the audit comes out
 * of its slot line by line on thermal paper: platform and date first,
 * then every item worst-first with its score, the bad ones circled in
 * red marker as their line lands. Totals print, the cart-score stamp
 * slams onto the paper, the barcode prints last — and the finished
 * receipt tears off with a tiny dip. The detailed item cards still
 * follow below the receipt in the report.
 */

type Bands = { total: number; clean: number; moderate: number; poor: number };

type Props = {
  platformLabel: string;
  verdict: string | null;
  score: number | null;
  itemLines: number;
  scoredLines: number;
  noDataLines: number;
  totalQuantity: number;
  totalValueInr: number | null;
  bands: Bands;
  lines: CartItemAudit[];
};

const STAMP_BY_BAND = {
  clean: { word: "SAFE", tone: "border-safe text-safe" },
  moderate: { word: "CAUTION", tone: "border-warn text-warn" },
  poor: { word: "AVOID", tone: "border-destructive text-destructive" },
} as const;

/** The torn bottom edge of the receipt: a zigzag polygon (teeth every 5%). */
const TORN_EDGE = (() => {
  const pts: string[] = ["0% 0%", "100% 0%", "100% calc(100% - 6px)"];
  for (let x = 95; x > 0; x -= 5) {
    pts.push(`${x + 2.5}% 100%`, `${x}% calc(100% - 6px)`);
  }
  pts.push("0% calc(100% - 6px)");
  return `polygon(${pts.join(", ")})`;
})();

/** Deterministic little barcode printed from a seed string. */
function barcodeBars(seed: string): number[] {
  const widths: number[] = [];
  let acc = 7;
  for (let i = 0; i < 46; i++) {
    acc = (acc * 31 + (seed.charCodeAt(i % seed.length) || 13) * (i + 3)) % 997;
    widths.push((acc % 3) + 1);
  }
  return widths;
}

function Line({
  delay,
  children,
  className,
}: {
  delay: number;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={`receipt-line ${className ?? ""}`} style={{ animationDelay: `${delay}ms` }}>
      {children}
    </div>
  );
}

function Rule({ delay, double }: { delay: number; double?: boolean }) {
  return (
    <Line delay={delay}>
      <div
        className={
          double
            ? "my-2 border-y-[3px] border-double border-black/60"
            : "my-2 border-t border-dashed border-black/40"
        }
      />
    </Line>
  );
}

/** A poor score, circled by hand in red marker just after its line prints. */
function CircledScore({ score, delay }: { score: number; delay: number }) {
  return (
    <span className="relative inline-block px-1.5 py-0.5 font-bold tabular-nums">
      {score}
      <svg
        className="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
        viewBox="0 0 100 44"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path
          className="marker-circle"
          style={{ animationDelay: `${delay}ms` }}
          d="M51 4 C74 2 97 9 98 22 C99 35 76 41 50 41 C25 41 4 35 2.5 22 C1 10 24 4.5 52 5"
          fill="none"
          stroke="#dc2626"
          strokeWidth={3.4}
          strokeLinecap="round"
          pathLength={100}
        />
      </svg>
    </span>
  );
}

export function CartReceipt({
  platformLabel,
  verdict,
  score,
  itemLines,
  scoredLines,
  noDataLines,
  totalQuantity,
  totalValueInr,
  bands,
  lines,
}: Props) {
  const [printId, setPrintId] = useState(0);
  const [printed, setPrinted] = useState(false);

  /* Print choreography: header, then one slow beat per item as the
     paper feeds out of the slot, then totals, then the stamp. */
  const perItem = lines.length > 8 ? 170 : 260;
  const itemsStart = 460;
  const itemDelay = (i: number) => itemsStart + i * perItem;
  const totalsDelay = itemsStart + lines.length * perItem + 180;
  const stampDelay = totalsDelay + 380;
  const doneAt = stampDelay + 600;

  useEffect(() => {
    setPrinted(false);
    const t = setTimeout(() => setPrinted(true), doneAt);
    return () => clearTimeout(t);
  }, [printId, doneAt]);

  const band = score === null ? null : score >= 75 ? "clean" : score >= 45 ? "moderate" : "poor";
  const stamp = band ? STAMP_BY_BAND[band] : null;
  const now = new Date();
  const dateText = now
    .toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })
    .toUpperCase();
  const timeText = now.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" }).toUpperCase();
  const bars = barcodeBars(`${platformLabel}-${score ?? "NA"}-${itemLines}`);

  return (
    <div key={printId} style={{ perspective: "1200px" }}>
      {/* The printer */}
      <div className="relative z-20 mx-auto w-[min(500px,96vw)]">
        <div className="rounded-2xl bg-gradient-to-b from-zinc-600 via-zinc-800 to-zinc-900 px-5 pt-3 pb-3.5 shadow-xl ring-1 ring-black/50">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] tracking-[0.3em] text-zinc-400">
              PURELABEL · RECEIPT PRINTER
            </span>
            <span
              className={`size-2 rounded-full bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.9)] ${
                printed ? "" : "animate-pulse"
              }`}
              aria-hidden="true"
            />
          </div>
          <div
            className="mt-2.5 h-2 rounded-full bg-black shadow-[inset_0_2px_4px_rgba(0,0,0,1)] ring-1 ring-white/15"
            aria-hidden="true"
          />
        </div>
      </div>

      {/* The paper, feeding out of the slot: the wrapper's clip window
          grows downward over the whole print, so the sheet physically
          slides out of the printer while the lines land on it. When the
          print finishes the same wrapper does the tear-off dip. */}
      <div
        className={`paper-emerge${printed ? " receipt-tear" : ""}`}
        style={{ "--emerge-duration": `${stampDelay}ms` } as React.CSSProperties}
      >
        <div
          className="relative z-10 mx-auto -mt-2.5 w-[min(460px,92vw)] px-6 pt-6 pb-6 font-mono text-[13px] leading-relaxed text-zinc-900"
          style={{
            clipPath: TORN_EDGE,
            transform: "rotateX(2deg)",
            transformOrigin: "top center",
            background:
              "repeating-linear-gradient(0deg, rgb(0 0 0 / 0.014) 0 2px, transparent 2px 4px), linear-gradient(90deg, rgb(0 0 0 / 0.055), transparent 7%, transparent 93%, rgb(0 0 0 / 0.055)), linear-gradient(#fffef9, #fcfbf3)",
            boxShadow:
              "inset 12px 0 16px -12px rgb(0 0 0 / 0.22), inset -12px 0 16px -12px rgb(0 0 0 / 0.22), 0 24px 38px -14px rgb(30 27 20 / 0.45)",
          }}
        >
          {/* Shop header */}
          <Line delay={60} className="text-center">
            <p className="font-display text-[22px] font-bold tracking-[0.18em]">PURELABEL</p>
            <p className="mt-0.5 text-[11px] tracking-[0.34em] text-zinc-600">** CART AUDIT **</p>
          </Line>
          <Rule delay={160} />
          <Line delay={240}>
            <div className="space-y-0.5 text-[12px]">
              <p className="flex justify-between">
                <span className="text-zinc-500">PLATFORM</span>
                <span className="font-semibold tracking-wider uppercase">{platformLabel}</span>
              </p>
              <p className="flex justify-between">
                <span className="text-zinc-500">DATE</span>
                <span>
                  {dateText} · {timeText}
                </span>
              </p>
              <p className="flex justify-between">
                <span className="text-zinc-500">ITEMS</span>
                <span>
                  {itemLines} LINES · {totalQuantity} UNITS
                </span>
              </p>
            </div>
          </Line>
          <Rule delay={330} />

          {/* Item lines, worst first — the bad ones get circled */}
          <div>
            {lines.map((r, i) => {
              const s = r.status === "scored" && r.report ? r.report.score : null;
              const poor = s !== null && s < 45;
              const name = (r.item.name.split("|")[0] ?? r.item.name).trim();
              return (
                <Line key={`${r.item.name}-${i}`} delay={itemDelay(i)}>
                  <div className="flex items-start gap-1.5 py-[2px]">
                    <span className="min-w-0 flex-[3] leading-snug uppercase">
                      {name}
                      {r.item.quantity > 1 ? <span className="text-zinc-500"> ×{r.item.quantity}</span> : null}
                    </span>
                    <span
                      className="mx-1 mt-[9px] min-w-3 flex-[1] border-t-2 border-dotted border-black/25"
                      aria-hidden="true"
                    />
                    {r.item.price_inr !== null && (
                      <span className="leading-snug text-zinc-500 tabular-nums">₹{r.item.price_inr}</span>
                    )}
                    {s !== null ? (
                      poor ? (
                        <CircledScore score={s} delay={itemDelay(i) + 220} />
                      ) : (
                        <span className="px-1.5 leading-snug font-bold tabular-nums">{s}</span>
                      )
                    ) : (
                      <span className="px-1.5 text-[11px] leading-snug tracking-wider text-zinc-500">NO DATA</span>
                    )}
                  </div>
                </Line>
              );
            })}
          </div>

          <Rule delay={totalsDelay} />

          {/* Totals */}
          <Line delay={totalsDelay + 90}>
            <div className="space-y-0.5 text-[12px]">
              <p className="flex justify-between">
                <span className="text-zinc-500">SCORED</span>
                <span>
                  {scoredLines} OF {itemLines}
                  {noDataLines > 0 ? ` · ${noDataLines} NO DATA` : ""}
                </span>
              </p>
              {bands.total > 0 && (
                <p className="flex justify-between">
                  <span className="text-zinc-500">MIX</span>
                  <span>
                    CLEAN {bands.clean} · CAUTION {bands.moderate} · AVOID {bands.poor}
                  </span>
                </p>
              )}
              {totalValueInr !== null && (
                <p className="flex justify-between">
                  <span className="text-zinc-500">CART VALUE</span>
                  <span>≈ ₹{totalValueInr.toLocaleString("en-IN")}</span>
                </p>
              )}
            </div>
          </Line>

          <Rule delay={totalsDelay + 170} double />

          {/* The cart score with its stamp beside it — no dead space,
              nothing covered. */}
          <Line delay={totalsDelay + 240}>
            {score !== null && stamp ? (
              <>
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-[13px] font-bold tracking-[0.2em]">CART SCORE</p>
                    <p className="mt-1 font-display text-[32px] leading-none font-bold tabular-nums">
                      {score}/100
                    </p>
                  </div>
                  <div
                    className={`score-stamp pointer-events-none relative flex size-[92px] shrink-0 rotate-[-10deg] flex-col items-center justify-center rounded-full border-[3px] bg-[#fffef9]/85 text-center shadow-md ${stamp.tone}`}
                    style={{ animationDelay: `${stampDelay}ms` }}
                    role="img"
                    aria-label={`Cart verdict: ${stamp.word}, score ${score} out of 100`}
                  >
                    <span
                      className="pointer-events-none absolute inset-1 rounded-full border border-current opacity-60"
                      aria-hidden="true"
                    />
                    <span className="font-mono text-[7px] font-semibold tracking-[0.22em]">PURELABEL</span>
                    <span className="font-display text-[17px] leading-tight font-bold tracking-wide">
                      {stamp.word}
                    </span>
                    <span className="font-mono text-[10px] font-semibold">{score}/100</span>
                  </div>
                </div>
                {verdict && (
                  <p className="mt-2 font-sans text-[12.5px] text-zinc-600 normal-case">{verdict}</p>
                )}
              </>
            ) : (
              <p className="text-[12px] text-zinc-600">
                NO SCORES AVAILABLE — OPEN FOOD FACTS HAS NO USABLE DATA FOR THESE ITEMS YET.
              </p>
            )}
          </Line>

          {/* Barcode + sign-off */}
          <Line delay={score !== null ? stampDelay + 260 : totalsDelay + 320} className="mt-3 text-center">
            <p className="text-[11px] tracking-[0.3em] text-zinc-600">*** THANK YOU ***</p>
            <div className="mt-3 flex h-11 items-stretch justify-center gap-[2px]" aria-hidden="true">
              {bars.map((w, i) => (
                <span
                  key={i}
                  className={i % 3 === 2 ? "bg-transparent" : "bg-zinc-900"}
                  style={{ width: `${w + 1}px` }}
                />
              ))}
            </div>
            <p className="mt-2 text-[10px] tracking-[0.26em] text-zinc-500">
              CHECK BEFORE YOU PAY · PURELABEL
            </p>
          </Line>

          {/* The curl of fresh paper at the tear */}
          <div
            className="pointer-events-none absolute right-0 bottom-1.5 left-0 h-7 bg-gradient-to-b from-transparent via-white/60 to-black/[0.07]"
            aria-hidden="true"
          />
        </div>
      </div>

      {/* Reprint */}
      {printed && (
        <div className="animate-fade-up mt-5 text-center">
          <button
            type="button"
            onClick={() => setPrintId((n) => n + 1)}
            className="hover-press inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3.5 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            <RotateCcw className="size-3.5" />
            Reprint receipt
          </button>
        </div>
      )}
    </div>
  );
}
