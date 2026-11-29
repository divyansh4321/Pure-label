/**
 * The loading state, PureLabel-style: instead of a spinner, a barcode
 * on a little white label being scanned over and over by a red laser
 * line. Used wherever the app waits on product data.
 */

const BAR_WIDTHS = [3, 1, 2, 1, 1, 3, 2, 2, 1, 1, 3, 1, 2, 1, 1, 2, 3, 1, 1, 2, 1, 3, 2, 1, 1, 1, 3, 2, 1, 2];

export function BarcodeLaser({
  label,
  compact = false,
}: {
  label?: string;
  compact?: boolean;
}) {
  return (
    <div className="flex flex-col items-center gap-3" role="status" aria-label={label ?? "Loading"}>
      <div
        className={`relative overflow-hidden rounded-lg border border-border bg-white shadow-[0_2px_10px_rgba(60,50,20,0.10)] ${
          compact ? "px-3 py-2.5" : "px-5 py-4"
        }`}
      >
        <div className={`flex items-stretch gap-[2px] ${compact ? "h-9" : "h-12"}`} aria-hidden="true">
          {BAR_WIDTHS.map((w, i) => (
            <span
              key={i}
              className={i % 4 === 3 ? "bg-transparent" : "bg-zinc-900"}
              style={{ width: `${w}px` }}
            />
          ))}
        </div>
        <span
          className="laser-line pointer-events-none absolute right-1 left-1 h-[2px] rounded-full bg-red-500 shadow-[0_0_10px_3px_rgba(239,68,68,0.55)]"
          aria-hidden="true"
        />
      </div>
      {label && <p className="text-sm text-muted-foreground">{label}</p>}
    </div>
  );
}
