import { useMemo, useState } from "react";
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Copy,
  ExternalLink,
  Info,
  Keyboard,
  Loader2,
  Radar,
  ShieldAlert,
  XCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { ProductData } from "@/lib/analysis";
import {
  analyzePackaging,
  checkRecalls,
  compareWeights,
  computeRadarResult,
  fetchGoldenMaster,
  PackagingAnalysisError,
  type PackagingAnalysis,
  type RadarResult,
} from "@/lib/counterfeitRadar";
import { FSSAI_STATE_CODES, validateFssaiNumber } from "@/utils/fssaiValidator";

const STATUS_ICON = {
  pass: <CheckCircle2 className="size-4.5 shrink-0 text-safe" />,
  warn: <AlertTriangle className="size-4.5 shrink-0 text-warn" />,
  fail: <XCircle className="size-4.5 shrink-0 text-destructive" />,
  unknown: <Info className="size-4.5 shrink-0 text-muted-foreground" />,
} as const;

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Could not read that photo"));
    reader.readAsDataURL(file);
  });
}

function PhotoPicker({
  label,
  preview,
  onPick,
}: {
  label: string;
  preview: string | null;
  onPick: (dataUrl: string | null) => void;
}) {
  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      <div className="flex items-center gap-3">
        {preview ? (
          <img src={preview} alt={label} className="size-16 rounded-lg border border-border object-cover" />
        ) : (
          <div className="flex size-16 items-center justify-center rounded-lg border border-dashed border-border bg-secondary">
            <Camera className="size-5 text-muted-foreground" />
          </div>
        )}
        <Input
          type="file"
          accept="image/*"
          capture="environment"
          className="max-w-56"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            onPick(file ? await fileToDataUrl(file) : null);
          }}
        />
      </div>
    </div>
  );
}

/**
 * Counterfeit & Safety Radar — rendered inside ProductReport, so it shows
 * on both /scan and /product/$code. Works logged-out: manual FSSAI checks
 * are fully client-side; recall checks use public Supabase reads + openFDA.
 */
export function RadarCard({ product }: { product: ProductData }) {
  const [fssaiInput, setFssaiInput] = useState("");
  const [batchInput, setBatchInput] = useState("");
  const [stateInput, setStateInput] = useState("");
  const [frontPhoto, setFrontPhoto] = useState<string | null>(null);
  const [backPhoto, setBackPhoto] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<PackagingAnalysis | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [running, setRunning] = useState<"manual" | "photo" | null>(null);
  const [result, setResult] = useState<RadarResult | null>(null);
  const [copied, setCopied] = useState(false);

  const liveFssai = useMemo(
    () => (fssaiInput.replace(/\D/g, "").length >= 4 ? validateFssaiNumber(fssaiInput, stateInput || null) : null),
    [fssaiInput, stateInput],
  );

  async function runChecks(opts: {
    fssaiNumber: string | null;
    manufacturerState: string | null;
    batch: string;
    visualScore: number | null;
    visualDetail: string | null;
    printedWeight: string | null;
  }) {
    const recalls = await checkRecalls(product.brand, opts.batch);
    const golden = await fetchGoldenMaster(product.barcode);
    const weight = golden
      ? compareWeights(opts.printedWeight ?? product.quantity, golden.official_weight, `the golden master for ${golden.brand_name}`)
      : compareWeights(opts.printedWeight, product.quantity, "Open Food Facts");
    return computeRadarResult({
      fssaiNumber: opts.fssaiNumber,
      manufacturerState: opts.manufacturerState,
      weight:
        opts.printedWeight || golden
          ? weight
          : { status: "unknown", detail: "No printed weight or golden-master reference yet — run a Photo Scan or add a golden master for this barcode." },
      visualScore: opts.visualScore,
      visualDetail: opts.visualDetail,
      recalls,
    });
  }

  async function runManual() {
    setRunning("manual");
    try {
      const res = await runChecks({
        fssaiNumber: fssaiInput.trim() || null,
        manufacturerState: stateInput || null,
        batch: batchInput,
        visualScore: analysis?.ai_visual_score ?? null,
        visualDetail: analysis
          ? `AI visual score ${analysis.ai_visual_score}/100 from your earlier photo scan.`
          : null,
        printedWeight: analysis?.net_weight ?? null,
      });
      setResult(res);
    } finally {
      setRunning(null);
    }
  }

  async function runPhoto() {
    setRunning("photo");
    setPhotoError(null);
    try {
      const a = await analyzePackaging({
        frontImageBase64: frontPhoto,
        backImageBase64: backPhoto,
        barcode: product.barcode,
        offWeight: product.quantity || null,
        offBrand: product.brand || null,
        offProductName: product.name || null,
      });
      setAnalysis(a);
      if (a.fssai_numbers[0]) setFssaiInput(a.fssai_numbers[0]);
      if (a.batch_number) setBatchInput(a.batch_number);
      if (a.manufacturer_state) setStateInput(a.manufacturer_state);
      const findings = [
        ...a.forensic_findings,
        ...a.typos.map((t) => `Possible typo: "${t.text}"${t.suggestion ? ` → "${t.suggestion}"` : ""}`),
        ...a.ink_findings.map((i) => `Ink: ${i.type} — ${i.detail}`),
      ];
      const res = await runChecks({
        fssaiNumber: a.fssai_numbers[0] ?? null,
        manufacturerState: a.manufacturer_state,
        batch: a.batch_number ?? "",
        visualScore: a.ai_visual_score,
        visualDetail: findings.length > 0 ? findings.join(" ") : `AI visual score ${a.ai_visual_score}/100 — no print or ink issues found.`,
        printedWeight: a.net_weight,
      });
      // Prefer the edge function's own weight comparison when it returned one.
      if (a.weight_comparison) {
        const idx = res.checks.findIndex((c) => c.key === "barcodeWeight");
        if (idx >= 0) {
          res.checks[idx] = {
            ...res.checks[idx]!,
            status: a.weight_comparison.status === "match" ? "pass" : a.weight_comparison.status === "mismatch" ? "fail" : "unknown",
            points: a.weight_comparison.status === "match" ? res.checks[idx]!.maxPoints : 0,
            detail: a.weight_comparison.detail,
          };
        }
      }
      setResult(res);
    } catch (e) {
      setPhotoError(
        e instanceof PackagingAnalysisError
          ? e.message
          : "Photo scan failed unexpectedly. Manual Check still works below.",
      );
    } finally {
      setRunning(null);
    }
  }

  async function verifyOnFoscos() {
    const number = (result?.fssai?.number || fssaiInput).replace(/\D/g, "");
    if (number.length === 14) {
      try {
        await navigator.clipboard.writeText(number);
        setCopied(true);
        setTimeout(() => setCopied(false), 3000);
      } catch {
        /* clipboard unavailable — the number is shown on screen to type in */
      }
    }
    window.open("https://foscos.fssai.gov.in/", "_blank", "noopener,noreferrer");
  }

  const scoreBand = result ? (result.score >= 75 ? "Likely genuine" : result.score >= 45 ? "Check carefully" : "High counterfeit risk") : null;
  const foscosNumber = (result?.fssai?.number || fssaiInput).replace(/\D/g, "");

  return (
    <Card className="content-auto animate-fade-up" style={{ animationDelay: "260ms" }}>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Radar className="size-4.5 text-primary" />
          Counterfeit &amp; Safety Radar
        </CardTitle>
        <p className="text-sm text-muted-foreground">
          Is this pack genuine? Cross-checks the FSSAI licence, live recalls, pack weight and print
          forensics — no account needed.
        </p>
      </CardHeader>
      <CardContent className="space-y-5">
        <Tabs defaultValue="photo">
          <TabsList>
            <TabsTrigger value="photo">
              <Camera className="mr-1.5 size-4" /> Photo Scan (AI OCR)
            </TabsTrigger>
            <TabsTrigger value="manual">
              <Keyboard className="mr-1.5 size-4" /> Manual Check
            </TabsTrigger>
          </TabsList>

          <TabsContent value="photo" className="space-y-4 pt-2">
            <div className="grid gap-4 sm:grid-cols-2">
              <PhotoPicker label="Front of packet" preview={frontPhoto} onPick={setFrontPhoto} />
              <PhotoPicker label="Back of packet (FSSAI, batch, dates)" preview={backPhoto} onPick={setBackPhoto} />
            </div>
            <Button onClick={runPhoto} disabled={running !== null || (!frontPhoto && !backPhoto)}>
              {running === "photo" ? <Loader2 className="mr-2 size-4 animate-spin" /> : <Radar className="mr-2 size-4" />}
              Run packaging forensics
            </Button>
            {photoError && (
              <p className="flex items-start gap-2 rounded-lg border border-warn/50 bg-warn/12 p-3 text-sm">
                <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warn" /> {photoError}
              </p>
            )}
            {analysis && (
              <div className="space-y-2 rounded-lg border border-border bg-secondary p-4 text-sm">
                <p className="font-medium">Extracted from your photos (AI visual score: {analysis.ai_visual_score}/100)</p>
                <ul className="grid gap-1 text-muted-foreground sm:grid-cols-2">
                  <li>Brand: {analysis.brand_name || "—"}</li>
                  <li>FSSAI: {analysis.fssai_numbers.join(", ") || "—"}</li>
                  <li>Batch: {analysis.batch_number || "—"}</li>
                  <li>Net weight: {analysis.net_weight || "—"}</li>
                  <li>Mfg: {analysis.mfg_date || "—"} · Exp: {analysis.exp_date || "—"}</li>
                  <li>Manufacturer state: {analysis.manufacturer_state || "—"}</li>
                </ul>
                {analysis.forensic_findings.length > 0 && (
                  <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
                    {analysis.forensic_findings.map((f, i) => (
                      <li key={i}>{f}</li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </TabsContent>

          <TabsContent value="manual" className="space-y-4 pt-2">
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-2">
                <Label htmlFor="radar-fssai">FSSAI licence number (14 digits)</Label>
                <Input
                  id="radar-fssai"
                  inputMode="numeric"
                  maxLength={17}
                  placeholder="e.g. 12416000100001"
                  value={fssaiInput}
                  onChange={(e) => setFssaiInput(e.target.value)}
                />
                {liveFssai && fssaiInput.replace(/\D/g, "").length === 14 && (
                  <p className={`text-xs ${liveFssai.valid && liveFssai.stateMatchesManufacturer !== false ? "text-muted-foreground" : "text-destructive"}`}>
                    {liveFssai.valid
                      ? `${liveFssai.licenceKind === "central" ? "Central" : "State"} licence · ${liveFssai.stateName} (${liveFssai.stateCode}) · registered ${liveFssai.registrationYear}${liveFssai.stateMatchesManufacturer === false ? " — but state does NOT match the manufacturer state below." : ""}`
                      : liveFssai.errors.join(" ")}
                  </p>
                )}
              </div>
              <div className="space-y-2">
                <Label htmlFor="radar-batch">Batch / lot number</Label>
                <Input
                  id="radar-batch"
                  placeholder="Printed near the expiry date"
                  value={batchInput}
                  onChange={(e) => setBatchInput(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="radar-state">Manufacturer state (printed on pack)</Label>
                <select
                  id="radar-state"
                  value={stateInput}
                  onChange={(e) => setStateInput(e.target.value)}
                  className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm focus:outline-none focus:ring-1 focus:ring-ring"
                >
                  <option value="">Select state…</option>
                  {Object.entries(FSSAI_STATE_CODES).map(([code, name]) => (
                    <option key={code} value={name}>
                      {name} ({code})
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <Button onClick={runManual} disabled={running !== null}>
              {running === "manual" ? <Loader2 className="mr-2 size-4 animate-spin" /> : <Radar className="mr-2 size-4" />}
              Run manual check
            </Button>
          </TabsContent>
        </Tabs>

        {result && (
          <div className="space-y-4 border-t border-border pt-5">
            <div className="flex flex-wrap items-center gap-5">
              <div>
                <p className="text-eyebrow text-muted-foreground">Authenticity Confidence Score</p>
                <p className="font-display text-5xl font-semibold tabular-nums">
                  {result.score}
                  <span className="text-xl text-muted-foreground"> / 100</span>
                </p>
                <Badge variant={result.score >= 75 ? "secondary" : result.score >= 45 ? "outline" : "destructive"}>{scoreBand}</Badge>
              </div>
              <div className="min-w-56 flex-1 space-y-3">
                {result.checks.map((check) => (
                  <div key={check.key} className="flex items-start gap-2.5">
                    {STATUS_ICON[check.status]}
                    <div className="min-w-0">
                      <p className="text-sm font-medium">
                        {check.label}{" "}
                        <span className="text-xs font-normal text-muted-foreground">
                          {check.status === "unknown" ? "· not scored" : `· ${check.points}/${check.maxPoints}`}
                        </span>
                      </p>
                      <p className="text-sm text-muted-foreground">{check.detail}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {result.recalls.hits.length > 0 && (
              <div className="space-y-2 rounded-lg border border-destructive/45 bg-destructive/6 p-4">
                <p className="flex items-center gap-2 font-medium">
                  <ShieldAlert className="size-4.5 text-destructive" /> Live recall hits — do not consume
                </p>
                {result.recalls.hits.map((hit, i) => (
                  <div key={i} className="text-sm">
                    <p className="font-medium">
                      {hit.brand} — {hit.product} {hit.batch ? `(batch ${hit.batch})` : ""}
                    </p>
                    <p className="text-muted-foreground">
                      {hit.reason} · {hit.authority}
                      {hit.date ? ` · ${hit.date}` : ""}
                      {hit.url ? (
                        <>
                          {" · "}
                          <a href={hit.url} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">
                            Source <ExternalLink className="inline size-3" />
                          </a>
                        </>
                      ) : null}
                    </p>
                  </div>
                ))}
              </div>
            )}

            {result.recalls.notes.map((note) => (
              <p key={note} className="text-xs text-muted-foreground">
                {note}
              </p>
            ))}

            <div className="flex flex-wrap items-center gap-3">
              <Button variant="outline" onClick={verifyOnFoscos} disabled={foscosNumber.length !== 14}>
                <ExternalLink className="mr-2 size-4" />
                Verify Live on FoSCoS
              </Button>
              {foscosNumber.length === 14 ? (
                <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  {copied ? (
                    <>
                      <Copy className="size-3.5" /> {foscosNumber} copied — paste it into FoSCoS licence search.
                    </>
                  ) : (
                    <>Copies {foscosNumber} and opens foscos.fssai.gov.in in a new tab.</>
                  )}
                </p>
              ) : (
                <p className="text-xs text-muted-foreground">Add a 14-digit FSSAI number to enable the live FoSCoS check.</p>
              )}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
