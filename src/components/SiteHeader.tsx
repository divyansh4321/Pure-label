import { Link, useNavigate } from "@tanstack/react-router";
import { LogOut, ScanLine, User } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { displayNameOf, useAuth } from "@/lib/auth";
import { useAuthOverlay } from "@/components/AuthCanOverlay";
import { Logo } from "@/components/Logo";

const links = [
  { to: "/scan", label: "Scan" },
  { to: "/cart-audit", label: "Cart Audit" },
  { to: "/compare", label: "Compare" },
  { to: "/search", label: "Search products" },
  { to: "/profile", label: "Health profile" },
  { to: "/database", label: "Additive index" },
] as const;

function AccountArea() {
  const { user, loading, signOut } = useAuth();
  const { openAuth } = useAuthOverlay();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  if (loading) return <div className="h-9 w-24 animate-shimmer rounded-md bg-secondary" />;

  if (!user) {
    return (
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => openAuth("signin")}
          className="underline-sweep hidden px-2 py-2 text-sm text-muted-foreground transition-colors hover:text-foreground sm:block"
        >
          Sign in
        </button>
        <Button
          size="sm"
          variant="outline"
          className="hover-press rounded-full font-normal"
          onClick={() => openAuth("signup")}
        >
          Create account
        </Button>
      </div>
    );
  }

  const label = displayNameOf(user);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="sm" className="hover-press gap-2 rounded-full pl-1.5 font-normal">
          <span className="flex size-6 items-center justify-center rounded-full bg-primary/15 text-[11px] font-medium uppercase text-primary">
            {label.slice(0, 1)}
          </span>
          <span className="hidden max-w-28 truncate sm:block">{label}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel className="truncate text-xs font-normal text-muted-foreground">
          {user.email}
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link to="/profile">
            <User className="size-4" /> Health profile
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link to="/scan">
            <ScanLine className="size-4" /> Continue scanning
          </Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onClick={async () => {
            /* The Coke can rolls away across the bottom — goodbye. */
            window.dispatchEvent(new Event("purelabel:signout"));
            await queryClient.cancelQueries();
            queryClient.clear();
            await signOut();
            void navigate({ to: "/auth", replace: true });
          }}
        >
          <LogOut className="size-4" /> Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-5">
        <Link to="/" className="group flex items-center gap-2.5">
          <Logo size={32} />
          <span className="font-display text-lg font-semibold tracking-tight transition-colors group-hover:text-primary">
            Pure<span className="text-primary">Label</span>
          </span>
        </Link>

        <nav className="hidden items-center gap-1 md:flex">
          {links.map((l, i) => (
            <Link
              key={l.to}
              to={l.to}
              style={{ animationDelay: `${i * 70}ms` }}
              className="animate-fade-up underline-sweep rounded-md px-3 py-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
              activeProps={{ className: "bg-secondary text-foreground" }}
            >
              {l.label}
            </Link>
          ))}
        </nav>

        <AccountArea />
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="border-t border-border">
      <div className="mx-auto flex max-w-6xl flex-col gap-2 px-5 py-8 text-sm text-muted-foreground md:flex-row md:items-center md:justify-between">
        <p>PureLabel — ingredient safety intelligence for everyday groceries.</p>
        <p className="text-xs">
          Product data from Open Food Facts. Educational information, not medical advice.
        </p>
      </div>
    </footer>
  );
}
