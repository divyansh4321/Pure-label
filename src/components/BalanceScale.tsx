import { Package } from "lucide-react";

/**
 * The Compare verdict, performed on an old brass balance scale.
 * Both packets drop onto the pans, the beam wobbles… wobbles… then
 * settles tipped toward the winner (the winner's side goes down,
 * heavy with evidence) and a WINNER stamp slams onto that pan.
 * A tie stays level and gets a small EVEN stamp instead.
 *
 * The choreography is CSS: `.scale-beam` / `.scale-pan` keyframes
 * oscillate, then land on `--final-tilt`; the pans counter-swing so
 * they hang level like real pans. Keyed by the parent on the two
 * barcodes, so picking a new pair replays the weighing.
 */

export type ScaleProduct = {
  name: string;
  imageUrl: string | null;
  score: number;
};

const BRASS_BAR = "linear-gradient(180deg, #ecd27c 0%, #c39a35 52%, #8a6d2f 100%)";
const BRASS_PILLAR = "linear-gradient(90deg, #8a6d2f 0%, #d9b45c 38%, #f0d488 50%, #c39a35 68%, #7c6229 100%)";
const BRASS_DISH =
  "radial-gradient(ellipse at 50% 30%, #f0d488 0%, #cfa844 55%, #8a6d2f 100%)";

function Pan({
  product,
  dropDelay,
  tilt,
}: {
  product: ScaleProduct;
  dropDelay: string;
  tilt: number;
}) {
  return (
    <div
      className="scale-pan w-[160px]"
      style={{
        transform: `rotate(${-tilt}deg)`,
        transformOrigin: "50% 0",
      }}
    >
      {/* chains from the beam end down to the dish */}
      <div className="relative h-[80px]" aria-hidden="true">
        <span
          className="absolute top-0 left-1/2 h-[92px] w-[2px] origin-top bg-zinc-500/60"
          style={{ transform: "rotate(30deg)" }}
        />
        <span
          className="absolute top-0 left-1/2 h-[92px] w-[2px] origin-top bg-zinc-500/60"
          style={{ transform: "rotate(-30deg)" }}
        />
      </div>
      {/* the packet, dropped onto the pan */}
      <div className="relative z-10 flex h-[106px] items-end justify-center">
        <div className="packet-drop" style={{ animationDelay: dropDelay }}>
          {product.imageUrl ? (
            <img
              src={product.imageUrl}
              alt={product.name}
              className="h-[102px] w-[118px] object-contain drop-shadow-[0_12px_10px_rgba(60,45,10,0.30)]"
              loading="lazy"
            />
          ) : (
            <div className="grid h-[92px] w-[104px] place-items-center rounded-lg border border-dashed border-border bg-card text-muted-foreground">
              <Package className="size-7" />
            </div>
          )}
        </div>
      </div>
      {/* the dish */}
      <div
        className="relative mx-auto -mt-[5px] h-[18px] w-[150px] rounded-[50%] shadow-[0_6px_10px_rgba(60,45,10,0.35)]"
        style={{ background: BRASS_DISH }}
        aria-hidden="true"
      >
        <span className="absolute inset-x-4 top-[3px] h-[5px] rounded-[50%] bg-white/25" />
      </div>
      <p className="mx-auto mt-2.5 w-[176px] text-center text-xs leading-tight font-medium">
        <span className="line-clamp-2">{product.name}</span>
        <span className="mt-0.5 block font-mono text-[11px] text-muted-foreground tabular-nums">
          {product.score}/100
        </span>
      </p>
    </div>
  );
}

export function BalanceScale({
  a,
  b,
  winner,
}: {
  a: ScaleProduct;
  b: ScaleProduct;
  winner: "a" | "b" | "tie";
}) {
  const tilt = winner === "a" ? -6 : winner === "b" ? 6 : 0;
  const winnerProduct = winner === "a" ? a : winner === "b" ? b : null;

  return (
    <div
      className="relative mx-auto h-[348px] w-full max-w-[620px] select-none"
      style={{ "--final-tilt": `${tilt}deg` } as React.CSSProperties}
      role="img"
      aria-label={
        winner === "tie"
          ? `A balance scale weighing ${a.name} against ${b.name}: dead even`
          : `A balance scale weighing ${a.name} against ${b.name}: ${winnerProduct?.name} wins`
      }
    >
      {/* floor shadow */}
      <span
        className="absolute bottom-2 left-1/2 h-5 w-[64%] -translate-x-1/2 rounded-[50%] bg-black/15 blur-[7px]"
        aria-hidden="true"
      />
      {/* pedestal base */}
      <div
        className="absolute bottom-4 left-1/2 h-[20px] w-48 -translate-x-1/2 shadow-[0_4px_8px_rgba(60,45,10,0.35)]"
        style={{
          background: "linear-gradient(180deg, #d9b45c, #8a6d2f)",
          clipPath: "polygon(6% 100%, 12% 0, 88% 0, 94% 100%)",
        }}
        aria-hidden="true"
      />
      <div
        className="absolute bottom-[34px] left-1/2 h-[10px] w-20 -translate-x-1/2 rounded-t-md"
        style={{ background: "linear-gradient(180deg, #c39a35, #8a6d2f)" }}
        aria-hidden="true"
      />
      {/* pillar */}
      <div
        className="absolute bottom-[40px] left-1/2 h-[198px] w-[14px] -translate-x-1/2 rounded-t-full shadow-[inset_0_0_4px_rgba(60,45,10,0.45)]"
        style={{ background: BRASS_PILLAR }}
        aria-hidden="true"
      />

      {/* the beam assembly (rotates) */}
      <div className="absolute top-[54px] left-1/2 w-[min(560px,92%)] -translate-x-1/2">
        <div
          className="scale-beam relative h-[10px]"
          style={{ transform: `rotate(${tilt}deg)`, transformOrigin: "50% 50%" }}
        >
          <span
            className="absolute inset-0 rounded-full shadow-[0_3px_6px_rgba(60,45,10,0.4)]"
            style={{ background: BRASS_BAR }}
            aria-hidden="true"
          />
          <span
            className="absolute top-1/2 -left-1 size-4 -translate-y-1/2 rounded-full shadow"
            style={{ background: "radial-gradient(circle at 35% 30%, #f4e2a0, #a07d2c)" }}
            aria-hidden="true"
          />
          <span
            className="absolute top-1/2 -right-1 size-4 -translate-y-1/2 rounded-full shadow"
            style={{ background: "radial-gradient(circle at 35% 30%, #f4e2a0, #a07d2c)" }}
            aria-hidden="true"
          />
          {/* pivot knob */}
          <span
            className="absolute top-1/2 left-1/2 z-10 size-7 -translate-x-1/2 -translate-y-1/2 rounded-full shadow-[0_2px_6px_rgba(60,45,10,0.5)]"
            style={{ background: "radial-gradient(circle at 35% 30%, #f7e7ac, #b08a2e 70%, #8a6d2f)" }}
            aria-hidden="true"
          >
            <span className="absolute top-1/2 left-1/2 size-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#6d551f]" />
          </span>

          {/* left pan */}
          <div className="absolute top-[6px] left-0 -ml-[80px] w-[160px]">
            <Pan product={a} dropDelay="0.15s" tilt={tilt} />
          </div>
          {/* right pan */}
          <div className="absolute top-[6px] right-0 -mr-[80px] w-[160px]">
            <Pan product={b} dropDelay="0.45s" tilt={tilt} />
          </div>
        </div>
      </div>

      {/* the verdict stamp */}
      {winnerProduct ? (
        <div
          className={`score-stamp pointer-events-none absolute top-[128px] z-20 flex size-[96px] rotate-[-10deg] flex-col items-center justify-center rounded-full border-[3px] border-safe bg-card/90 text-center text-safe shadow-lg ${
            winner === "a" ? "left-[3%]" : "right-[3%]"
          }`}
          style={{ animationDelay: "3s" }}
          aria-hidden="true"
        >
          <span className="pointer-events-none absolute inset-1 rounded-full border border-current opacity-60" />
          <span className="font-mono text-[7px] font-semibold tracking-[0.22em]">PURELABEL</span>
          <span className="font-display text-[18px] leading-tight font-bold tracking-wide">WINNER</span>
          <span className="font-mono text-[10px] font-semibold">{winnerProduct.score}/100</span>
        </div>
      ) : (
        <div className="absolute top-[128px] left-1/2 z-20 -translate-x-1/2" aria-hidden="true">
          <div
            className="score-stamp pointer-events-none relative flex size-[96px] rotate-[-10deg] flex-col items-center justify-center rounded-full border-[3px] border-zinc-400 bg-card/90 text-center text-zinc-500 shadow-lg"
            style={{ animationDelay: "3s" }}
          >
            <span className="pointer-events-none absolute inset-1 rounded-full border border-current opacity-60" />
            <span className="font-mono text-[7px] font-semibold tracking-[0.22em]">PURELABEL</span>
            <span className="font-display text-[18px] leading-tight font-bold tracking-wide">EVEN</span>
            <span className="font-mono text-[10px] font-semibold">TIED</span>
          </div>
        </div>
      )}
    </div>
  );
}
