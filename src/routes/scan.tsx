import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { History, Loader2, Search, ShieldCheck, Smartphone, UserCog } from "lucide-react";
import { BarcodeScanner } from "@/components/BarcodeScanner";
import { PhoneScanPanel, PhoneScanSender } from "@/components/PhoneScan";
import { ProductReport } from "@/components/ProductReport";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { fetchProduct, ProductNotFound } from "@/lib/openfoodfacts";
import { suggestAlternatives } from "@/lib/alternatives";
import { profileIsEmpty, useProfile } from "@/lib/profile";
import { useAuth } from "@/lib/auth";
import { fetchScanHistory, recordScan } from "@/lib/cloud-sync";

export const Route = createFileRoute("/scan")({
  validateSearch: (search: Record<string, unknown>): { code?: string; join?: string } => {
    const raw = search["code"];
    const code = raw === undefined || raw === null ? "" : String(raw).replace(/[^0-9]/g, "");
    const rawJoin = search["join"];
    const join = rawJoin === undefined || rawJoin === null ? "" : String(rawJoin);
    return {
      ...(code ? { code } : {}),
      ...(/^[a-zA-Z0-9-]{8,64}$/.test(join) ? { join } : {}),
    };
  },


  head: () => ({
    meta: [
      { title: "Scan a barcode — PureLabel ingredient safety check" },
      {
        name: "description",
        content:
          "Scan any grocery barcode with your camera to get an instant safety score, flagged additives and personalised allergy warnings.",
      },
      { property: "og:title", content: "Scan a barcode — PureLabel" },
      {
        property: "og:description",
        content: "Instant additive, preservative and allergen analysis from your phone camera.",
      },
    ],
  }),
  component: ScanPage,
});

const SAMPLES = [
  { code: "3017620422003", label: "Nutella" },
  { code: "5449000000996", label: "Coca-Cola" },
  { code: "8901058000108", label: "Maggi noodles" },
  { code: "737628064502", label: "Pad Thai kit" },
];

function ScanPage() {
  const { code, join } = Route.useSearch();
  // Opened from the desktop's QR code: this device is the camera.
  if (join) return <PhoneScanSender sessionId={join} />;
  return <ScanPageMain code={code} />;
}

function ScanPageMain({ code }: { code: string | undefined }) {
  const [barcode, setBarcode] = useState<string>(code ? String(code) : "");
  const [input, setInput] = useState("");

  useEffect(() => {
    if (code) setBarcode(String(code));
  }, [code]);

  const { profile } = useProfile();
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const historyQuery = useQuery({
    queryKey: ["scan-history", user?.id],
    queryFn: () => fetchScanHistory(),
    enabled: !!user,
  });

  const productQuery = useQuery({
    queryKey: ["product", barcode],
    queryFn: () => fetchProduct(barcode),
    enabled: barcode.length >= 6,
    retry: false,
  });

  const altQuery = useQuery({
    queryKey: ["alternatives", productQuery.data?.barcode, profile],
    queryFn: () => suggestAlternatives(productQuery.data!, profile),
    enabled: !!productQuery.data,
    retry: false,
  });

  const product = productQuery.data;
  useEffect(() => {
    if (!user || !product) return;
    void recordScan({
      code: product.barcode,
      product_name: product.name ?? "",
      brand: product.brand ?? "",
      image_url: product.imageUrl ?? null,
      score: null,
      flags: null,
    }).then(() => queryClient.invalidateQueries({ queryKey: ["scan-history", user.id] }));
  }, [user, product, queryClient]);

  function submit(value: string) {
    const code = value.replace(/\s/g, "");
    if (code.length >= 6) setBarcode(code);
  }

  return (
    <div className="mx-auto max-w-6xl px-5 py-10">
      <p className="animate-fade-up text-eyebrow text-muted-foreground">Scanner</p>
      <h1 className="animate-blur-in mt-2 text-3xl font-semibold sm:text-4xl" style={{ animationDelay: "80ms" }}>
        Check what is really in the pack
      </h1>
      <p className="animate-fade-up mt-3 max-w-2xl text-muted-foreground" style={{ animationDelay: "160ms" }}>
        Scan the barcode, or type it in if the camera is not available. We match every ingredient against the
        additive and adulterant database, then against your own health profile.
      </p>

      <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,420px)_1fr]">
        <div className="space-y-4">
          <Card className="animate-pop-in" style={{ animationDelay: "220ms" }}>
            <CardHeader>
              <CardTitle className="text-base">Camera scanner</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <BarcodeScanner onDetected={(code) => setBarcode(code)} />
              <form
                className="flex gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  submit(input);
                }}
              >
                <Input
                  value={input}
                  inputMode="numeric"
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Enter barcode digits"
                  aria-label="Barcode number"
                />
                <Button type="submit" variant="secondary" className="hover-press hover-wiggle">
                  <Search className="size-4" /> Look up
                </Button>
              </form>
              <div className="flex flex-wrap gap-2">
                {SAMPLES.map((s) => (
                  <button
                    key={s.code}
                    onClick={() => setBarcode(s.code)}
                    className="hover-press rounded-md border border-border px-2.5 py-1 text-xs text-muted-foreground hover:border-primary hover:text-foreground"
                  >
                    Try {s.label}
                  </button>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card className="animate-fade-up" style={{ animationDelay: "280ms" }}>
            <CardHeader className="flex-row items-center gap-2 space-y-0">
              <Smartphone className="size-4 text-muted-foreground" />
              <CardTitle className="text-base">Use your phone's camera</CardTitle>
            </CardHeader>
            <CardContent>
              <PhoneScanPanel onBarcode={(c) => setBarcode(c)} />
            </CardContent>
          </Card>

          <Card
            className={`animate-fade-up ${profileIsEmpty(profile) ? "border-accent/50 bg-accent/10" : ""}`}
            style={{ animationDelay: "320ms" }}
          >
            <CardContent className="flex items-start gap-3 py-5">
              {profileIsEmpty(profile) ? (
                <>
                  <UserCog className="mt-0.5 size-5 shrink-0 text-accent-foreground" />
                  <div>
                    <p className="font-medium">No health profile yet</p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      Add allergies, diets and conditions to get personalised warnings on every scan.
                    </p>
                    <Button asChild size="sm" variant="outline" className="mt-3">
                      <Link to="/profile">Set up profile</Link>
                    </Button>
                  </div>
                </>
              ) : (
                <>
                  <ShieldCheck className="mt-0.5 size-5 shrink-0 text-safe" />
                  <div>
                    <p className="font-medium">Personalised checks active</p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {profile.allergies.length} allergies · {profile.conditions.length} conditions ·{" "}
                      {profile.diets.length} diet rules
                    </p>
                    <Button asChild size="sm" variant="ghost" className="mt-2 -ml-2">
                      <Link to="/profile">Edit profile</Link>
                    </Button>
                  </div>
                </>
              )}
            </CardContent>
          </Card>

          {user && (historyQuery.data?.length ?? 0) > 0 && (
            <Card className="animate-fade-up" style={{ animationDelay: "380ms" }}>
              <CardHeader className="flex-row items-center gap-2 space-y-0">
                <History className="size-4 text-muted-foreground" />
                <CardTitle className="text-base">Continue where you left off</CardTitle>
              </CardHeader>
              <CardContent className="space-y-1">
                {historyQuery.data!.map((h) => (
                  <button
                    key={h.code}
                    onClick={() => setBarcode(h.code)}
                    className="hover-press flex w-full items-center gap-3 rounded-md px-2 py-2 text-left hover:bg-secondary"
                  >
                    {h.image_url ? (
                      <img src={h.image_url} alt="" className="size-8 rounded object-cover" loading="lazy" />
                    ) : (
                      <span className="size-8 rounded bg-secondary" />
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm">{h.product_name || h.code}</span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {h.brand || h.code}
                      </span>
                    </span>
                  </button>
                ))}
              </CardContent>
            </Card>
          )}
        </div>

        <div>
          {!barcode && (
            <div className="animate-fade-up flex h-full min-h-64 flex-col items-center justify-center rounded-xl border border-dashed border-border bg-grid-paper p-10 text-center" style={{ animationDelay: "260ms" }}>
              <p className="max-w-sm text-sm text-muted-foreground">
                Your safety report will appear here: overall score, flagged chemicals, personal alerts and
                cleaner swaps.
              </p>
            </div>
          )}

          {productQuery.isPending && barcode && (
            <div className="animate-shimmer animate-fade-up flex items-center gap-2 rounded-xl border border-border p-6 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin" /> Analysing barcode {barcode}…
            </div>
          )}

          {productQuery.isError && (
            <Card className="animate-pop-in border-warn/50 bg-warn/10">
              <CardContent className="py-6">
                <p className="font-medium">
                  {productQuery.error instanceof ProductNotFound
                    ? `Barcode ${barcode} is not in the database yet`
                    : "We could not reach the food database"}
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Try another product, or re-enter the digits printed under the barcode.
                </p>
                <Button className="mt-4" variant="outline" onClick={() => productQuery.refetch()}>
                  Retry lookup
                </Button>
              </CardContent>
            </Card>
          )}

          {productQuery.data && (
            <ProductReport product={productQuery.data} profile={profile} alternatives={altQuery.data} alternativesLoading={altQuery.isFetching} />
          )}
        </div>
      </div>
    </div>
  );
}
