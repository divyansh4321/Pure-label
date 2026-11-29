import { useEffect, useRef, useState } from "react";
import QRCode from "react-qr-code";
import { CheckCircle2, MonitorSmartphone, RefreshCw, ScanLine, Search } from "lucide-react";
import { BarcodeScanner } from "@/components/BarcodeScanner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { createScanSessionId, joinRemoteScan, type RemoteScanPeers } from "@/lib/remoteScan";

/**
 * Desktop side: "Use your phone's camera."
 * Shows a QR code for this scan session and listens on the
 * session's realtime channel; when the phone sends a barcode it
 * is handed to onBarcode exactly like a local scan.
 */
export function PhoneScanPanel({ onBarcode }: { onBarcode: (code: string) => void }) {
  const [sessionId, setSessionId] = useState<string>(() => createScanSessionId());
  const [origin, setOrigin] = useState("");
  const [peers, setPeers] = useState<RemoteScanPeers>({ desktop: false, phone: false });
  const [received, setReceived] = useState<string | null>(null);
  const onBarcodeRef = useRef(onBarcode);
  onBarcodeRef.current = onBarcode;

  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  useEffect(() => {
    setPeers({ desktop: false, phone: false });
    setReceived(null);
    const link = joinRemoteScan(sessionId, "desktop", {
      onPeers: setPeers,
      onBarcode: (code) => {
        setReceived(code);
        onBarcodeRef.current(code);
      },
    });
    return () => link.leave();
  }, [sessionId]);

  const joinUrl = origin ? `${origin}/scan?join=${sessionId}` : "";

  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">
        No camera on this device? Scan this code with your phone — its camera does the scanning and the
        report opens here.
      </p>
      <div className="flex items-start gap-4">
        <div className="shrink-0 rounded-lg border border-border bg-white p-2.5">
          {joinUrl ? <QRCode value={joinUrl} size={132} /> : <div className="size-[132px]" />}
        </div>
        <div className="min-w-0 space-y-2 pt-1">
          <p className="flex items-center gap-2 text-sm font-medium">
            <span className={`size-2 shrink-0 rounded-full ${peers.phone ? "bg-safe" : "animate-pulse bg-warn"}`} />
            {peers.phone ? "Phone connected" : "Waiting for your phone…"}
          </p>
          <p className="text-sm text-muted-foreground">
            {received
              ? `Got barcode ${received} — loading its report…`
              : peers.phone
                ? "Now point your phone at a barcode."
                : "Open your phone's camera and point it at the QR code."}
          </p>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="-ml-2"
            onClick={() => setSessionId(createScanSessionId())}
          >
            <RefreshCw className="size-3.5" /> New code
          </Button>
        </div>
      </div>
      {joinUrl && <p className="font-mono text-[11px] break-all text-muted-foreground">{joinUrl}</p>}
    </div>
  );
}

/**
 * Phone side: opened from the QR code (/scan?join=<sessionId>).
 * The phone is just a camera for the computer — a scanned (or
 * typed) barcode is broadcast to the desktop, which loads the
 * report. The phone itself shows only the connection state and
 * the sent confirmation.
 */
export function PhoneScanSender({ sessionId }: { sessionId: string }) {
  const [peers, setPeers] = useState<RemoteScanPeers>({ desktop: false, phone: false });
  const [sentCode, setSentCode] = useState<string | null>(null);
  const [input, setInput] = useState("");
  const linkRef = useRef<ReturnType<typeof joinRemoteScan> | null>(null);

  useEffect(() => {
    const link = joinRemoteScan(sessionId, "phone", { onPeers: setPeers });
    linkRef.current = link;
    return () => {
      linkRef.current = null;
      link.leave();
    };
  }, [sessionId]);

  function send(code: string) {
    const digits = code.replace(/[^0-9]/g, "");
    if (digits.length < 6) return;
    linkRef.current?.sendBarcode(digits);
    setSentCode(digits);
  }

  return (
    <div className="mx-auto max-w-xl px-5 py-10">
      <p className="text-eyebrow animate-fade-up text-muted-foreground">Phone scanner</p>
      <h1 className="animate-blur-in mt-2 text-3xl font-semibold">You're the camera</h1>
      <p className="animate-fade-up mt-3 text-muted-foreground" style={{ animationDelay: "120ms" }}>
        This phone is linked to your computer. Scan a barcode here and the safety report opens on the
        computer — nothing is stored on the phone.
      </p>

      <p className="animate-fade-up mt-5 flex items-center gap-2 text-sm font-medium" style={{ animationDelay: "180ms" }}>
        <span className={`size-2 shrink-0 rounded-full ${peers.desktop ? "bg-safe" : "animate-pulse bg-warn"}`} />
        {peers.desktop ? "Computer connected" : "Looking for your computer… keep the PureLabel scan page open there."}
      </p>

      <div className="mt-6">
        {sentCode ? (
          <Card className="animate-pop-in border-safe/50 bg-safe/10">
            <CardContent className="space-y-3 py-6 text-center">
              <CheckCircle2 className="mx-auto size-10 text-safe" />
              <p className="font-display text-lg font-semibold">Barcode sent</p>
              <p className="font-mono text-sm text-muted-foreground">{sentCode}</p>
              <p className="text-sm text-muted-foreground">
                Look at your computer — the report is loading there.
              </p>
              <Button variant="outline" onClick={() => setSentCode(null)}>
                <ScanLine className="size-4" /> Scan another
              </Button>
            </CardContent>
          </Card>
        ) : (
          <Card className="animate-pop-in" style={{ animationDelay: "220ms" }}>
            <CardContent className="space-y-4 py-5">
              <BarcodeScanner onDetected={send} />
              <form
                className="flex gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  send(input);
                }}
              >
                <Input
                  value={input}
                  inputMode="numeric"
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Or type the barcode digits"
                  aria-label="Barcode number"
                />
                <Button type="submit" variant="secondary">
                  <Search className="size-4" /> Send
                </Button>
              </form>
              <p className="flex items-start gap-2 text-xs text-muted-foreground">
                <MonitorSmartphone className="mt-0.5 size-4 shrink-0" />
                Keep this tab open while you scan. You can close it once the report appears on your
                computer.
              </p>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
