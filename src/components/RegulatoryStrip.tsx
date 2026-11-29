import { REGULATORY_STATUS_LABEL, regulatoryFor, type RegStatusKind } from "@/lib/regulatory";

const CHIP_STYLE: Record<RegStatusKind, string> = {
  banned: "border-destructive/40 bg-destructive/10 text-destructive",
  warning: "border-warn/40 bg-warn/10 text-warn",
  restricted: "border-warn/40 bg-warn/10 text-warn",
  allowed: "border-border bg-secondary text-muted-foreground",
};

const REGION_NAME: Record<string, string> = { IN: "India", EU: "EU", US: "US" };

/**
 * "Legal here, banned there" — the regulatory split for one additive,
 * rendered under its flag in the report and in the additive index.
 * Renders nothing when the additive has no documented split.
 */
export function RegulatoryStrip({ code }: { code: string }) {
  const info = regulatoryFor(code);
  if (!info) return null;
  return (
    <div className="mt-3 border-t border-dashed border-foreground/15 pt-2.5">
      <p className="font-mono text-[10px] tracking-[0.2em] text-muted-foreground">
        LEGAL HERE · BANNED THERE
      </p>
      <div className="mt-1.5 flex flex-wrap gap-1.5">
        {info.regions.map((r) => (
          <span
            key={r.region}
            className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[11px] ${CHIP_STYLE[r.status]}`}
          >
            {REGION_NAME[r.region]} — {REGULATORY_STATUS_LABEL[r.status]}
          </span>
        ))}
      </div>
      <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">{info.note}</p>
      <p className="mt-0.5 font-mono text-[10px] text-muted-foreground/80">Sources: {info.source}</p>
    </div>
  );
}
