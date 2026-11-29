import { useEffect, useState } from "react";

/**
 * When the user signs out, the Diet Coke can rolls away across the
 * bottom of the screen — goodbye. The header's Sign out action fires
 * a `purelabel:signout` window event; this component (mounted once in
 * the root layout) listens and plays the roll. Pure decoration:
 * pointer-events none, gone in two seconds, hidden entirely for
 * reduced-motion users.
 */

function RollingCan() {
  return (
    <svg width="132" height="58" viewBox="0 0 132 58" aria-hidden="true" className="drop-shadow-[0_10px_8px_rgba(0,0,0,0.25)]">
      <defs>
        <linearGradient id="rollcan-body" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#8e9094" />
          <stop offset="0.22" stopColor="#d7d8da" />
          <stop offset="0.48" stopColor="#f4f4f5" />
          <stop offset="0.72" stopColor="#c9cacc" />
          <stop offset="1" stopColor="#7c7e82" />
        </linearGradient>
        <linearGradient id="rollcan-end" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#a9aaad" />
          <stop offset="0.5" stopColor="#e3e4e6" />
          <stop offset="1" stopColor="#8e9094" />
        </linearGradient>
      </defs>
      {/* the can lying on its side */}
      <rect x="10" y="7" width="112" height="44" rx="9" fill="url(#rollcan-body)" />
      <ellipse cx="122" cy="29" rx="5.5" ry="20" fill="url(#rollcan-end)" stroke="#6f7073" strokeWidth="1" />
      <ellipse cx="10" cy="29" rx="4" ry="19" fill="#9a9b9e" />
      <rect x="10" y="7" width="112" height="44" rx="9" fill="none" stroke="#6f7073" strokeWidth="1" opacity="0.5" />
      {/* gloss */}
      <rect x="16" y="13" width="100" height="7" rx="3.5" fill="#ffffff" opacity="0.5" />
      {/* the red disc + wordmark */}
      <circle cx="48" cy="29" r="12.5" fill="#e61a27" />
      <text x="66" y="27" fontFamily="Georgia, serif" fontStyle="italic" fontWeight="bold" fontSize="12.5" fill="#3f3f46">
        Diet
      </text>
      <text x="66" y="40" fontFamily="Georgia, serif" fontStyle="italic" fontWeight="bold" fontSize="12.5" fill="#e61a27">
        Coke
      </text>
    </svg>
  );
}

export function SignOutCan() {
  const [rollKey, setRollKey] = useState(0);

  useEffect(() => {
    const onSignOut = () => setRollKey((k) => k + 1);
    window.addEventListener("purelabel:signout", onSignOut);
    return () => window.removeEventListener("purelabel:signout", onSignOut);
  }, []);

  useEffect(() => {
    if (rollKey === 0) return;
    const t = setTimeout(() => setRollKey(0), 2150);
    return () => clearTimeout(t);
  }, [rollKey]);

  if (rollKey === 0) return null;

  return (
    <div key={rollKey} className="signout-can-root pointer-events-none fixed bottom-6 left-0 z-[96]" aria-hidden="true">
      <div className="signout-can-x">
        <div className="signout-can-hop relative">
          <div className="signout-can-spin">
            <RollingCan />
          </div>
          <span className="absolute -bottom-1 left-1/2 h-2.5 w-24 -translate-x-1/2 rounded-full bg-black/25 blur-[5px]" />
        </div>
      </div>
    </div>
  );
}
