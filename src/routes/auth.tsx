import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { ArrowRight, Loader2, ScanLine } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/lib/auth";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Sign in or create an account | PureLabel" },
      {
        name: "description",
        content:
          "Sign in to PureLabel to save your health profile and scan history, and pick up your grocery safety checks on any device.",
      },
      { property: "og:title", content: "Sign in or create an account — PureLabel" },
      {
        property: "og:description",
        content: "Save your allergies, conditions and scanned products to your PureLabel account.",
      },
    ],
  }),
  component: AuthPage,
});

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

function AuthPage() {
  const navigate = useNavigate();
  const { session } = useAuth();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  useEffect(() => {
    if (session) void navigate({ to: "/scan", replace: true });
  }, [session, navigate]);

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
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        toast.success("Welcome back");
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

  return (
    <div className="mx-auto flex min-h-[calc(100vh-8rem)] w-full max-w-md flex-col justify-center px-5 py-14">
      <Link to="/" className="animate-fade-up mb-8 flex items-center gap-2 text-muted-foreground">
        <span className="flex size-7 items-center justify-center rounded-md bg-primary text-primary-foreground">
          <ScanLine className="size-4" strokeWidth={2} />
        </span>
        <span className="text-sm">PureLabel</span>
      </Link>

      <h1 className="animate-blur-in text-2xl font-semibold tracking-tight sm:text-3xl">
        {mode === "signin" ? "Sign in" : "Create your account"}
      </h1>
      <p className="animate-fade-up mt-2 text-sm text-muted-foreground" style={{ animationDelay: "80ms" }}>
        {mode === "signin"
          ? "Pick up exactly where you left off — your profile and scans are waiting."
          : "Save your allergies, conditions and every product you scan."}
      </p>

      {sent ? (
        <div className="animate-pop-in mt-8 rounded-lg border border-border bg-card p-5 text-sm">
          <p className="font-medium">Check your inbox</p>
          <p className="mt-1 text-muted-foreground">
            We sent a confirmation link to {email}. Click it to activate your account, then sign in.
          </p>
          <Button
            variant="ghost"
            className="mt-3 -ml-2"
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
          <form onSubmit={submit} className="animate-fade-up mt-8 space-y-4" style={{ animationDelay: "140ms" }}>
            {mode === "signup" && (
              <div className="space-y-1.5">
                <Label htmlFor="name" className="text-xs text-muted-foreground">
                  Name
                </Label>
                <Input
                  id="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Rhythm"
                  className="h-11 border-0 border-b border-border bg-transparent px-0 shadow-none focus-visible:ring-0 focus-visible:border-primary rounded-none"
                />
              </div>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="email" className="text-xs text-muted-foreground">
                Email
              </Label>
              <Input
                id="email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@email.com"
                className="h-11 border-0 border-b border-border bg-transparent px-0 shadow-none focus-visible:ring-0 focus-visible:border-primary rounded-none"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="password" className="text-xs text-muted-foreground">
                Password
              </Label>
              <Input
                id="password"
                type="password"
                required
                minLength={6}
                autoComplete={mode === "signin" ? "current-password" : "new-password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 6 characters"
                className="h-11 border-0 border-b border-border bg-transparent px-0 shadow-none focus-visible:ring-0 focus-visible:border-primary rounded-none"
              />
            </div>

            <Button type="submit" disabled={busy} className="hover-press mt-2 h-11 w-full">
              {busy ? <Loader2 className="size-4 animate-spin" /> : <ArrowRight className="size-4" />}
              {mode === "signin" ? "Sign in" : "Create account"}
            </Button>
          </form>

          <div className="animate-fade-up my-6 flex items-center gap-3 text-xs text-muted-foreground" style={{ animationDelay: "220ms" }}>
            <span className="h-px flex-1 bg-border" /> or <span className="h-px flex-1 bg-border" />
          </div>

          <Button
            type="button"
            variant="outline"
            disabled={busy}
            onClick={google}
            className="animate-fade-up hover-press h-11 w-full gap-2.5 font-normal"
            style={{ animationDelay: "260ms" }}
          >
            <GoogleMark /> Continue with Google
          </Button>

          <p className="animate-fade-up mt-8 text-sm text-muted-foreground" style={{ animationDelay: "320ms" }}>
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
  );
}
