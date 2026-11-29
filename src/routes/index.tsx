import { createFileRoute, Link } from "@tanstack/react-router";
import { AlertTriangle, Globe, HeartPulse, Leaf, Lock, Quote, ScanLine, ShieldAlert, Sparkles, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ScoreDial } from "@/components/ScoreDial";
import { Reveal } from "@/components/Reveal";
import { IntroLoader } from "@/components/IntroLoader";
import heroImage from "@/assets/hero-scan.jpg";
import { FLAGS, STEPS, TESTIMONIALS } from "@/lib/home-content";

export const Route = createFileRoute("/")({
  head: () => ({
    scripts: [
      {
        // Runs before first paint: if the intro already played this session
        // (or the visitor prefers reduced motion), mark <html> so CSS hides
        // the IntroLoader veil with no flash. `?intro=1` forces a replay.
        children:
          'try{var q=new URLSearchParams(location.search);if(!q.has("intro")&&(sessionStorage.getItem("purelabel.intro.v1")||window.matchMedia("(prefers-reduced-motion: reduce)").matches)){document.documentElement.classList.add("intro-seen")}}catch(e){}',
      },
    ],
    links: [{ rel: "preload", as: "image", href: heroImage }],
    meta: [
      { title: "PureLabel — scan groceries, see the real safety score" },
      {
        name: "description",
        content:
          "Scan any grocery barcode to flag chemical additives, toxic preservatives and adulterants, get a safety score, and see warnings matched to your allergies and health conditions.",
      },
      { property: "og:title", content: "PureLabel — scan groceries, see the real safety score" },
      {
        property: "og:description",
        content:
          "Barcode-to-verdict food safety analysis with personalised allergy, diabetes and celiac warnings.",
      },
    ],
  }),
  component: Index,
});


function Index() {
  return (
    <>
      <IntroLoader />
      <section className="border-b border-border">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-5 py-16 lg:grid-cols-2 lg:py-24">
          <div>
            <p className="animate-fade-up text-eyebrow text-muted-foreground">
              Ingredient safety intelligence
            </p>
            <h1
              className="animate-fade-up mt-4 text-4xl leading-[1.05] font-semibold sm:text-5xl lg:text-6xl"
              style={{ animationDelay: "80ms" }}
            >
              Know what is in the packet
              <span className="text-primary"> before</span> it reaches your kitchen.
            </h1>
            <p
              className="animate-fade-up mt-5 max-w-xl text-lg text-muted-foreground"
              style={{ animationDelay: "160ms" }}
            >
              PureLabel reads a grocery barcode, decodes the ingredient list, and flags chemical additives,
              toxic preservatives and known adulterants — then checks it all against your own allergies and
              medical conditions.
            </p>
            <div
              className="animate-fade-up mt-8 flex flex-wrap items-center gap-3"
              style={{ animationDelay: "240ms" }}
            >
              <Button asChild size="lg">
                <Link to="/scan">
                  <ScanLine className="size-4.5" /> Scan a product
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline">
                <Link to="/profile">Build your health profile</Link>
              </Button>
            </div>
            <ul className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-3">
              {[
                { icon: ScanLine, label: "On-device barcode scan" },
                { icon: ShieldAlert, label: "28+ additives tracked" },
                { icon: Globe, label: "Powered by Open Food Facts" },
                { icon: Lock, label: "Private — never leaves your phone" },
              ].map((s, i) => (
                <li
                  key={s.label}
                  className="animate-slide-in-left flex items-center gap-2 text-sm text-muted-foreground"
                  style={{ animationDelay: `${320 + i * 90}ms` }}
                >
                  <span className="flex size-7 items-center justify-center rounded-full border border-border bg-card/70 text-primary">
                    <s.icon className="size-3.5" strokeWidth={1.9} />
                  </span>
                  <span className="font-medium text-foreground/80">{s.label}</span>
                </li>
              ))}
            </ul>

          </div>

          <div className="animate-pop-in relative" style={{ animationDelay: "200ms" }}>
            <div className="relative overflow-hidden rounded-2xl border border-border shadow-[var(--shadow-lift)]">
              <img
                src={heroImage}
                alt="Grocery packages on a paper surface next to a phone scanning a label"
                width={1600}
                height={1200}
                fetchPriority="high"
                decoding="async"
                className="w-full object-cover"
              />
              
            </div>
            <Card className="absolute -bottom-6 -left-4 w-64 shadow-[var(--shadow-lift)] sm:left-6">
              <CardContent className="flex items-center gap-4 py-4">
                <ScoreDial score={38} band="poor" size={92} />
                <div>
                  <p className="text-sm font-medium">Instant verdict</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    4 flagged additives · 1 allergen match
                  </p>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      <div
        className="marquee-pause overflow-hidden border-b border-border bg-secondary/60 py-3 [content-visibility:auto] [contain:content]"
        aria-hidden="true"
      >
        <div className="animate-marquee flex w-max items-center gap-8 whitespace-nowrap">
          {[...FLAGS, ...FLAGS].map((f, i) => (
            <span key={i} className="flex items-center gap-2 text-sm text-muted-foreground">
              <ShieldAlert className={`size-3.5 ${f.tone === "high" ? "text-destructive" : "text-warn"}`} />
              {f.label}
            </span>
          ))}
        </div>
      </div>

      <section className="border-b border-border bg-card">
        <div className="mx-auto max-w-6xl px-5 py-16">
          <Reveal>
            <h2 className="max-w-2xl text-3xl font-semibold">From barcode to verdict in four seconds</h2>
          </Reveal>
          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((step, i) => (
              <Reveal
                key={step.title}
                delay={i * 110}
                className="hover-lift rounded-b-lg border-t-2 border-primary/25 pt-5"
              >
                <div className="flex items-center gap-2">
                  <step.icon className="size-4.5 text-primary" strokeWidth={1.8} />
                  <span className="font-mono text-xs text-muted-foreground">0{i + 1}</span>
                </div>
                <h3 className="mt-3 text-lg font-semibold">{step.title}</h3>
                <p className="mt-2 text-sm text-muted-foreground">{step.body}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="border-b border-border">
        <div className="mx-auto grid max-w-6xl gap-12 px-5 py-16 lg:grid-cols-2">
          <Reveal>
            <p className="text-eyebrow text-muted-foreground">What we look for</p>
            <h2 className="mt-3 text-3xl font-semibold">The ingredients labels hide behind code numbers</h2>
            <p className="mt-4 text-muted-foreground">
              E-numbers, curing salts, azo dyes, banned flour treatments and illegal adulterants like Sudan
              dye or melamine. Each one carries a documented concern, a risk weight, and a plain-English
              explanation.
            </p>
            <Button asChild variant="outline" className="mt-6">
              <Link to="/database">Browse the additive index</Link>
            </Button>
          </Reveal>
          <ul className="space-y-3">
            {FLAGS.map((f, i) => (
              <Reveal
                as="li"
                key={f.label}
                delay={i * 100}
                className={`hover-lift flex items-start gap-3 rounded-lg border p-4 ${
                  f.tone === "high" ? "border-destructive/40 bg-destructive/6" : "border-warn/50 bg-warn/10"
                }`}
              >
                <ShieldAlert
                  className={`mt-0.5 size-4.5 shrink-0 ${f.tone === "high" ? "text-destructive" : "text-warn"}`}
                />
                <div>
                  <p className="font-medium">{f.label}</p>
                  <p className="text-sm text-muted-foreground">{f.note}</p>
                </div>
              </Reveal>
            ))}
          </ul>
        </div>
      </section>

      <section className="border-b border-border bg-card">
        <div className="mx-auto max-w-6xl px-5 py-16">
          <Reveal>
            <p className="text-eyebrow text-muted-foreground">Stories from the kitchen</p>
            <h2 className="mt-3 max-w-2xl text-3xl font-semibold">
              People who stopped guessing and started reading
            </h2>
            <p className="mt-4 max-w-xl text-muted-foreground">
              Real shoppers who used PureLabel to cut hidden additives, dodge allergens, and feel safer
              about what they bring home.
            </p>
          </Reveal>

          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {TESTIMONIALS.map((t, i) => (
              <Reveal
                key={t.name}
                delay={i * 120}
                className="hover-lift relative flex flex-col rounded-xl border border-border bg-background p-6 shadow-[var(--shadow-lift)]"
              >
                <Quote className="absolute right-5 top-5 size-8 text-primary/15" strokeWidth={1.4} />
                <div className="flex items-center gap-1 text-warn">
                  {Array.from({ length: 5 }).map((_, s) => (
                    <Star key={s} className="size-3.5 fill-current" strokeWidth={0} />
                  ))}
                </div>
                <p className="mt-4 flex-1 text-sm leading-relaxed text-foreground/90">
                  &ldquo;{t.quote}&rdquo;
                </p>
                <div className="mt-5 flex items-center gap-3 border-t border-border pt-4">
                  <span className="flex size-10 items-center justify-center rounded-full bg-primary/12 text-sm font-semibold text-primary">
                    {t.initials}
                  </span>
                  <div>
                    <p className="text-sm font-medium">{t.name}</p>
                    <p className="text-xs text-muted-foreground">{t.meta}</p>
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section>
        <div className="mx-auto max-w-6xl px-5 py-16">
          <Reveal className="rounded-2xl border border-border bg-grid-paper px-6 py-14 text-center">
            <Leaf className="animate-float-soft mx-auto size-6 text-primary" strokeWidth={1.6} />
            <h2 className="mx-auto mt-4 max-w-2xl text-3xl font-semibold">
              Safe grocery shopping, one scan at a time
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-muted-foreground">
              Set up your profile once — allergies, diet and conditions — and every future scan answers a
              single question: can I eat this?
            </p>
            <Button asChild size="lg" className="mt-7">
              <Link to="/scan">Start scanning</Link>
            </Button>
          </Reveal>
        </div>
      </section>
    </>
  );
}
