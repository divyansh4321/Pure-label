import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { ArrowRight, Loader2, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/lib/auth";

/*
 * Sign-in, delivered by a Diet Coke can.
 *
 * Clicking "Sign in" / "Create account" in the header no longer navigates
 * to a plain page. A small silver can is hiding at the right edge of the
 * screen — it sneaks a peek, retreats, peeks further, then hops three
 * times diagonally to the centre, growing with each hop. There its label
 * unrolls sideways like a paper roll, opening into a sheet of cut metal
 * (jagged scissor-cut edges, brushed-metal bands, a light sweep) — and
 * the real sign-in form fades in standing on that sheet.
 *
 * The form is the genuine auth flow (same Supabase calls, Google OAuth
 * and toasts as routes/auth.tsx, which still exists for direct visits).
 * Clicking during the show skips straight to the form; Esc or the ×
 * closes; prefers-reduced-motion opens directly on the form.
 */

type Mode = "signin" | "signup";
type Phase = "peek" | "hop" | "unroll" | "form";

/* ---- The cut-metal sheet outline -------------------------------------------
 * A rectangle would look printed; a can that has been cut open has uneven
 * edges. The sheet outline is a polygon with hand-jittered points on all
 * four sides. The unroll reveal animates between two polygons with the
 * same points — the final outline, and the same outline compressed into
 * a can-sized strip at the centre — so the metal appears to open into
 * its jagged shape.
 */
const JITTER = [0.9, 0.5, 1.3, 0.7, 1.1, 0.4, 1.5, 0.8, 1.2, 0.6, 1.4, 0.5, 1.0, 0.7];
const j = (i: number) => JITTER[i % JITTER.length] ?? 0.8;
const SHEET_POINTS: [number, number][] = (() => {
  const pts: [number, number][] = [];
  const top = 14;
  const side = 10;
  for (let i = 0; i <= top; i++) pts.push([(i / top) * 100, j(i)]);
  for (let i = 1; i <= side; i++) pts.push([100 - j(i + 3), (i / side) * 100]);
  for (let i = 1; i <= top; i++) pts.push([100 - (i / top) * 100, 100 - j(i + 6)]);
  for (let i = 1; i < side; i++) pts.push([j(i + 9), 100 - (i / side) * 100]);
  return pts;
})();
const toClip = (pts: [number, number][]) =>
  `polygon(${pts.map(([x, y]) => `${x.toFixed(2)}% ${y.toFixed(2)}%`).join(", ")})`;
const SHEET_FULL = toClip(SHEET_POINTS);
const SHEET_STRIP = toClip(
  SHEET_POINTS.map(([x, y]) => [50 + (x - 50) * 0.21, 50 + (y - 50) * 0.4]),
);

const AuthOverlayContext = createContext<{ openAuth: (mode: Mode) => void }>({
  openAuth: () => {},
});

export function useAuthOverlay() {
  return useContext(AuthOverlayContext);
}

export function AuthOverlayProvider({ children }: { children: ReactNode }) {
  const [request, setRequest] = useState<{ mode: Mode; seq: number } | null>(null);

  const openAuth = useCallback((mode: Mode) => {
    setRequest({ mode, seq: Date.now() });
  }, []);

  return (
    <AuthOverlayContext.Provider value={{ openAuth }}>
      {children}
      {request && (
        <AuthCanOverlay
          key={request.seq}
          initialMode={request.mode}
          onClose={() => setRequest(null)}
        />
      )}
    </AuthOverlayContext.Provider>
  );
}

/* ---- The can -------------------------------------------------------------- */

function CokeCan({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 250" className={className} role="img" aria-label="Diet Coke can">
      <defs>
        <linearGradient id="canBody" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#a7a8ac" />
          <stop offset="0.18" stopColor="#d9dade" />
          <stop offset="0.38" stopColor="#f8f8f9" />
          <stop offset="0.55" stopColor="#e3e4e6" />
          <stop offset="0.8" stopColor="#c2c3c7" />
          <stop offset="1" stopColor="#8f9095" />
        </linearGradient>
        <linearGradient id="canTop" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#b9babd" />
          <stop offset="0.5" stopColor="#ededee" />
          <stop offset="1" stopColor="#a3a4a8" />
        </linearGradient>
      </defs>
      {/* Body — very slightly tapered, rounded base */}
      <path
        d="M25 16 h70 l5 208 c0 10 -8 16 -18 16 H38 c-10 0 -18 -6 -18 -16 Z"
        fill="url(#canBody)"
      />
      {/* Lid */}
      <ellipse cx="60" cy="16" rx="35" ry="7" fill="url(#canTop)" stroke="#8f9095" strokeWidth="1" />
      <ellipse cx="60" cy="16" rx="24" ry="4.6" fill="none" stroke="#9a9ba0" strokeWidth="1" />
      <rect x="55" y="12.5" width="10" height="6" rx="3" fill="#b9babd" stroke="#8f9095" strokeWidth="0.8" />
      {/* Wordmark */}
      <text
        x="60"
        y="62"
        textAnchor="middle"
        fontFamily="Georgia, 'Times New Roman', serif"
        fontStyle="italic"
        fontWeight="bold"
        fontSize="19"
        fill="#26262a"
      >
        Diet
      </text>
      {/* The red disc */}
      <circle cx="60" cy="102" r="31" fill="#e61a27" />
      <text
        x="60"
        y="110"
        textAnchor="middle"
        fontFamily="Georgia, 'Times New Roman', serif"
        fontStyle="italic"
        fontWeight="bold"
        fontSize="19"
        fill="#ffffff"
      >
        Coke
      </text>
      <text
        x="60"
        y="168"
        textAnchor="middle"
        fontSize="7.5"
        letterSpacing="1.5"
        fill="#55565a"
        fontFamily="'IBM Plex Mono', monospace"
      >
        ZERO SUGAR
      </text>
      <text
        x="60"
        y="208"
        textAnchor="middle"
        fontSize="7.5"
        letterSpacing="1.5"
        fill="#55565a"
        fontFamily="'IBM Plex Mono', monospace"
      >
        330 ML
      </text>
      {/* Gloss highlight down the left third */}
      <rect x="33" y="26" width="10" height="198" rx="5" fill="#ffffff" opacity="0.35" />
      {/* Base rim */}
      <path
        d="M20 224 c0 10 8 16 18 16 h44 c10 0 18 -6 18 -16"
        fill="none"
        stroke="#8f9095"
        strokeWidth="1"
        opacity="0.6"
      />
    </svg>
  );
}

function GoogleMark() {
  return (
    <svg viewBox="0 0 24 24" className="size-4" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.5 12.3c0-.9-.1-1.5-.2-2.2H12v4.2h6.5c-.1 1.1-.8 2.7-2.3 3.8l-.02.14 3.36 2.6.23.02c2.14-1.98 3.73-4.9 3.73-8.58Z"
      />
      <path
        fill="#34A853"
        d="M12 23.9c3.05 0 5.6-1 7.47-2.72l-3.56-2.76c-.95.66-2.23 1.13-3.91 1.13a6.02 6.02 0 0 1-5.7-4.15l-.13.01-3.5 2.7-.04.12A11.98 11.98 0 0 0 12 23.9Z"
      />
      <path
        fill="#FBBC05"
        d="M6.3 15.4a5.9 5.9 0 0 1-.33-1.9c0-.66.12-1.3.31-1.9l-.01-.13-3.54-2.75-.12.06A11.9 11.9 0 0 0 1.3 13.5c0 1.93.47 3.75 1.31 5.36L6.3 15.4Z"
      />
      <path
        fill="#EA4335"
        d="M12 7.45c1.9 0 3.18.81 3.91 1.5l2.85-2.79C17.03 4.6 14.79 3.6 12 3.6 7.7 3.6 3.99 6.06 2.61 9.65l3.68 2.85A6.05 6.05 0 0 1 12 7.45Z"
      />
    </svg>
  );
}

/* ---- The overlay ------------------------------------------------------------ */

function AuthCanOverlay({
  initialMode,
  onClose,
}: {
  initialMode: Mode;
  onClose: () => void;
}) {
  const navigate = useNavigate();
  const { session } = useAuth();
  const reducedRef = useRef(
    typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const [phase, setPhase] = useState<Phase>(reducedRef.current ? "form" : "peek");
  const [instant, setInstant] = useState(reducedRef.current);
  const [mode, setMode] = useState<Mode>(initialMode);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  /* Sequence timing */
  useEffect(() => {
    if (phase === "peek") {
      timers.current.push(setTimeout(() => setPhase("hop"), 1000));
    }
    if (phase === "hop") {
      timers.current.push(setTimeout(() => setPhase("unroll"), 1650));
    }
    if (phase === "unroll") {
      timers.current.push(setTimeout(() => setPhase("form"), 950));
    }
    return () => {
      timers.current.forEach(clearTimeout);
      timers.current = [];
    };
  }, [phase]);

  /* The unroll: the sheet's clip-path transitions from a can-sized strip
     to the full jagged cut-metal outline (same point count, so the two
     polygons interpolate). `revealed` flips a beat after the unroll
     phase starts, and stays on — so the cut shape persists, untouched,
     into the form phase. */
  const [revealed, setRevealed] = useState(false);
  useEffect(() => {
    if (phase !== "unroll" || instant) return;
    const t = setTimeout(() => setRevealed(true), 40);
    return () => clearTimeout(t);
  }, [phase, instant]);

  /* Scroll lock + Esc */
  useEffect(() => {
    const root = document.documentElement;
    const prev = root.style.overflow;
    root.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      root.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  /* Signed in elsewhere (or by this form) — the show is over */
  useEffect(() => {
    if (session) onClose();
  }, [session, onClose]);

  const skip = () => {
    if (phase !== "form") {
      setInstant(true);
      setPhase("form");
    }
  };

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: window.location.origin,
            data: { display_name: name },
          },
        });
        if (error) throw error;
        if (!data.session) {
          setSent(true);
          return;
        }
        toast.success("Account created");
        onClose();
        void navigate({ to: "/scan" });
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        toast.success("Welcome back");
        onClose();
        void navigate({ to: "/scan" });
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  }

  async function google() {
    setBusy(true);
    const result = await lovable.auth.signInWithOAuth("google", {
      redirect_uri: window.location.origin,
    });
    if (result.error) {
      setBusy(false);
      toast.error("Google sign-in failed");
      return;
    }
    if (result.redirected) return;
  }

  const inputCls =
    "h-11 border-0 border-b border-foreground/35 bg-transparent px-0 text-foreground shadow-none placeholder:text-foreground/40 focus-visible:border-primary focus-visible:ring-0 rounded-none";

  return (
    <div
      className="overlay-fade fixed inset-0 z-[90] bg-foreground/45 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={mode === "signin" ? "Sign in" : "Create your account"}
      onClick={() => (phase === "form" ? onClose() : skip())}
    >
      {/* Stage */}
      <div className="absolute inset-0 flex items-center justify-center overflow-hidden">
        {/* Hiding at the right edge — sneaking a peek first */}
        {phase === "peek" && (
          <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
            <div className="can-peek absolute" style={{ right: "5vw", bottom: "6vh" }}>
              <CokeCan className="h-[240px] w-auto drop-shadow-xl" />
              <div className="absolute -bottom-3 left-1/2 h-3 w-3/4 -translate-x-1/2 rounded-full bg-black/40 blur-md" />
            </div>
          </div>
        )}

        {/* The hopping can */}
        {phase === "hop" && (
          <div className="can-journey relative" aria-hidden="true">
            <CokeCan className="h-[240px] w-auto drop-shadow-xl" />
            <div className="can-shadow absolute -bottom-4 left-1/2 h-4 w-3/4 -translate-x-1/2 rounded-full bg-black/45 blur-md" />
          </div>
        )}

        {/* The can becomes the sheet */}
        {phase === "unroll" && (
          <div
            className="pointer-events-none absolute inset-0 flex items-center justify-center"
            aria-hidden="true"
          >
            <div className="can-into-sheet relative">
              <CokeCan className="h-[240px] w-auto drop-shadow-xl" />
            </div>
          </div>
        )}

        {/* The unrolled label sheet — a piece of cut can metal */}
        {(phase === "unroll" || phase === "form") && (
          <div
            className="relative"
            style={{
              width: "min(880px, 96vw)",
              height: "min(620px, 92dvh)",
              filter: "drop-shadow(0 26px 32px rgb(20 20 25 / 0.45))",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className="absolute inset-0 overflow-hidden"
              style={{
                background:
                  "linear-gradient(180deg, rgb(255 255 255 / 0.42) 0%, transparent 16%), linear-gradient(100deg, transparent 26%, rgb(255 255 255 / 0.38) 43%, transparent 60%), repeating-linear-gradient(0deg, rgb(0 0 0 / 0.025) 0 1px, transparent 1px 4px), repeating-linear-gradient(90deg, rgb(0 0 0 / 0.045) 0 1px, transparent 1px 3px), linear-gradient(90deg, #8e8f92 0%, #cfd0d3 10%, #f4f4f5 24%, #a9aaad 40%, #e8e8ea 52%, #fbfbfc 58%, #9c9da0 74%, #d5d6d9 88%, #7f8083 100%)",
                boxShadow:
                  "inset 22px 0 28px -14px rgb(0 0 0 / 0.42), inset -22px 0 28px -14px rgb(0 0 0 / 0.42), inset 0 14px 22px -12px rgb(0 0 0 / 0.32), inset 0 -14px 22px -12px rgb(0 0 0 / 0.32)",
                clipPath: instant || revealed ? SHEET_FULL : SHEET_STRIP,
                transition: instant
                  ? "none"
                  : "clip-path 0.85s cubic-bezier(0.22, 1, 0.36, 1)",
              }}
            >
              {/* One light sweep across the metal as the form lands */}
              {phase === "form" && !instant && (
                <div
                  className="sheen-sweep pointer-events-none absolute top-0 left-0 h-full w-1/4 bg-gradient-to-r from-transparent via-white/35 to-transparent"
                  aria-hidden="true"
                />
              )}
              {/* Label artwork */}
              <div
                className="pointer-events-none absolute -top-24 -right-24 size-80 rounded-full bg-[#e61a27]"
                aria-hidden="true"
              />
              <div
                className="pointer-events-none absolute right-10 bottom-16 hidden text-right sm:block"
                aria-hidden="true"
              >
                <p
                  className="font-display text-5xl font-bold tracking-tight text-foreground/10 italic"
                  style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}
                >
                  Diet Coke
                </p>
              </div>
              <p
                className="pointer-events-none absolute right-5 bottom-4 left-5 text-center font-mono text-[10px] tracking-[0.3em] text-foreground/45 uppercase"
                aria-hidden="true"
              >
                Diet Coke · 330 ml · Best served chilled
              </p>
              <div className="pointer-events-none absolute right-0 bottom-9 left-0 h-px bg-foreground/10" aria-hidden="true" />

              {/* Close */}
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="absolute top-4 right-4 z-10 flex size-9 items-center justify-center rounded-full bg-foreground/10 text-foreground transition-colors hover:bg-foreground/20"
              >
                <X className="size-4" />
              </button>

              {/* The form, printed on the label itself — no card. A soft
                  light band behind the text is the can's printed label
                  area, so the words stay readable on the brushed metal. */}
              {phase === "form" && (
                <div className="absolute inset-0 flex items-center justify-center p-4 sm:p-6">
                  <div
                    className="pointer-events-none absolute inset-y-4 left-1/2 w-[min(500px,94%)] -translate-x-1/2"
                    style={{
                      background:
                        "radial-gradient(ellipse 62% 58% at 50% 46%, rgb(255 255 255 / 0.38) 0%, rgb(255 255 255 / 0.2) 52%, rgb(255 255 255 / 0) 78%)",
                    }}
                    aria-hidden="true"
                  />
                  <div className="animate-fade-up relative max-h-full w-full max-w-sm overflow-y-auto px-1 py-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                    <div className="flex items-center gap-2.5">
                      <span className="size-4 rounded-full bg-[#e61a27]" aria-hidden="true" />
                      <p className="font-mono text-[10px] tracking-[0.24em] text-foreground/60 uppercase">
                        Diet Coke presents
                      </p>
                    </div>
                    <h2 className="mt-3 font-display text-2xl font-semibold tracking-tight text-foreground">
                      {mode === "signin" ? "Sign in" : "Create your account"}
                    </h2>
                    <p className="mt-1.5 text-sm text-foreground/65">
                      {mode === "signin"
                        ? "Pick up exactly where you left off — your profile and scans are waiting."
                        : "Save your allergies, conditions and every product you scan."}
                    </p>

                    {sent ? (
                      <div className="animate-pop-in mt-6 rounded-lg border border-foreground/20 bg-white/45 p-4 text-sm">
                        <p className="font-medium text-foreground">Check your inbox</p>
                        <p className="mt-1 text-foreground/65">
                          We sent a confirmation link to {email}. Click it to activate your
                          account, then sign in.
                        </p>
                        <Button
                          variant="ghost"
                          className="mt-2 -ml-2"
                          onClick={() => {
                            setSent(false);
                            setMode("signin");
                          }}
                        >
                          Back to sign in
                        </Button>
                      </div>
                    ) : (
                      <>
                        <form onSubmit={submit} className="mt-4 space-y-3">
                          {mode === "signup" && (
                            <div className="space-y-1.5">
                              <Label htmlFor="can-name" className="font-mono text-[10px] tracking-[0.18em] text-foreground/60 uppercase">
                                Name
                              </Label>
                              <Input
                                id="can-name"
                                value={name}
                                onChange={(e) => setName(e.target.value)}
                                placeholder="Rhythm"
                                className={inputCls}
                              />
                            </div>
                          )}
                          <div className="space-y-1.5">
                            <Label htmlFor="can-email" className="font-mono text-[10px] tracking-[0.18em] text-foreground/60 uppercase">
                              Email
                            </Label>
                            <Input
                              id="can-email"
                              type="email"
                              required
                              autoComplete="email"
                              value={email}
                              onChange={(e) => setEmail(e.target.value)}
                              placeholder="you@email.com"
                              className={inputCls}
                            />
                          </div>
                          <div className="space-y-1.5">
                            <Label htmlFor="can-password" className="font-mono text-[10px] tracking-[0.18em] text-foreground/60 uppercase">
                              Password
                            </Label>
                            <Input
                              id="can-password"
                              type="password"
                              required
                              minLength={6}
                              autoComplete={mode === "signin" ? "current-password" : "new-password"}
                              value={password}
                              onChange={(e) => setPassword(e.target.value)}
                              placeholder="At least 6 characters"
                              className={inputCls}
                            />
                          </div>
                          <Button type="submit" disabled={busy} className="hover-press mt-2 h-11 w-full">
                            {busy ? (
                              <Loader2 className="size-4 animate-spin" />
                            ) : (
                              <ArrowRight className="size-4" />
                            )}
                            {mode === "signin" ? "Sign in" : "Create account"}
                          </Button>
                        </form>

                        <div className="my-4 flex items-center gap-3 text-xs text-foreground/55">
                          <span className="h-px flex-1 bg-foreground/25" /> or{" "}
                          <span className="h-px flex-1 bg-foreground/25" />
                        </div>

                        <Button
                          type="button"
                          variant="outline"
                          disabled={busy}
                          onClick={google}
                          className="hover-press h-11 w-full gap-2.5 border-foreground/25 bg-white/70 font-normal text-foreground hover:bg-white/90"
                        >
                          <GoogleMark /> Continue with Google
                        </Button>

                        <p className="mt-4 text-sm text-foreground/65">
                          {mode === "signin" ? "New to PureLabel?" : "Already have an account?"}{" "}
                          <button
                            type="button"
                            onClick={() => setMode(mode === "signin" ? "signup" : "signin")}
                            className="underline-sweep font-medium text-foreground"
                          >
                            {mode === "signin" ? "Create an account" : "Sign in instead"}
                          </button>
                        </p>
                      </>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* The two paper rolls riding the unrolling edges */}
            {!instant && (
              <>
                <div
                  className={`roll-left pointer-events-none absolute top-[3%] h-[94%] w-6 rounded-full shadow-lg transition-opacity duration-500 ${
                    phase === "form" ? "opacity-0" : ""
                  }`}
                  style={{
                    background:
                      "linear-gradient(90deg, #8e8f94 0%, #c6c7ca 25%, #f7f7f8 50%, #d9dade 75%, #9a9ba0 100%)",
                  }}
                  aria-hidden="true"
                />
                <div
                  className={`roll-right pointer-events-none absolute top-[3%] h-[94%] w-6 rounded-full shadow-lg transition-opacity duration-500 ${
                    phase === "form" ? "opacity-0" : ""
                  }`}
                  style={{
                    background:
                      "linear-gradient(90deg, #9a9ba0 0%, #d9dade 25%, #f7f7f8 50%, #c6c7ca 75%, #8e8f94 100%)",
                  }}
                  aria-hidden="true"
                />
              </>
            )}
          </div>
        )}
      </div>

      {/* Hint while the show is playing */}
      {phase !== "form" && (
        <p className="absolute right-0 bottom-6 left-0 text-center font-mono text-[11px] tracking-[0.22em] text-white/85 uppercase">
          Click anywhere to skip
        </p>
      )}
    </div>
  );
}
