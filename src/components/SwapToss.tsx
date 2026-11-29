import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Package, Repeat, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import type { Suggestion } from "@/lib/alternatives";

/**
 * The healthier-swap moment: press the button and the current packet
 * crumples up like paper (an SVG turbulence-displacement filter does
 * the crushing), gets tossed off the stage, and the healthier
 * alternative bounces in to take its place — with its score gain.
 * Fully reversible with the undo button.
 */

type Phase = "idle" | "crumpling" | "tossing" | "swapped";

function PacketImage({ src, name, className }: { src: string | null; name: string; className?: string }) {
  if (!src) {
    return (
      <div
        className={`grid h-28 w-24 place-items-center rounded-lg border border-dashed border-border bg-card text-muted-foreground ${className ?? ""}`}
        aria-label={name}
        role="img"
      >
        <Package className="size-8" />
      </div>
    );
  }
  return (
    <img
      src={src}
      alt={name}
      loading="lazy"
      className={`h-32 w-28 object-contain drop-shadow-[0_10px_10px_rgba(60,50,20,0.25)] ${className ?? ""}`}
    />
  );
}

export function SwapToss({
  current,
  alt,
}: {
  current: { name: string; imageUrl: string | null; score: number };
  alt: Suggestion;
}) {
  const [phase, setPhase] = useState<Phase>("idle");
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  function runSwap() {
    setPhase("crumpling");
    timers.current.push(setTimeout(() => setPhase("tossing"), 620));
    timers.current.push(setTimeout(() => setPhase("swapped"), 1300));
  }

  function reset() {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    setPhase("idle");
  }

  const busy = phase === "crumpling" || phase === "tossing";
  const crumpleFilter =
    phase === "crumpling" || phase === "tossing"
      ? ({ filter: "url(#purelabel-crumple)" } as React.CSSProperties)
      : undefined;

  return (
    <div className="overflow-hidden rounded-lg border border-dashed border-border bg-secondary/30">
      {/* the crumple filter: turbulence + displacement crushes the image */}
      <svg className="absolute size-0" aria-hidden="true">
        <filter id="purelabel-crumple">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" result="noise" />
          <feDisplacementMap in="SourceGraphic" in2="noise" scale="16" />
        </filter>
      </svg>

      <div className="relative flex h-52 flex-col items-center justify-center px-4 pt-4">
        {phase !== "swapped" ? (
          <>
            <div
              className={
                phase === "crumpling" ? "packet-crumple" : phase === "tossing" ? "packet-toss" : undefined
              }
              style={crumpleFilter}
            >
              <PacketImage src={current.imageUrl} name={current.name} />
            </div>
            <p className="mt-2 flex max-w-full items-center gap-2 text-sm font-medium">
              <span className="truncate">{current.name}</span>
              <Badge variant="secondary" className="shrink-0 tabular-nums">
                {current.score}/100
              </Badge>
            </p>
          </>
        ) : (
          <>
            <div className="swap-bounce-in">
              <PacketImage src={alt.product.imageUrl} name={alt.product.name} />
            </div>
            <p className="mt-2 flex max-w-full items-center gap-2 text-sm font-medium">
              <span className="truncate">{alt.product.name}</span>
              <Badge variant="secondary" className="shrink-0 tabular-nums">
                {alt.report.score}/100
              </Badge>
              <span className="shrink-0 font-semibold text-safe">+{alt.gain} points</span>
            </p>
          </>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-center gap-2 px-4 pb-4">
        {phase === "idle" && (
          <Button size="sm" onClick={runSwap} className="hover-press">
            <Repeat className="size-4" /> Crumple it &amp; swap
          </Button>
        )}
        {busy && (
          <Button size="sm" disabled>
            Swapping…
          </Button>
        )}
        {phase === "swapped" && (
          <>
            <Button size="sm" variant="outline" onClick={reset} className="hover-press">
              <Undo2 className="size-4" /> Bring the old one back
            </Button>
            <Link
              to="/product/$code"
              params={{ code: alt.product.barcode }}
              className="text-xs font-medium text-muted-foreground underline underline-offset-2 hover:text-primary"
            >
              See its full report →
            </Link>
          </>
        )}
        {phase === "idle" && (
          <span className="text-xs text-muted-foreground">
            Swap it for {alt.product.name} — +{alt.gain} safety points
          </span>
        )}
      </div>
    </div>
  );
}
