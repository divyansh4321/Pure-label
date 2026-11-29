import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useLocation,
  useRouter,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { IntroLoader } from "@/components/IntroLoader";
import { AuthOverlayProvider } from "@/components/AuthCanOverlay";
import { SignOutCan } from "@/components/SignOutCan";
import { SiteFooter, SiteHeader } from "@/components/SiteHeader";
import { Toaster } from "@/components/ui/sonner";
import { AuthProvider } from "@/lib/auth";

function NotFoundComponent() {
  return (
    <div className="flex min-h-[62vh] items-center justify-center px-4 py-16">
      <div className="max-w-md text-center">
        {/* An empty, torn packet lying where it fell. */}
        <div className="packet-float mx-auto w-[168px]" aria-hidden="true">
          <svg viewBox="0 0 200 252" className="w-full drop-shadow-[0_16px_14px_rgba(60,50,20,0.20)]">
            {/* top half of the packet, torn along the middle */}
            <path
              d="M28 14 H172 L176 118 L158 108 L140 122 L118 110 L98 124 L76 111 L56 121 L38 109 L24 118 Z"
              fill="#fffef9"
              stroke="#d8d2c0"
              strokeWidth="2"
            />
            <path d="M28 14 H172 L173.5 52 H26.5 Z" fill="oklch(0.42 0.09 152)" />
            <text x="100" y="40" textAnchor="middle" fontFamily="monospace" fontSize="12" letterSpacing="3" fill="#fffef9">
              PURELABEL
            </text>
            <text x="100" y="82" textAnchor="middle" fontFamily="monospace" fontSize="10" letterSpacing="2" fill="#a8a08a">
              CONTENTS:
            </text>
            <text x="100" y="100" textAnchor="middle" fontFamily="monospace" fontSize="10" letterSpacing="2" fill="#a8a08a">
              NONE
            </text>
            {/* bottom half, slipped and twisted */}
            <g transform="rotate(4 100 185) translate(2 12)">
              <path
                d="M38 122 L56 134 L76 124 L98 137 L118 123 L140 135 L158 121 L176 131 L172 232 Q100 244 28 232 Z"
                fill="#f7f4e8"
                stroke="#d8d2c0"
                strokeWidth="2"
              />
              <rect x="66" y="152" width="68" height="52" rx="6" fill="none" stroke="#c9c2ab" strokeWidth="2" strokeDasharray="5 5" />
              <text x="100" y="184" textAnchor="middle" fontFamily="monospace" fontSize="11" letterSpacing="2" fill="#a8a08a">
                EMPTY
              </text>
            </g>
            {/* crumbs */}
            <path d="M52 246 l6 -5 l2 7 z" fill="#d8d2c0" />
            <path d="M142 248 l7 -4 l1 7 z" fill="#d8d2c0" />
          </svg>
        </div>
        <h1 className="mt-6 font-display text-3xl font-semibold text-foreground">
          This packet doesn&rsquo;t exist.
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you&rsquo;re looking for isn&rsquo;t on this shelf — it may have been moved, or the
          address was mistyped.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
          <Link
            to="/scan"
            className="inline-flex items-center justify-center rounded-md border border-border px-4 py-2 text-sm font-medium transition-colors hover:border-primary hover:text-primary"
          >
            Scan a packet
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: { error: unknown; reset: () => void }) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "PureLabel — grocery ingredient safety scanner" },
      {
        name: "description",
        content:
          "Scan grocery barcodes to flag additives, preservatives and adulterants, with warnings personalised to your allergies and health conditions.",
      },
      { property: "og:title", content: "PureLabel — grocery ingredient safety scanner" },
      {
        property: "og:description",
        content: "Barcode-to-verdict food safety analysis with personalised health warnings.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@500;600;700&family=DM+Sans:ital,opsz,wght@0,9..40,400..600;1,9..40,400&family=IBM+Plex+Mono:wght@400;500&display=swap",
      },
      { rel: "icon", href: "/favicon.svg", type: "image/svg+xml" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const pathname = useLocation({ select: (l) => l.pathname });

  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <AuthOverlayProvider>
          {/* The intro veil lives outside the page-transition wrapper: the
              wrapper's transform would otherwise become the veil's fixed
              positioning context and break its layout. */}
          {pathname === "/" && <IntroLoader />}
          <div className="flex min-h-screen flex-col">
            <SiteHeader />
            <main className="flex-1">
              {/* Keyed by pathname so every navigation remounts the wrapper
                  and replays the page-opening animation. Header and footer
                  stay outside it and remain perfectly still. */}
              {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
              <div key={pathname} className="animate-page-in">
                <Outlet />
              </div>
            </main>
            <SiteFooter />
          </div>
        </AuthOverlayProvider>
      </AuthProvider>
      <Toaster />
      <SignOutCan />
    </QueryClientProvider>
  );
}
