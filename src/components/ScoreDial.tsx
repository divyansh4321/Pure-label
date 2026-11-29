import { useEffect, useRef, useState } from "react";

type Props = {
  score: number;
  band: "clean" | "moderate" | "poor";
  size?: number;
};

const BAND_LABEL = {
  clean: "Clean label",
  moderate: "Caution",
  poor: "High concern",
} as const;

/** Eases a number from 0 to `target` over ~900ms using rAF. */
function useCountUp(target: number, duration = 900) {
  const [value, setValue] = useState(0);
  const raf = useRef<number | null>(null);

  useEffect(() => {
    const start = performance.now();
    const from = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setValue(Math.round(from + (target - from) * eased));
      if (t < 1) raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => {
      if (raf.current) cancelAnimationFrame(raf.current);
    };
  }, [target, duration]);

  return value;
}

export function ScoreDial({ score, band, size = 160 }: Props) {
  const stroke = 10;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const animated = useCountUp(score);
  const dash = (animated / 100) * c;
  const color = band === "clean" ? "var(--color-safe)" : band === "moderate" ? "var(--color-warn)" : "var(--color-destructive)";

  return (
    <div className="flex flex-col items-center gap-2">
      <div className="relative" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke="var(--color-border)"
            strokeWidth={stroke}
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke={color}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={`${dash} ${c - dash}`}
            className="transition-all duration-700"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="font-display text-4xl font-semibold tabular-nums">{animated}</span>
          <span className="text-eyebrow text-muted-foreground">/ 100</span>
        </div>
      </div>
      <span className="animate-fade-up text-eyebrow" style={{ color, animationDelay: "500ms" }}>
        {BAND_LABEL[band]}
      </span>
    </div>
  );
}
