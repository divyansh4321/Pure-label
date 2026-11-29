import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Check } from "lucide-react";

/*
 * PureLabel intro — a "lab examination" loading sequence shown once per
 * browser session when the homepage is first opened.
 *
 * Design language: the site's own "food science lab on warm paper" system —
 * warm paper panels, mono lab labels, a specimen ledger that ticks off the
 * four checks PureLabel actually performs, a ruler-tick progress strip and a
 * large counter. It exits as a split curtain along the centre seam, and the
 * hero entrance animations (held by `html.intro-lock`) resume as it opens.
 *
 * Behaviour:
 * - ~1.6 s eased count to 100, brief hold, then the curtain reveal.
 * - Click / tap anywhere skips straight to the reveal.
 * - Plays once per session (sessionStorage flag); `?intro=1` forces a replay
 *   (handy for demos). Never plays with prefers-reduced-motion.
 * - An inline head script (see routes/index.tsx) adds `intro-seen` to <html>
 *   before first paint for returning visitors, and a CSS failsafe hides the
 *   veil after 4.5 s even if JavaScript never runs.
 */

const FLAG = "purelabel.intro.v1";
const DURATION = 1600;

const STAGES = [
  { phrase: "Reading the label.", row: "Ingredient list — decoded" },
  { phrase: "Checking every ingredient.", row: "Additives — screened" },
  { phrase: "Verifying the licence.", row: "FSSAI licence — verified" },
  { phrase: "Cross-checking recalls.", row: "Recall database — checked" },
] as const;

type Phase = "play" | "leaving" | "gone";

const useIsoLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

const TICK_SHORT =
  "repeating-linear-gradient(90deg, currentColor 0 2px, transparent 2px 12px)";
const TICK_TALL =
  "repeating-linear-gradient(90deg, currentColor 0 2px, transparent 2px 60px)";

function TickStrip({ progress }: { progress: number }) {
  const clip = `inset(0 ${100 - progress}% 0 0)`;
  return (
    <div className="relative h-4 text-border" aria-hidden="true">
      {/* base ticks (unfilled) */}
      <div className="absolute inset-x-0 bottom-0 h-2.5" style={{ backgroundImage: TICK_SHORT }} />
      <div className="absolute inset-x-0 bottom-0 h-4" style={{ backgroundImage: TICK_TALL }} />
      {/* filled ticks, clipped to progress so the ruler spacing never distorts */}
      <div className="absolute inset-0 text-primary" style={{ clipPath: clip }}>
        <div className="absolute inset-x-0 bottom-0 h-2.5" style={{ backgroundImage: TICK_SHORT }} />
        <div className="absolute inset-x-0 bottom-0 h-4" style={{ backgroundImage: TICK_TALL }} />
      </div>
    </div>
  );
}

export function IntroLoader() {
  const [phase, setPhase] = useState<Phase>("play");
  const [progress, setProgress] = useState(0);
  const finishRef = useRef<(() => void) | null>(null);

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

    let raf = 0;
    let startAt = 0;
    let finished = false;
    const timers: ReturnType<typeof setTimeout>[] = [];

    const finish = () => {
      if (finished) return;
      finished = true;
      cancelAnimationFrame(raf);
      setProgress(100);
      try {
        sessionStorage.setItem(FLAG, "1");
      } catch {
        /* private mode — the intro simply replays next visit */
      }
      timers.push(
        setTimeout(() => {
          setPhase("leaving");
          root.classList.remove("intro-lock");
          timers.push(setTimeout(() => setPhase("gone"), 1050));
        }, 200),
      );
    };
    finishRef.current = finish;

    const tick = (now: number) => {
      if (!startAt) startAt = now;
      const t = Math.min(1, (now - startAt) / DURATION);
      // easeOutQuart — brisk start, soft landing on 100.
      const eased = 1 - Math.pow(1 - t, 4);
      setProgress(eased * 100);
      if (t < 1) {
        raf = requestAnimationFrame(tick);
      } else {
        finish();
      }
    };

    // Start once webfonts are in (so the counter never swaps font mid-count),
    // but never wait longer than 400 ms for them.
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
      finishRef.current = null;
    };
  }, []);

  if (phase === "gone") return null;

  const leaving = phase === "leaving";
  const stage = Math.min(STAGES.length - 1, Math.floor(progress / 25));
  // stage is clamped to the STAGES range above.
  const current = STAGES[stage] as (typeof STAGES)[number];
  const complete = progress >= 100;
  const panelEase = "cubic-bezier(0.83, 0, 0.17, 1)";

  return (
    <div
      className="intro-veil fixed inset-0 z-[100] cursor-pointer select-none"
      role="status"
      aria-label="PureLabel is preparing your food safety lab"
      onClick={() => finishRef.current?.()}
    >
      {/* Split curtain panels */}
      <div
        className="bg-grid-paper absolute inset-x-0 top-0 h-1/2 bg-background transition-transform duration-[800ms]"
        style={{
          transform: leaving ? "translateY(-101%)" : "translateY(0)",
          transitionTimingFunction: panelEase,
          transitionDelay: leaving ? "150ms" : "0ms",
        }}
      />
      <div
        className="bg-grid-paper absolute inset-x-0 bottom-0 h-1/2 bg-background transition-transform duration-[800ms]"
        style={{
          transform: leaving ? "translateY(101%)" : "translateY(0)",
          transitionTimingFunction: panelEase,
          transitionDelay: leaving ? "150ms" : "0ms",
        }}
      />

      {/* Centre seam — fills with progress, the curtain splits along it */}
      <div
        className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-border transition-opacity duration-200"
        style={{ opacity: leaving ? 0 : 1 }}
        aria-hidden="true"
      >
        <div
          className="h-full origin-left bg-primary"
          style={{ transform: `scaleX(${progress / 100})` }}
        />
      </div>

      {/* Content */}
      <div
        className="absolute inset-0 flex flex-col justify-between px-5 py-6 transition-all duration-300 sm:px-10 sm:py-9"
        style={{
          opacity: leaving ? 0 : 1,
          transform: leaving ? "translateY(-10px)" : "translateY(0)",
        }}
      >
        {/* Lab sheet header */}
        <div className="flex items-start justify-between gap-4">
          <p className="text-eyebrow text-muted-foreground">
            PureLabel <span className="text-primary">— Food Safety Lab</span>
          </p>
          <p className="text-eyebrow hidden text-right text-muted-foreground sm:block">
            Specimen Nº 001 · Packaged Goods
          </p>
        </div>

        {/* Current examination step + specimen ledger */}
        <div className="max-w-2xl">
          <p className="font-mono text-xs tracking-[0.18em] text-primary uppercase">
            Step 0{stage + 1} / 04
          </p>
          <p
            key={stage}
            className="intro-phrase mt-3 font-display text-4xl font-semibold tracking-tight text-foreground sm:text-6xl"
          >
            {current.phrase}
          </p>

          <ul className="mt-9 max-w-md space-y-2.5" aria-hidden="true">
            {STAGES.map((s, i) => {
              const done = progress >= (i + 1) * 25;
              const active = !done && stage === i;
              return (
                <li
                  key={s.row}
                  className="flex items-baseline gap-3 font-mono text-[11px] tracking-wider uppercase"
                >
                  <span className={done || active ? "text-primary" : "text-muted-foreground/60"}>
                    0{i + 1}
                  </span>
                  <span
                    className={
                      done
                        ? "text-foreground"
                        : active
                          ? "text-foreground"
                          : "text-muted-foreground/60"
                    }
                  >
                    {s.row}
                  </span>
                  <span className="mx-1 flex-1 -translate-y-1 border-b border-dotted border-muted-foreground/40" />
                  <span
                    className={`flex w-[4.5rem] items-center justify-end gap-1 ${
                      done ? "text-primary" : active ? "text-warn" : "text-muted-foreground/50"
                    }`}
                  >
                    {done ? (
                      <>
                        Clear <Check className="size-3" strokeWidth={3} />
                      </>
                    ) : active ? (
                      "Running"
                    ) : (
                      "Queued"
                    )}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>

        {/* Progress: ruler ticks, status, counter */}
        <div>
          <TickStrip progress={progress} />
          <div className="mt-4 flex items-end justify-between gap-6">
            <div className="pb-2 sm:pb-4">
              <p className="font-mono text-xs tracking-[0.18em] text-foreground uppercase">
                {complete ? "Examination complete" : "Examination in progress"}
              </p>
              <p className="mt-2 font-mono text-[11px] tracking-[0.14em] text-muted-foreground uppercase">
                {complete ? "Welcome to PureLabel" : "Click anywhere to skip"}
              </p>
            </div>
            <p
              className={`font-display leading-[0.78] font-semibold [font-variant-numeric:tabular-nums] transition-colors duration-500 ${
                complete ? "text-primary" : "text-foreground"
              } text-[5.5rem] sm:text-[10rem]`}
              aria-hidden="true"
            >
              {Math.round(progress)}
              <span className="align-top text-[0.32em] text-primary">%</span>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
