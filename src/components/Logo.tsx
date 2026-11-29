export function Logo({ size = 32 }: { size?: number }) {
  return (
    <span
      className="logo-mark relative flex items-center justify-center overflow-hidden rounded-lg bg-primary text-primary-foreground"
      style={{ width: size, height: size }}
    >
      <svg
        viewBox="0 0 32 32"
        width={size * 0.72}
        height={size * 0.72}
        fill="none"
        aria-hidden="true"
        className="relative z-10"
      >
        {/* leaf */}
        <path
          className="logo-leaf"
          d="M23 8c-6.5.5-12 4.5-13.5 11.5C11 14 15.5 10 20.5 9 15 12 11.5 16.5 11 22c6-.5 11-6.5 12-14Z"
          fill="currentColor"
        />
        {/* stem vein */}
        <path
          d="M11 22c1.5-5 5-9.5 9.5-12.5"
          stroke="var(--color-primary)"
          strokeWidth="1.4"
          strokeLinecap="round"
          opacity="0.55"
        />
      </svg>
      {/* scanning beam */}
      <span
        className="logo-beam absolute inset-x-1 z-20 h-[2px] rounded-full bg-white/90"
        style={{ ["--beam-travel" as string]: `${Math.round(size * 0.7)}px` }}
      />
      {/* corner brackets */}
      <span className="pointer-events-none absolute left-0.5 top-0.5 size-1.5 rounded-tl-sm border-l-2 border-t-2 border-white/70" />
      <span className="pointer-events-none absolute right-0.5 top-0.5 size-1.5 rounded-tr-sm border-r-2 border-t-2 border-white/70" />
      <span className="pointer-events-none absolute bottom-0.5 left-0.5 size-1.5 rounded-bl-sm border-b-2 border-l-2 border-white/70" />
      <span className="pointer-events-none absolute bottom-0.5 right-0.5 size-1.5 rounded-br-sm border-b-2 border-r-2 border-white/70" />
    </span>
  );
}
