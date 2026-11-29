/**
 * The Compare verdict, performed on a WINNER'S PODIUM (this
 * replaced the balance scale and the knockout, both retired):
 * a two-tier podium rises out of the lab table — built from the
 * room's own colours so it blends into the scene with no colour
 * difference, with a lit top face, a shaded side face and a soft
 * shadow so the rise reads 3-D — and the winning packet hops up
 * onto the No. 1 step under a burst of ingredient-flake confetti
 * while the loser stays on the floor and slumps. The WINNER
 * stamp lands on the winner's corner. A tie: the podium rises,
 * nobody hops, an EVEN stamp lands above it.
 *
 * The packets are the 3-D packet boxes (front / side / top
 * faces, crimped seals). Choreography is CSS keyframes in
 * styles.css ("Winner's podium"); under prefers-reduced-motion
 * the scene rests in its end state. Keyed by the parent on the
 * two barcodes, so a new pair replays.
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

/* Podium colours sampled from the room itself — the tabletop's
   lit surface, its front tone and its shaded side — so the
   podium is the same material as the scene, not a pasted object. */
const TIER_TOP = "linear-gradient(180deg, #f5edd3 0%, #eee1ba 100%)";
const TIER_FRONT = "linear-gradient(180deg, #ead9b0 0%, #dcc493 78%, #d2ba84 100%)";
const TIER_SIDE = "linear-gradient(180deg, #c9b183 0%, #b89f6e 100%)";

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

/** One podium tier: front face, a lit top face and a shaded side
 *  face (skewed strips), so the block has real 3-D form. */
function Tier({
  width,
  height,
  children,
}: {
  width: number;
  height: number;
  children?: React.ReactNode;
}) {
  return (
    <div className="relative mx-auto" style={{ width, height }}>
      {/* top face */}
      <span
        className="absolute right-0 left-[6px] h-[12px]"
        style={{ top: -12, transform: "skewX(-45deg)", background: TIER_TOP }}
        aria-hidden="true"
      />
      {/* side face */}
      <span
        className="absolute top-[-6px] h-full w-[12px]"
        style={{ right: -12, transform: "skewY(-45deg)", background: TIER_SIDE }}
        aria-hidden="true"
      />
      {/* front face */}
      <span
        className="absolute inset-0 shadow-[inset_0_2px_0_rgba(255,255,255,0.5),inset_0_-8px_12px_rgba(120,95,40,0.18)]"
        style={{ background: TIER_FRONT }}
        aria-hidden="true"
      />
      {children}
    </div>
  );
}

/** The two-tier podium with an engraved "1", rising out of the table. */
function Podium() {
  return (
    <>
      {/* the shadow it casts on the table as it rises */}
      <span
        className="podium-shadow absolute left-1/2 h-[13px] w-[210px] -translate-x-1/2 rounded-[50%] bg-black/25 blur-[7px]"
        style={{ bottom: 96 }}
        aria-hidden="true"
      />
      <div className="podium-rise absolute left-1/2 -translate-x-1/2" style={{ bottom: 104 }} aria-hidden="true">
        <div className="podium-lift">
          <Tier width={108} height={58}>
            <span
              className="font-display absolute inset-0 grid place-items-center text-[34px] font-bold"
              style={{ color: "#a68d54", textShadow: "0 1px 0 rgba(255,255,255,0.55), 0 -1px 1px rgba(90,70,30,0.35)" }}
            >
              1
            </span>
          </Tier>
          <Tier width={148} height={24} />
        </div>
      </div>
    </>
  );
}

/** A burst of tiny ingredient flakes over the podium as the winner lands. */
const FLAKE_COLOURS = ["#7fae4c", "#d94f30", "#e8a020", "#f2e3bb", "#8a6d2f", "#c96a2c"];
function Confetti() {
  return (
    <div className="pointer-events-none absolute left-1/2 z-20" style={{ bottom: 196 }} aria-hidden="true">
      {Array.from({ length: 14 }, (_, i) => {
        const spread = ((i * 37) % 96) - 48;
        const sway = ((i * 23) % 34) - 17;
        return (
          <span
            key={i}
            className="podium-flake absolute block"
            style={
              {
                left: spread,
                width: 5 + ((i * 7) % 4),
                height: 4 + ((i * 5) % 4),
                borderRadius: i % 3 === 0 ? "50%" : 1.5,
                background: FLAKE_COLOURS[i % FLAKE_COLOURS.length],
                "--sway": `${sway}px`,
                animationDelay: `${1.82 + (i % 5) * 0.06}s`,
                animationDuration: `${1.35 + ((i * 11) % 50) / 100}s`,
              } as React.CSSProperties
            }
          />
        );
      })}
    </div>
  );
}

function PodiumPacket({
  product,
  side,
  role,
}: {
  product: ScaleProduct;
  side: "left" | "right";
  role: "winner" | "loser" | "tie";
}) {
  const enter = side === "left" ? "duel-enter-l" : "duel-enter-r";
  // the hop carries the winner from its floor spot to the podium top
  const hopVars =
    role === "winner"
      ? ({
          "--hop-x": side === "left" ? "118px" : "-118px",
          "--hop-y": "-79px",
        } as React.CSSProperties)
      : undefined;
  return (
    <div
      className="absolute bottom-[46px] w-[128px]"
      style={side === "left" ? { left: "calc(50% - 182px)" } : { left: "calc(50% + 54px)" }}
    >
      <div className={enter}>
        <div className="relative flex justify-center">
          {role === "winner" && (
            <div className="podium-hop" style={hopVars}>
              <div className="relative">
                <Packet3D product={product} />
                <div
                  className="score-stamp pointer-events-none absolute -top-4 -right-7 z-20 flex size-[64px] rotate-[-10deg] flex-col items-center justify-center rounded-full border-[3px] border-safe bg-card/90 text-center text-safe shadow-lg"
                  style={{ animationDelay: "2s" }}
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
            <div className="podium-slump">
              <Packet3D product={product} />
            </div>
          )}
          {role === "tie" && (
            <div className="duel-wobble-gentle">
              <Packet3D product={product} />
            </div>
          )}
        </div>
      </div>
      <span className="mx-auto mt-[7px] block h-[10px] w-[96px] rounded-[50%] bg-black/25 blur-[5px]" aria-hidden="true" />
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
      className="relative mx-auto h-[352px] w-full max-w-[640px] overflow-hidden rounded-xl select-none"
      role="img"
      aria-label={
        winner === "tie"
          ? `${a.name} and ${b.name}: dead even — the podium stays empty`
          : `${a.name} versus ${b.name}: ${winnerProduct?.name} takes the top step of the podium`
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

      <Podium />
      {winner !== "tie" && <Confetti />}
      <PodiumPacket product={a} side="left" role={winner === "tie" ? "tie" : winner === "a" ? "winner" : "loser"} />
      <PodiumPacket product={b} side="right" role={winner === "tie" ? "tie" : winner === "b" ? "winner" : "loser"} />

      {winner === "tie" && (
        <div className="absolute top-[64px] left-1/2 z-20 -translate-x-1/2" aria-hidden="true">
          <div
            className="score-stamp pointer-events-none relative flex size-[76px] rotate-[-10deg] flex-col items-center justify-center rounded-full border-[3px] border-zinc-400 bg-card/90 text-center text-zinc-500 shadow-lg"
            style={{ animationDelay: "1.5s" }}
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
