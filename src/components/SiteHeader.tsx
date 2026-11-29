import { Link, useNavigate } from "@tanstack/react-router";
import {
  BookOpen,
  FlaskConical,
  Home,
  LogOut,
  Receipt,
  Scale,
  ScanLine,
  Search,
  User,
  type LucideIcon,
} from "lucide-react";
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

const links: { to: string; label: string; icon: LucideIcon; exact?: boolean }[] = [
  { to: "/", label: "Home", icon: Home, exact: true },
  { to: "/scan", label: "Scan", icon: ScanLine },
  { to: "/cart-audit", label: "Cart Audit", icon: Receipt },
  { to: "/compare", label: "Compare", icon: Scale },
  { to: "/search", label: "Search products", icon: Search },
  { to: "/profile", label: "Health profile", icon: FlaskConical },
  { to: "/database", label: "Additive index", icon: BookOpen },
];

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
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-5">
        <Link to="/" className="group flex shrink-0 items-center gap-2.5">
          <Logo size={30} />
          <span className="font-display text-lg font-semibold tracking-tight transition-colors group-hover:text-primary">
            Pure<span className="text-primary">Label</span>
          </span>
        </Link>

        {/* Desktop: one tidy row — icon + label, the current page in a green pill */}
        <nav className="hidden items-center gap-0.5 lg:flex" aria-label="Main">
          {links.map((l) => (
            <Link
              key={l.to}
              to={l.to}
              activeOptions={{ exact: l.exact === true }}
              className="flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm whitespace-nowrap text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
              activeProps={{ className: "bg-primary/10 font-medium text-primary hover:bg-primary/10 hover:text-primary" }}
            >
              <l.icon className="size-4 shrink-0" />
              {l.label}
            </Link>
          ))}
        </nav>

        <div className="flex shrink-0 items-center border-l border-border pl-3">
          <AccountArea />
        </div>
      </div>

      {/* Smaller screens: the same menu as a scrollable row of chips */}
      <nav
        className="flex gap-1.5 overflow-x-auto px-5 pb-2.5 [scrollbar-width:none] lg:hidden [&::-webkit-scrollbar]:hidden"
        aria-label="Main"
      >
        {links.map((l) => (
          <Link
            key={l.to}
            to={l.to}
            activeOptions={{ exact: l.exact === true }}
            className="flex shrink-0 items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-[13px] whitespace-nowrap text-muted-foreground transition-colors"
            activeProps={{ className: "border-primary/40 bg-primary/10 font-medium text-primary" }}
          >
            <l.icon className="size-3.5 shrink-0" />
            {l.label}
          </Link>
        ))}
      </nav>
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
