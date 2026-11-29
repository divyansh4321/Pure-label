import { Star } from "lucide-react";

/**
 * The Compare verdict, performed as a KNOCKOUT between the two
 * packets (this replaced the balance scale, which div didn't
 * like): the packets slide in from opposite sides, bump heads —
 * spark! — the loser wobbles dizzily, falls flat on its back
 * with stars circling over it, and the winner does happy bounces
 * as the WINNER stamp slams onto its corner. A tie bumps and
 * wobbles, nobody falls, and an EVEN stamp lands in the middle.
 *
 * The packets are the 3-D packet boxes (front / side / top faces,
 * crimped seals) standing on the lab table in the warm room.
 * Choreography is CSS keyframes in styles.css ("Knockout duel");
 * under prefers-reduced-motion the scene rests in its end state.
 * Keyed by the parent on the two barcodes, so a new pair replays.
 *
 * (Exported as BalanceScale so compare.tsx keeps one import —
 * the scale itself is retired.)
 */

export type ScaleProduct = {
  name: string;
  imageUrl: string | null;
  score: number;
};

const CRIMP =
  "repeating-linear-gradient(90deg, rgba(90,75,40,0.16) 0 3px, rgba(255,255,255,0.10) 3px 6px)";

/** A product photo as a little physical packet: front face with
 *  crimped seals, shaded side and top faces, turned in 3-D. */
function Packet3D({ product }: { product: ScaleProduct }) {
  return (
    <div className="[perspective:700px]">
      <div
        className="relative h-[106px] w-[92px]"
        style={{ transform: "rotateY(-24deg) rotateX(6deg)", transformStyle: "preserve-3d" }}
      >
        {/* side face (right) */}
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
            <span className="absolute inset-0 grid place-items-center font-display text-3xl font-bold text-zinc-400">
              {product.name.charAt(0).toUpperCase() || "?"}
            </span>
          )}
          <span className="absolute inset-x-0 bottom-0 h-[9px] border-t border-black/10" style={{ background: CRIMP }} />
          <span className="pointer-events-none absolute inset-0 bg-gradient-to-br from-white/35 via-transparent to-transparent" />
        </div>
      </div>
    </div>
  );
}

/** Three little stars circling over the knocked-out packet —
 *  positioned where the packet ends up lying, not where it stood. */
function DizzyStars() {
  return (
    <div
      className="duel-stars pointer-events-none absolute left-1/2 z-20 -translate-x-1/2"
      style={{ top: "26px" }}
      aria-hidden="true"
    >
      <div className="duel-stars-spin relative size-[64px]">
        {[0, 120, 240].map((deg) => (
          <span
            key={deg}
            className="absolute top-1/2 left-1/2"
            style={{ transform: `translate(-50%, -50%) rotate(${deg}deg) translateY(-26px)` }}
          >
            <Star className="size-[15px] fill-amber-400 text-amber-500 drop-shadow-[0_1px_1px_rgba(120,80,0,0.4)]" />
          </span>
        ))}
      </div>
    </div>
  );
}

/** The impact spark where the packets bump heads. */
function BumpSpark() {
  return (
    <div className="duel-spark pointer-events-none absolute top-[64px] left-1/2 z-20 -translate-x-1/2" aria-hidden="true">
      <svg width="46" height="46" viewBox="0 0 46 46" fill="none">
        <path
          d="M23 2v9M23 35v9M2 23h9M35 23h9M8 8l6.5 6.5M31.5 31.5L38 38M38 8l-6.5 6.5M14.5 31.5L8 38"
          stroke="#e8a020"
          strokeWidth="3.4"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}

function DuelPacket({
  product,
  side,
  role,
}: {
  product: ScaleProduct;
  side: "left" | "right";
  role: "winner" | "loser" | "tie";
}) {
  const enter = side === "left" ? "duel-enter-l" : "duel-enter-r";
  const bump = side === "left" ? "duel-bump-l" : "duel-bump-r";
  return (
    <div
      className="absolute bottom-[46px] w-[132px]"
      style={side === "left" ? { left: "calc(50% - 168px)" } : { left: "calc(50% + 36px)" }}
    >
      <div className={enter}>
        <div className={bump}>
          <div className="relative flex justify-center [perspective:800px]">
            {role === "loser" && <DizzyStars />}
            {role === "winner" && (
              <div className={side === "left" ? "duel-winner-bounce" : "duel-winner-bounce"}>
                <div className="relative">
                  <Packet3D product={product} />
                  <div
                    className="score-stamp pointer-events-none absolute -top-4 -right-7 z-20 flex size-[64px] rotate-[-10deg] flex-col items-center justify-center rounded-full border-[3px] border-safe bg-card/90 text-center text-safe shadow-lg"
                    style={{ animationDelay: "2.95s" }}
                    aria-hidden="true"
                  >
                    <span className="pointer-events-none absolute inset-1 rounded-full border border-current opacity-60" />
                    <span className="font-display text-[11px] leading-tight font-bold tracking-wide">WINNER</span>
                    <span className="font-mono text-[8.5px] font-semibold">{product.score}/100</span>
                  </div>
                </div>
              </div>
            )}
            {role === "loser" && (
              <div className="duel-wobble">
                <div className="duel-fall relative" style={{ transformOrigin: "50% 100%" }}>
                  <Packet3D product={product} />
                </div>
              </div>
            )}
            {role === "tie" && (
              <div className="duel-wobble-gentle">
                <Packet3D product={product} />
              </div>
            )}
          </div>
        </div>
      </div>
      {/* contact shadow on the table (stretches flat when the loser lands) */}
      <span
        className={`mx-auto mt-[7px] block h-[10px] w-[96px] rounded-[50%] bg-black/25 blur-[5px] ${
          role === "loser" ? "duel-shadow-flat" : ""
        }`}
        aria-hidden="true"
      />
      <p className="mt-2 text-center text-xs leading-tight font-medium [text-shadow:0_1px_0_rgba(255,255,255,0.5)]">
        <span className="line-clamp-2">{product.name}</span>
        <span className="mt-0.5 block font-mono text-[11px] text-zinc-600 tabular-nums">{product.score}/100</span>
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
  const winnerProduct = winner === "a" ? a : winner === "b" ? b : null;
  return (
    <div
      className="relative mx-auto h-[330px] w-full max-w-[640px] overflow-hidden rounded-xl select-none"
      role="img"
      aria-label={
        winner === "tie"
          ? `${a.name} and ${b.name} bump heads: dead even, nobody is knocked out`
          : `${a.name} versus ${b.name}: ${winnerProduct?.name} wins by knockout`
      }
    >
      {/* the warm room + lab table (same setting as the rest of the site) */}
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
      <div
        className="absolute right-0 left-0"
        style={{
          top: "67%",
          height: "13%",
          background: "linear-gradient(180deg, #f0e6c9 0%, #e0d0a4 100%)",
          clipPath: "polygon(5% 0, 95% 0, 100% 100%, 0 100%)",
        }}
        aria-hidden="true"
      />
      <div className="absolute inset-x-0 bottom-0 h-[20%] bg-gradient-to-b from-black/[0.07] to-transparent" aria-hidden="true" />

      <p className="text-eyebrow absolute top-3 right-0 left-0 z-20 text-center text-zinc-500">Winner takes all</p>

      <BumpSpark />
      <DuelPacket product={a} side="left" role={winner === "tie" ? "tie" : winner === "a" ? "winner" : "loser"} />
      <DuelPacket product={b} side="right" role={winner === "tie" ? "tie" : winner === "b" ? "winner" : "loser"} />

      {winner === "tie" && (
        <div className="absolute top-[86px] left-1/2 z-20 -translate-x-1/2" aria-hidden="true">
          <div
            className="score-stamp pointer-events-none relative flex size-[76px] rotate-[-10deg] flex-col items-center justify-center rounded-full border-[3px] border-zinc-400 bg-card/90 text-center text-zinc-500 shadow-lg"
            style={{ animationDelay: "1.7s" }}
          >
            <span className="pointer-events-none absolute inset-1 rounded-full border border-current opacity-60" />
            <span className="font-mono text-[6px] font-semibold tracking-[0.22em]">PURELABEL</span>
            <span className="font-display text-[14px] leading-tight font-bold tracking-wide">EVEN</span>
            <span className="font-mono text-[9px] font-semibold">TIED</span>
          </div>
        </div>
      )}
    </div>
  );
}
