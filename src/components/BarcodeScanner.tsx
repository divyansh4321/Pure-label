import { useEffect, useRef, useState } from "react";
import { Camera, CameraOff, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";

type Props = {
  onDetected: (barcode: string) => void;
};

/**
 * Live camera barcode reader. Uses the native BarcodeDetector when the browser
 * has it, otherwise lazily loads a ZXing decoder. Client-only by construction:
 * everything happens inside effects/handlers.
 */
export function BarcodeScanner({ onDetected }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const stopRef = useRef<(() => void) | null>(null);
  const [active, setActive] = useState(false);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function stop() {
    stopRef.current?.();
    stopRef.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setActive(false);
  }

  useEffect(() => stop, []);

  async function start() {
    setError(null);
    setStarting(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 } },
      });
      streamRef.current = stream;
      setActive(true);
      const video = videoRef.current;
      if (!video) return;
      video.srcObject = stream;
      await video.play().catch(() => undefined);

      const detectorCtor = (window as any).BarcodeDetector;
      if (detectorCtor) {
        const detector = new detectorCtor({
          formats: ["ean_13", "ean_8", "upc_a", "upc_e", "code_128", "code_39", "itf"],
        });
        let timer: ReturnType<typeof setTimeout> | undefined;
        let cancelled = false;
        // ~8 scans/second is plenty for barcodes and keeps the main thread free,
        // where a full requestAnimationFrame loop would pin the CPU.
        const tick = async () => {
          if (cancelled || !videoRef.current) return;
          try {
            const codes = await detector.detect(videoRef.current);
            const value = codes?.[0]?.rawValue;
            if (value) {
              handleHit(String(value));
              return;
            }
          } catch {
            /* frame not ready */
          }
          if (!cancelled) timer = setTimeout(() => void tick(), 120);
        };
        void tick();
        stopRef.current = () => {
          cancelled = true;
          if (timer) clearTimeout(timer);
        };
      } else {
        const { BrowserMultiFormatReader } = await import("@zxing/browser");
        const reader = new BrowserMultiFormatReader();
        const controls = await reader.decodeFromVideoElement(video, (result) => {
          if (result) handleHit(result.getText());
        });
        stopRef.current = () => controls.stop();
      }
    } catch (err) {
      setError(
        err instanceof DOMException && err.name === "NotAllowedError"
          ? "Camera access was blocked. Allow the camera, or type the barcode below."
          : "No usable camera found. Type the barcode below instead.",
      );
      stop();
    } finally {
      setStarting(false);
    }
  }

  function handleHit(value: string) {
    const digits = value.replace(/\D/g, "");
    stop();
    onDetected(digits.length >= 8 ? digits : value);
  }

  return (
    <div className="space-y-3">
      <div className="relative aspect-4/3 w-full overflow-hidden rounded-xl border border-border bg-secondary">
        <video
          ref={videoRef}
          playsInline
          muted
          className={`h-full w-full object-cover ${active ? "opacity-100" : "opacity-0"}`}
        />
        {!active && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-grid-paper px-6 text-center">
            <Camera className="size-7 text-muted-foreground" strokeWidth={1.5} />
            <p className="max-w-xs text-sm text-muted-foreground">
              Point your rear camera at the barcode on the pack. Nothing is uploaded — decoding happens on
              your device.
            </p>
          </div>
        )}
        {active && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="relative h-[42%] w-[72%] rounded-lg border-2 border-primary/80">
              <div className="absolute inset-x-0 top-1/2 h-px animate-scanline bg-primary shadow-[0_0_18px_2px_var(--color-primary)]" />
            </div>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {active ? (
          <Button variant="outline" onClick={stop}>
            <CameraOff className="size-4" /> Stop camera
          </Button>
        ) : (
          <Button onClick={() => void start()} disabled={starting}>
            {starting ? <Loader2 className="size-4 animate-spin" /> : <Camera className="size-4" />}
            {starting ? "Starting camera" : "Scan with camera"}
          </Button>
        )}
        {error && <p className="text-sm text-destructive">{error}</p>}
      </div>
    </div>
  );
}
