import { Package } from "lucide-react";

/**
 * The Compare verdict, performed on an old brass balance scale,
 * standing on the lab table in a pool of light. Both packets —
 * rendered as little 3-D packets with a front, a side and a top
 * face and crimped seals — drop onto the pans, the beam wobbles…
 * wobbles… then settles tipped toward the winner, and a WINNER
 * stamp slams onto that pan. A tie stays level (EVEN stamp).
 *
 * Choreography is CSS: `.scale-beam` / `.scale-pan` keyframes
 * oscillate, then land on `--final-tilt`; the pans counter-swing
 * so they hang level like real pans. Keyed by the parent on the
 * two barcodes, so picking a new pair replays the weighing.
 */

export type ScaleProduct = {
  name: string;
  imageUrl: string | null;
  score: number;
};

const BRASS_BAR = "linear-gradient(180deg, #f0d488 0%, #cfa844 45%, #96742c 100%)";
const BRASS_PILLAR =
  "linear-gradient(90deg, #7c6229 0%, #c39a35 30%, #f4e2a0 50%, #c39a35 72%, #6d551f 100%)";
const BRASS_DISH = "radial-gradient(ellipse at 50% 28%, #f7e7ac 0%, #d9b45c 48%, #96742c 100%)";
const CRIMP =
  "repeating-linear-gradient(90deg, rgba(90,75,40,0.16) 0 3px, rgba(255,255,255,0.10) 3px 6px)";

/** A product photo turned into a little physical packet: front face
 *  with crimped seals, a shaded side face and a top face, turned
 *  slightly in 3-D so it stands on the pan like a real object. */
function Packet3D({ product }: { product: ScaleProduct }) {
  return (
    <div className="[perspective:700px]">
      <div
        className="relative h-[106px] w-[92px]"
        style={{ transform: "rotateY(-26deg) rotateX(7deg)", transformStyle: "preserve-3d" }}
      >
        {/* side face (right) — deep enough, and the packet turned far
            enough, for the thickness to actually read on screen */}
        <div
          className="absolute top-0 h-full w-[22px]"
          style={{
            left: "100%",
            transformOrigin: "0 50%",
            transform: "translateZ(11px) rotateY(90deg)",
            background: "linear-gradient(180deg, #d5c9a6 0%, #bfb088 55%, #a08c60 100%)",
          }}
          aria-hidden="true"
        >
          <span className="absolute inset-0" style={{ background: CRIMP }} />
        </div>
        {/* top face */}
        <div
          className="absolute left-0 h-[22px] w-full"
          style={{
            bottom: "100%",
            transformOrigin: "50% 100%",
            transform: "translateZ(11px) rotateX(-90deg)",
            background: "linear-gradient(90deg, #f2ebd4, #d8cba4)",
          }}
          aria-hidden="true"
        />
        {/* front face */}
        <div
          className="absolute inset-0 overflow-hidden rounded-[5px] border border-black/10"
          style={{
            transform: "translateZ(11px)",
            background: "linear-gradient(165deg, #fffef9 0%, #f4efdd 70%, #e9e1c8 100%)",
            boxShadow: "inset 0 0 18px rgba(120,100,50,0.12)",
          }}
        >
          <span className="absolute inset-x-0 top-0 h-[9px] border-b border-black/10" style={{ background: CRIMP }} />
          {product.imageUrl ? (
            <img
              src={product.imageUrl}
              alt={product.name}
              className="absolute inset-0 h-full w-full object-contain px-1.5 pt-[13px] pb-[13px]"
              loading="lazy"
            />
          ) : (
            <span className="absolute inset-0 grid place-items-center text-muted-foreground">
              <Package className="size-8" />
            </span>
          )}
          <span className="absolute inset-x-0 bottom-0 h-[9px] border-t border-black/10" style={{ background: CRIMP }} />
          {/* gloss sweep down the front */}
          <span className="pointer-events-none absolute inset-0 bg-gradient-to-br from-white/35 via-transparent to-transparent" />
        </div>
      </div>
    </div>
  );
}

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
        <span className="absolute -top-1 left-1/2 size-2.5 -translate-x-1/2 rounded-full border-2 border-zinc-500/80" />
        <span
          className="absolute top-0 left-1/2 h-[92px] w-[2px] origin-top bg-gradient-to-b from-zinc-500/70 to-zinc-600/50"
          style={{ transform: "rotate(30deg)" }}
        />
        <span
          className="absolute top-0 left-1/2 h-[92px] w-[2px] origin-top bg-gradient-to-b from-zinc-500/70 to-zinc-600/50"
          style={{ transform: "rotate(-30deg)" }}
        />
      </div>
      {/* the packet standing on the pan, with its contact shadow */}
      <div className="relative z-10 flex h-[108px] items-end justify-center">
        <span
          className="absolute bottom-[1px] left-1/2 h-[10px] w-[92px] -translate-x-1/2 rounded-[50%] bg-black/30 blur-[5px]"
          aria-hidden="true"
        />
        <div className="packet-drop relative" style={{ animationDelay: dropDelay }}>
          <Packet3D product={product} />
        </div>
      </div>
      {/* the dish, with an underside so it has thickness */}
      <div className="relative mx-auto -mt-[5px] w-[150px]" aria-hidden="true">
        <span className="absolute inset-x-3 top-[8px] h-[14px] rounded-[50%] bg-[#5f4a1d] shadow-[0_7px_9px_rgba(60,45,10,0.4)]" />
        <div
          className="relative h-[18px] w-[150px] rounded-[50%]"
          style={{ background: BRASS_DISH, boxShadow: "inset 0 -3px 5px rgba(90,70,20,0.45)" }}
        >
          <span className="absolute inset-x-5 top-[2.5px] h-[5px] rounded-[50%] bg-white/30" />
        </div>
      </div>
      <p className="mx-auto mt-2.5 w-[164px] text-center text-xs leading-tight font-medium [text-shadow:0_1px_0_rgba(255,255,255,0.5)]">
        <span className="line-clamp-2">{product.name}</span>
        <span className="mt-0.5 block font-mono text-[11px] text-zinc-600 tabular-nums">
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
      className="relative mx-auto h-[392px] w-full max-w-[640px] overflow-hidden rounded-xl select-none"
      style={{ "--final-tilt": `${tilt}deg` } as React.CSSProperties}
      role="img"
      aria-label={
        winner === "tie"
          ? `A balance scale weighing ${a.name} against ${b.name}: dead even`
          : `A balance scale weighing ${a.name} against ${b.name}: ${winnerProduct?.name} wins`
      }
    >
      {/* ---- the room: warm wall, a pool of light, the lab table ---- */}
      <div
        className="absolute inset-0"
        style={{
          background:
            "linear-gradient(180deg, #f8f4e7 0%, #f2ebd7 52%, #e7dcbc 68%, #d9c99e 100%)",
        }}
        aria-hidden="true"
      />
      <div
        className="absolute top-[4%] left-1/2 h-[58%] w-[86%] -translate-x-1/2 rounded-[50%]"
        style={{ background: "radial-gradient(closest-side, rgba(255,255,255,0.6), transparent)" }}
        aria-hidden="true"
      />
      {/* table top surface, in perspective */}
      <div
        className="absolute right-0 left-0"
        style={{
          top: "67%",
          height: "13%",
          background: "linear-gradient(180deg, #f0e6c9 0%, #e0d0a4 100%)",
          clipPath: "polygon(5% 0, 95% 0, 100% 100%, 0 100%)",
          boxShadow: "0 -6px 14px rgba(120,100,50,0.10)",
        }}
        aria-hidden="true"
      />
      <div
        className="absolute inset-x-0 bottom-0 h-[20%] bg-gradient-to-b from-black/[0.07] to-transparent"
        aria-hidden="true"
      />

      <p className="text-eyebrow absolute top-3 right-0 left-0 z-20 text-center text-zinc-500">
        The balance decides
      </p>

      {/* the pans' shadows on the table (the lower pan casts the bigger one) */}
      <span
        className="absolute bottom-[26px] h-[16px] w-[176px] rounded-[50%] bg-black blur-[9px]"
        style={{
          left: "calc(50% - 235px)",
          transform: "translateX(-50%)",
          opacity: winner === "b" ? 0.16 : winner === "a" ? 0.3 : 0.22,
        }}
        aria-hidden="true"
      />
      <span
        className="absolute bottom-[26px] h-[16px] w-[176px] rounded-[50%] bg-black blur-[9px]"
        style={{
          left: "calc(50% + 235px)",
          transform: "translateX(-50%)",
          opacity: winner === "a" ? 0.16 : winner === "b" ? 0.3 : 0.22,
        }}
        aria-hidden="true"
      />

      {/* pedestal shadow + base + pillar */}
      <span
        className="absolute bottom-[46px] left-1/2 h-[14px] w-[190px] -translate-x-1/2 rounded-[50%] bg-black/25 blur-[7px]"
        aria-hidden="true"
      />
      <div
        className="absolute bottom-[54px] left-1/2 h-[22px] w-48 -translate-x-1/2"
        style={{
          background: "linear-gradient(180deg, #e6c96e 0%, #b08a2e 45%, #7c6229 100%)",
          clipPath: "polygon(6% 100%, 13% 0, 87% 0, 94% 100%)",
          boxShadow: "0 4px 8px rgba(60,45,10,0.35)",
        }}
        aria-hidden="true"
      />
      <div
        className="absolute bottom-[74px] left-1/2 h-[12px] w-20 -translate-x-1/2 rounded-t-md"
        style={{ background: "linear-gradient(180deg, #d9b45c, #8a6d2f)" }}
        aria-hidden="true"
      />
      <div
        className="absolute top-[64px] bottom-[82px] left-1/2 w-[14px] -translate-x-1/2 rounded-t-full"
        style={{ background: BRASS_PILLAR, boxShadow: "inset 0 0 4px rgba(60,45,10,0.4)" }}
        aria-hidden="true"
      >
        <span className="absolute top-2 bottom-2 left-[2.5px] w-[3px] rounded-full bg-white/40 blur-[1px]" />
      </div>

      {/* the beam assembly (rotates) */}
      <div className="absolute top-[54px] left-1/2 w-[min(470px,86%)] -translate-x-1/2">
        <div
          className="scale-beam relative h-[10px]"
          style={{ transform: `rotate(${tilt}deg)`, transformOrigin: "50% 50%" }}
        >
          <span
            className="absolute inset-0 rounded-full shadow-[0_3px_6px_rgba(60,45,10,0.45)]"
            style={{ background: BRASS_BAR }}
            aria-hidden="true"
          />
          <span className="absolute inset-x-3 top-[1.5px] h-[3px] rounded-full bg-white/45" aria-hidden="true" />
          <span
            className="absolute top-1/2 -left-1 size-4 -translate-y-1/2 rounded-full shadow"
            style={{ background: "radial-gradient(circle at 35% 30%, #f7e7ac, #a07d2c)" }}
            aria-hidden="true"
          />
          <span
            className="absolute top-1/2 -right-1 size-4 -translate-y-1/2 rounded-full shadow"
            style={{ background: "radial-gradient(circle at 35% 30%, #f7e7ac, #a07d2c)" }}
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
          className={`score-stamp pointer-events-none absolute top-[196px] z-20 flex size-[76px] rotate-[-10deg] flex-col items-center justify-center rounded-full border-[3px] border-safe bg-card/90 text-center text-safe shadow-lg ${
            winner === "a" ? "left-[4px]" : "right-[4px]"
          }`}
          style={{ animationDelay: "3s" }}
          aria-hidden="true"
        >
          <span className="pointer-events-none absolute inset-1 rounded-full border border-current opacity-60" />
          <span className="font-mono text-[6px] font-semibold tracking-[0.22em]">PURELABEL</span>
          <span className="font-display text-[14px] leading-tight font-bold tracking-wide">WINNER</span>
          <span className="font-mono text-[9px] font-semibold">{winnerProduct.score}/100</span>
        </div>
      ) : (
        <div className="absolute top-[132px] left-1/2 z-20 -translate-x-1/2" aria-hidden="true">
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
