import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Check, Scissors } from "lucide-react";

/*
 * PureLabel intro — the homepage opens sealed inside a giant printed food
 * label. While the counter climbs 0 → 100, the label is examined: nutrition
 * rows are read off one by one and two additives in the ingredient list get
 * flagged. At 100 a VERIFIED stamp slams onto the packet — then the page
 * tears open along the packet's perforation line and the site is revealed.
 *
 * The tear: the full label sheet is rendered twice, each copy clipped to one
 * side of a jagged seam (CSS clip-path polygons built from the same seam
 * points, so the two halves match perfectly). On exit the halves pull apart
 * with a slight rotation and a drop shadow that follows the torn edge.
 *
 * Behaviour (same contract as before):
 * - ~1.7 s count, stamp, tear. Click / tap skips straight to the tear.
 * - Once per browser session (sessionStorage flag); `?intro=1` forces a
 *   replay for demos. Never plays with prefers-reduced-motion.
 * - An inline head script (routes/index.tsx) adds `intro-seen` to <html>
 *   before first paint for returning visitors, and a CSS failsafe hides the
 *   veil after 6 s if JavaScript never runs (cancelled once it does).
 */

const FLAG = "purelabel.intro.v1";
const DURATION = 1700;

type Phase = "play" | "stamp" | "tear" | "gone";

const useIsoLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

/* Jagged tear seam: y positions (%) at 13 evenly spaced x points. */
const SEAM_Y = [50, 47.6, 51.8, 48.4, 52.4, 49.1, 50.8, 47.9, 51.5, 48.8, 52.1, 49.4, 50];

function seamPolygons() {
  const pts = SEAM_Y.map((y, i) => `${((i * 100) / (SEAM_Y.length - 1)).toFixed(2)}% ${y}%`);
  const top = `polygon(0% 0%, 100% 0%, ${[...pts].reverse().join(", ")})`;
  // Bottom copy overlaps the seam by 0.6% so no hairline gap can appear.
  const ptsUp = SEAM_Y.map(
    (y, i) => `${((i * 100) / (SEAM_Y.length - 1)).toFixed(2)}% ${(y - 0.6).toFixed(2)}%`,
  );
  const bottom = `polygon(${ptsUp.join(", ")}, 100% 100%, 0% 100%)`;
  const line = SEAM_Y.map((y, i) => `${(i * 100) / (SEAM_Y.length - 1)},${y}`).join(" ");
  return { top, bottom, line };
}

const ROWS = [
  { label: "Energy", value: "512 kcal", note: "Checked", at: 10, flag: false },
  { label: "Sugar", value: "56.3 g", note: "High — flagged", at: 30, flag: true },
  { label: "Total fat", value: "31.0 g", note: "Checked", at: 50, flag: false },
  { label: "Salt", value: "0.4 g", note: "Checked", at: 68, flag: false },
  { label: "Additives", value: "6 found", note: "2 flagged", at: 86, flag: true },
] as const;

const BARCODE_BG =
  "repeating-linear-gradient(90deg, currentColor 0 2px, transparent 2px 4px, currentColor 4px 7px, transparent 7px 9px, currentColor 9px 10px, transparent 10px 14px, currentColor 14px 17px, transparent 17px 19px)";

function LabelSheet({ progress, stamped }: { progress: number; stamped: boolean }) {
  const seam = seamPolygons();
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
        <div className="pb-2 sm:pb-4">
          <p className="font-mono text-xs tracking-[0.18em] text-foreground uppercase">
            {complete ? "Examination complete" : "Examining packet…"}
          </p>
          <p className="mt-2 font-mono text-[11px] tracking-[0.14em] text-muted-foreground uppercase">
            {complete ? "Tearing open" : "Click anywhere to skip"}
          </p>
        </div>
        <p
          className={`font-display text-[5.5rem] leading-[0.78] font-semibold [font-variant-numeric:tabular-nums] transition-colors duration-500 sm:text-[10rem] ${
            complete ? "text-primary" : "text-foreground"
          }`}
          aria-hidden="true"
        >
          {Math.round(progress)}
          <span className="align-top text-[0.32em] text-primary">%</span>
        </p>
      </div>

      {/* Perforation along the tear seam */}
      <svg
        className="pointer-events-none absolute inset-0 h-full w-full text-muted-foreground/50"
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <polyline points={seam.line} fill="none" stroke="currentColor" strokeWidth="1" strokeDasharray="1.6 1.2" vectorEffect="non-scaling-stroke" />
      </svg>
      <p className="absolute top-[46%] right-5 flex -translate-y-full items-center gap-1.5 font-mono text-[10px] tracking-[0.22em] text-muted-foreground uppercase sm:right-10">
        <Scissors className="size-3" /> Tear here
      </p>

      {/* Verification stamp — printed on the packet, so it tears with it */}
      {stamped && (
        <div className="intro-stamp absolute top-[38%] left-1/2 -translate-x-1/2 sm:left-auto sm:right-[16%] sm:translate-x-0">
          <div className="rounded-md border-[3px] border-primary px-5 py-3 text-center text-primary">
            <p className="font-display text-2xl font-bold tracking-[0.08em] uppercase sm:text-3xl">Verified</p>
            <p className="mt-0.5 font-mono text-[9px] tracking-[0.24em] uppercase">PureLabel safety check · Passed</p>
          </div>
        </div>
      )}
    </div>
  );
}

export function IntroLoader() {
  const [phase, setPhase] = useState<Phase>("play");
  const [progress, setProgress] = useState(0);
  const skipRef = useRef<(() => void) | null>(null);
  const veilRef = useRef<HTMLDivElement>(null);
  const seam = useMemo(seamPolygons, []);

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
    let torn = false;
    const timers: ReturnType<typeof setTimeout>[] = [];

    const tear = () => {
      if (torn) return;
      torn = true;
      cancelAnimationFrame(raf);
      setProgress(100);
      setPhase("tear");
      root.classList.remove("intro-lock");
      timers.push(setTimeout(() => setPhase("gone"), 1350));
    };

    const finish = () => {
      if (torn) return;
      cancelAnimationFrame(raf);
      setProgress(100);
      try {
        sessionStorage.setItem(FLAG, "1");
      } catch {
        /* private mode — the intro simply replays next visit */
      }
      setPhase("stamp");
      timers.push(setTimeout(tear, 640));
    };
    skipRef.current = () => {
      try {
        sessionStorage.setItem(FLAG, "1");
      } catch {
        /* ignore */
      }
      tear();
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

  const tearing = phase === "tear";
  const straining = phase === "stamp";

  /*
   * Three beats of motion:
   * - stamp: the packet is pulled taut — both halves creep apart around
   *   their right-hand corners and the seam starts to gape, with shadow.
   * - tear: the rip bursts from the left corner — a fast snap easing with
   *   a long drift, halves rotating away as they fly off.
   */
  const half = (clip: string, isTop: boolean) => {
    let transform = "translate(0%, 0%) rotate(0deg)";
    let duration = "500ms";
    let timing = "cubic-bezier(0.22, 1, 0.36, 1)";
    let delay = "0ms";
    if (straining) {
      transform = isTop
        ? "translate(-0.4%, -1.6%) rotate(0.5deg)"
        : "translate(0.4%, 1.6%) rotate(-0.5deg)";
      duration = "620ms";
    }
    if (tearing) {
      transform = isTop
        ? "translate(-3%, -92%) rotate(3.4deg)"
        : "translate(3%, 92%) rotate(-3deg)";
      duration = "1050ms";
      timing = "cubic-bezier(0.16, 1, 0.3, 1)";
      delay = isTop ? "0ms" : "55ms";
    }
    return (
      <div
        className="absolute inset-0 transition-transform"
        style={{
          transform,
          transformOrigin: isTop ? "100% 0%" : "100% 100%",
          transitionDuration: duration,
          transitionTimingFunction: timing,
          transitionDelay: delay,
          filter: tearing
            ? "drop-shadow(0 26px 30px rgb(38 52 40 / 0.45))"
            : straining
              ? "drop-shadow(0 10px 16px rgb(38 52 40 / 0.28))"
              : "none",
        }}
      >
        <div
          className={`absolute inset-0 ${straining ? "intro-strain" : ""}`}
          style={{ clipPath: clip }}
        >
          <LabelSheet progress={progress} stamped={phase !== "play"} />
        </div>
      </div>
    );
  };

  return (
    <div
      ref={veilRef}
      className="intro-veil fixed inset-0 z-[100] cursor-pointer select-none"
      role="status"
      aria-label="PureLabel is examining a packet"
      onClick={() => skipRef.current?.()}
    >
      {half(seam.top, true)}
      {half(seam.bottom, false)}
      {/* The rip line flashes green for a split second as the paper gives way */}
      {tearing && (
        <svg
          className="intro-ripflash pointer-events-none absolute inset-0 h-full w-full text-primary"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <polyline
            points={seam.line}
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
      )}
    </div>
  );
}
