import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Check } from "lucide-react";

/*
 * PureLabel intro — the homepage opens sealed inside a giant printed food
 * label, and the label breaks apart to let you in.
 *
 * Sequence:
 * 1. Examination (~1.2 s): nutrition rows are read off one by one and two
 *    additives in the ingredient list get flagged. No percentage counter —
 *    the checking-off is the progress.
 * 2. A VERIFIED stamp slams onto the packet.
 * 3. Crack lines shoot across the label along its section boundaries.
 * 4. The label breaks into eight pieces (two header pieces, two nutrition
 *    pieces, the ingredients panel, three base pieces). Each piece shakes, cracks free,
 *    rotates and falls away with gravity — revealing the live homepage
 *    through the holes, piece by piece.
 *
 * Technique: the full label sheet is rendered once per piece, each copy
 * clipped to that piece's polygon (CSS clip-path). Neighbouring polygons
 * overlap by ~0.6% so no hairline gaps can appear; identical content makes
 * the overlaps invisible.
 *
 * Behaviour:
 * - Click / tap anywhere skips straight to the breaking.
 * - Once per browser session (sessionStorage flag); `?intro=1` forces a
 *   replay for demos. Never plays with prefers-reduced-motion.
 * - An inline head script (routes/index.tsx) adds `intro-seen` to <html>
 *   before first paint for returning visitors, and a CSS failsafe hides
 *   the veil after 6 s if JavaScript never runs (cancelled once it does).
 */

const FLAG = "purelabel.intro.v1";
const DURATION = 1150;

type Phase = "play" | "stamp" | "crack" | "break" | "gone";

const useIsoLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

/* ---- Piece geometry -------------------------------------------------------
 * Shared jagged edges between the eight pieces (x%, y%):
 *  A: header bottom (full width)      B: nutrition | ingredients divider
 *  C: panels bottom (full width)      E: divider inside the header band
 *  H: divider inside the nutrition panel
 *  F, G: dividers inside the base band
 */
type Pt = readonly [number, number];
const EDGE_A: Pt[] = [
  [0, 16.5], [14, 17.8], [27, 16.2], [41, 17.5], [55, 16.4], [68, 17.9], [82, 16.6], [100, 17.4],
];
const EDGE_B: Pt[] = [
  [52.5, 16.9], [51.2, 29], [53.4, 41], [51.8, 54], [52.6, 67.9],
];
const B_TOP: Pt[] = [
  [52.5, 16.9], [51.2, 29], [53.4, 41], [52.8, 42.4],
];
const B_BOT: Pt[] = [
  [52.8, 42.4], [51.8, 54], [52.6, 67.9],
];
const EDGE_C: Pt[] = [
  [0, 67.8], [15, 66.6], [29, 68.4], [44, 67.1], [58, 68.6], [73, 67.3], [87, 68.2], [100, 67.5],
];
const EDGE_E: Pt[] = [
  [47, 0], [46.2, 8], [47.8, 17.2],
];
const EDGE_H: Pt[] = [
  [0, 42.3], [13, 41.4], [26, 42.8], [39, 41.8], [52.8, 42.4],
];
const EDGE_F: Pt[] = [
  [34.2, 67.6], [33.2, 79], [35, 90], [34.2, 100.5],
];
const EDGE_G: Pt[] = [
  [66.2, 67.4], [65.2, 79], [67, 90], [66.2, 100.5],
];
/* Extra decorative crack branches inside two panels. */
const BRANCH_1: Pt[] = [
  [27, 16.9], [23.5, 29], [26.5, 43],
];
const BRANCH_2: Pt[] = [
  [73, 67.6], [77.5, 54], [74, 41],
];

const fmt = (pts: Pt[]) => pts.map(([x, y]) => `${x}% ${y}%`).join(", ");
const shift = (pts: Pt[], dx: number, dy: number): Pt[] =>
  pts.map(([x, y]) => [x + dx, y + dy] as const);
const upTo = (pts: Pt[], xMax: number) => pts.filter(([x]) => x <= xMax);
const from = (pts: Pt[], xMin: number) => pts.filter(([x]) => x >= xMin);
const line = (pts: Pt[]) => pts.map(([x, y]) => `${x},${y}`).join(" ");

interface Piece {
  clip: string;
  fall: string;
  delay: number;
}

const PIECES: Piece[] = [
  {
    // Header — left (masthead)
    clip: `polygon(0% 0%, 47% 0%, ${fmt(shift(EDGE_E.slice(1), 0.6, 0))}, ${fmt(
      [...upTo(EDGE_A, 41)].reverse(),
    )})`,
    fall: "translate(-2%, 110%) rotate(-3deg)",
    delay: 0,
  },
  {
    // Header — right (barcode)
    clip: `polygon(47% 0%, 100% 0%, ${fmt([...from(EDGE_A, 41)].reverse())}, ${fmt(
      [...shift(EDGE_E, -0.6, 0)].reverse(),
    )})`,
    fall: "translate(2%, 108%) rotate(3.5deg)",
    delay: 100,
  },
  {
    // Nutrition — upper rows
    clip: `polygon(${fmt(shift(upTo(EDGE_A, 55), 0, -0.6))}, ${fmt(shift(B_TOP, 0.6, 0))}, ${fmt(
      [...shift(EDGE_H, 0, 0.6)].reverse(),
    )})`,
    fall: "translate(-2.5%, 112%) rotate(-5deg)",
    delay: 200,
  },
  {
    // Ingredients panel
    clip: `polygon(${fmt(shift(from(EDGE_A, 41), 0, -0.6))}, 100% 0%, 100% 100%, ${fmt(
      [...shift(from(EDGE_C, 44), 0, 0.6)].reverse(),
    )}, ${fmt([...shift(EDGE_B, -0.6, 0)].reverse())})`,
    fall: "translate(2.5%, 110%) rotate(5.5deg)",
    delay: 310,
  },
  {
    // Nutrition — lower rows
    clip: `polygon(${fmt(shift(EDGE_H, 0, -0.6))}, ${fmt(shift(B_BOT, 0.6, 0))}, ${fmt(
      [...shift(upTo(EDGE_C, 58), 0, 0.6)].reverse(),
    )})`,
    fall: "translate(-1.5%, 115%) rotate(4deg)",
    delay: 420,
  },
  {
    // Base — left
    clip: `polygon(${fmt(shift(upTo(EDGE_C, 29), 0, -0.6))}, ${fmt(shift(EDGE_F, 0.6, 0))}, 0% 100%)`,
    fall: "translate(-3%, 116%) rotate(-6deg)",
    delay: 560,
  },
  {
    // Base — middle
    clip: `polygon(${fmt(shift(upTo(from(EDGE_C, 29), 73), 0, -0.6))}, ${fmt(
      shift(EDGE_G, 0.6, 0),
    )}, 34.2% 100%, ${fmt([...shift(EDGE_F, -0.6, 0)].reverse())})`,
    fall: "translate(0%, 118%) rotate(2.5deg)",
    delay: 660,
  },
  {
    // Base — right
    clip: `polygon(${fmt(shift(from(EDGE_C, 58), 0, -0.6))}, 100% 100%, 66.2% 100%, ${fmt(
      [...shift(EDGE_G, -0.6, 0)].reverse(),
    )})`,
    fall: "translate(3%, 113%) rotate(6.5deg)",
    delay: 760,
  },
];

const ROWS = [
  { label: "Energy", value: "512 kcal", note: "Checked", at: 10, flag: false },
  { label: "Sugar", value: "56.3 g", note: "High — flagged", at: 30, flag: true },
  { label: "Total fat", value: "31.0 g", note: "Checked", at: 50, flag: false },
  { label: "Salt", value: "0.4 g", note: "Checked", at: 68, flag: false },
  { label: "Additives", value: "6 found", note: "2 flagged", at: 86, flag: true },
] as const;

const BARCODE_BG =
  "repeating-linear-gradient(90deg, currentColor 0 2px, transparent 2px 4px, currentColor 4px 7px, transparent 7px 9px, currentColor 9px 10px, transparent 10px 14px, currentColor 14px 17px, transparent 17px 19px)";

function CrackLines() {
  const paths = [EDGE_A, EDGE_B, EDGE_C, EDGE_E, EDGE_H, EDGE_F, EDGE_G, BRANCH_1, BRANCH_2];
  return (
    <svg
      className="intro-cracks pointer-events-none absolute inset-0 h-full w-full text-foreground/55"
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      {paths.map((pts, i) => (
        <polyline
          key={i}
          points={line(pts)}
          fill="none"
          stroke="currentColor"
          strokeWidth={i < 7 ? 1.4 : 1}
          vectorEffect="non-scaling-stroke"
        />
      ))}
    </svg>
  );
}

function LabelSheet({
  progress,
  stamped,
  cracked,
}: {
  progress: number;
  stamped: boolean;
  cracked: boolean;
}) {
  const complete = progress >= 100;
  return (
    <div className="bg-grid-paper absolute inset-0 flex flex-col bg-background px-5 py-6 sm:px-10 sm:py-8">
      {/* Packet header */}
      <div className="flex items-start justify-between gap-6">
        <div>
          <p className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            PureLabel<span className="text-primary">.</span>
          </p>
          <p className="text-eyebrow mt-1.5 text-muted-foreground">
            Ingredient safety report — Packet Nº 001
          </p>
        </div>
        <div className="text-right text-foreground/80">
          <div className="ml-auto h-8 w-24 sm:h-9 sm:w-28" style={{ backgroundImage: BARCODE_BG }} aria-hidden="true" />
          <p className="mt-1 font-mono text-[10px] tracking-[0.3em]">8 901234 567890</p>
        </div>
      </div>

      <div className="mt-5 border-t-2 border-foreground/70" />

      {/* Examination body */}
      <div className="mt-6 grid flex-1 gap-8 sm:mt-8 lg:grid-cols-[1.15fr_1fr] lg:gap-14">
        <div>
          <p className="font-mono text-[11px] tracking-[0.18em] text-primary uppercase">
            Nutrition — per 100 g
          </p>
          <ul className="mt-3">
            {ROWS.map((r) => {
              const read = progress >= r.at;
              return (
                <li
                  key={r.label}
                  className={`flex items-baseline gap-3 border-b border-border py-2.5 transition-all duration-500 sm:py-3 ${
                    read ? "opacity-100" : "opacity-45"
                  }`}
                >
                  <span className="w-24 shrink-0 font-display text-base font-medium text-foreground sm:text-lg">
                    {r.label}
                  </span>
                  <span className="font-mono text-sm text-foreground/85">{r.value}</span>
                  <span className="mx-1 flex-1 -translate-y-1 border-b border-dotted border-muted-foreground/40" />
                  <span
                    className={`flex items-center gap-1 font-mono text-[10px] tracking-[0.14em] uppercase ${
                      read ? (r.flag ? "text-destructive" : "text-primary") : "text-muted-foreground/60"
                    }`}
                  >
                    {read ? (
                      <>
                        {r.note} {!r.flag && <Check className="size-3" strokeWidth={3} />}
                      </>
                    ) : (
                      "Reading…"
                    )}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="hidden lg:block">
          <p className="font-mono text-[11px] tracking-[0.18em] text-primary uppercase">Ingredients</p>
          <p className="mt-3 text-[13px] leading-relaxed text-foreground/75">
            Refined wheat flour (maida), sugar, palm oil, cocoa solids, milk solids, emulsifiers (
            <span className={progress >= 55 ? "bg-warn/35 px-0.5 font-medium text-foreground" : ""}>
              E471
            </span>
            ,{" "}
            <span className={progress >= 80 ? "bg-destructive/15 px-0.5 font-medium text-foreground" : ""}>
              E102
            </span>
            ), raising agents, iodised salt, nature-identical flavouring substances, preservative (
            <span className={progress >= 92 ? "bg-warn/35 px-0.5 font-medium text-foreground" : ""}>
              E211
            </span>
            ).
          </p>
          <p
            className={`mt-4 font-mono text-[10px] leading-relaxed tracking-[0.14em] uppercase transition-colors duration-500 ${
              progress >= 55 ? "text-destructive" : "text-muted-foreground"
            }`}
          >
            {progress >= 55
              ? "Flagged additives are marked in the list above"
              : "Additives are flagged as they are found"}
          </p>
        </div>
      </div>

      {/* Packet footer */}
      <div className="flex items-end justify-between gap-6">
        <div className="pb-1">
          <p className="font-mono text-xs tracking-[0.18em] text-foreground uppercase">
            {complete ? "Examination complete" : "Examining packet…"}
          </p>
          <p className="mt-2 font-mono text-[11px] tracking-[0.14em] text-muted-foreground uppercase">
            {complete ? "Breaking the seal" : "Click anywhere to skip"}
          </p>
        </div>
        <p className="hidden text-right font-mono text-[10px] leading-relaxed tracking-[0.18em] text-muted-foreground uppercase sm:block">
          Sealed packet
          <br />
          Do not accept if broken
        </p>
      </div>

      {/* Verification stamp — printed on the packet, so it breaks with it */}
      {stamped && (
        <div className="intro-stamp absolute top-[38%] left-1/2 -translate-x-1/2 sm:right-[16%] sm:left-auto sm:translate-x-0">
          <div className="rounded-md border-[3px] border-primary px-5 py-3 text-center text-primary">
            <p className="font-display text-2xl font-bold tracking-[0.08em] uppercase sm:text-3xl">Verified</p>
            <p className="mt-0.5 font-mono text-[9px] tracking-[0.24em] uppercase">PureLabel safety check · Passed</p>
          </div>
        </div>
      )}

      {cracked && <CrackLines />}
    </div>
  );
}

export function IntroLoader() {
  const [phase, setPhase] = useState<Phase>("play");
  const [progress, setProgress] = useState(0);
  const skipRef = useRef<(() => void) | null>(null);
  const veilRef = useRef<HTMLDivElement>(null);

  useIsoLayoutEffect(() => {
    const root = document.documentElement;
    const forced = new URLSearchParams(window.location.search).has("intro");
    let seen = false;
    try {
      seen = !!sessionStorage.getItem(FLAG);
    } catch {
      seen = false;
    }
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (!forced && (seen || reduced || root.classList.contains("intro-seen"))) {
      setPhase("gone");
      return;
    }

    root.classList.add("intro-lock");
    // JavaScript is alive and driving the sequence — cancel the CSS
    // failsafe so it can never fade the veil mid-performance on slow
    // devices where hydration arrived late.
    veilRef.current?.style.setProperty("animation", "none");

    let raf = 0;
    let startAt = 0;
    let broken = false;
    const timers: ReturnType<typeof setTimeout>[] = [];

    const breakOpen = () => {
      if (broken) return;
      broken = true;
      cancelAnimationFrame(raf);
      setProgress(100);
      setPhase("break");
      root.classList.remove("intro-lock");
      timers.push(setTimeout(() => setPhase("gone"), 1950));
    };

    const finish = () => {
      if (broken) return;
      cancelAnimationFrame(raf);
      setProgress(100);
      try {
        sessionStorage.setItem(FLAG, "1");
      } catch {
        /* private mode — the intro simply replays next visit */
      }
      setPhase("stamp");
      timers.push(setTimeout(() => setPhase("crack"), 420));
      timers.push(setTimeout(breakOpen, 780));
    };
    skipRef.current = () => {
      try {
        sessionStorage.setItem(FLAG, "1");
      } catch {
        /* ignore */
      }
      breakOpen();
    };

    const tick = (now: number) => {
      if (!startAt) startAt = now;
      const t = Math.min(1, (now - startAt) / DURATION);
      const eased = 1 - Math.pow(1 - t, 4);
      setProgress(eased * 100);
      if (t < 1) {
        raf = requestAnimationFrame(tick);
      } else {
        finish();
      }
    };

    let began = false;
    const begin = () => {
      if (began) return;
      began = true;
      raf = requestAnimationFrame(tick);
    };
    const fallback = setTimeout(begin, 400);
    document.fonts.ready.then(() => {
      clearTimeout(fallback);
      begin();
    });

    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(fallback);
      timers.forEach(clearTimeout);
      root.classList.remove("intro-lock");
      skipRef.current = null;
    };
  }, []);

  if (phase === "gone") return null;

  const breaking = phase === "break";
  const cracked = phase === "crack" || breaking;

  return (
    <div
      ref={veilRef}
      className="intro-veil fixed inset-0 z-[100] cursor-pointer select-none"
      role="status"
      aria-label="PureLabel is examining a packet"
      onClick={() => skipRef.current?.()}
    >
      {PIECES.map((piece, i) => (
        <div
          key={i}
          className="absolute inset-0 transition-transform"
          style={{
            transform: breaking ? piece.fall : "translate(0%, 0%) rotate(0deg)",
            transformOrigin: "50% 45%",
            transitionDuration: "950ms",
            transitionTimingFunction: "cubic-bezier(0.55, 0, 1, 1)",
            transitionDelay: breaking ? `${piece.delay + 90}ms` : "0ms",
            filter: breaking ? "drop-shadow(0 24px 24px rgb(38 52 40 / 0.4))" : "none",
          }}
        >
          <div
            className={`absolute inset-0 ${breaking ? "intro-shake" : ""}`}
            style={{
              clipPath: piece.clip,
              animationDelay: breaking ? `${piece.delay}ms` : "0ms",
            }}
          >
            <LabelSheet progress={progress} stamped={phase !== "play"} cracked={cracked} />
          </div>
        </div>
      ))}
    </div>
  );
}
