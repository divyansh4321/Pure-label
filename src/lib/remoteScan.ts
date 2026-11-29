import { supabase } from "@/integrations/supabase/client";

/**
 * Phone-as-camera handoff for the scanner.
 *
 * The desktop shows a QR code linking to /scan?join=<sessionId>.
 * The phone opens it and joins the same ephemeral Supabase Realtime
 * channel; presence tells each side whether the other is there,
 * and the phone broadcasts the scanned barcode — the desktop
 * receives it and loads the report exactly as if it had scanned
 * locally. Nothing is stored anywhere; the channel dies with the
 * session id (a random UUID the QR carries).
 */

export type RemoteScanRole = "desktop" | "phone";

export type RemoteScanPeers = { desktop: boolean; phone: boolean };

export function createScanSessionId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `s-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function joinRemoteScan(
  sessionId: string,
  role: RemoteScanRole,
  handlers: {
    onBarcode?: (code: string) => void;
    onPeers?: (peers: RemoteScanPeers) => void;
  },
): { sendBarcode: (code: string) => void; leave: () => void } {
  const channel = supabase.channel(`scan-link-${sessionId}`, {
    config: { presence: { key: role }, broadcast: { self: false } },
  });

  channel.on("presence", { event: "sync" }, () => {
    const state = channel.presenceState();
    handlers.onPeers?.({
      desktop: Array.isArray(state["desktop"]) && state["desktop"].length > 0,
      phone: Array.isArray(state["phone"]) && state["phone"].length > 0,
    });
  });

  channel.on("broadcast", { event: "barcode" }, (message) => {
    const code = (message?.["payload"] as { code?: unknown } | undefined)?.code;
    if (typeof code === "string" && code.length >= 6) handlers.onBarcode?.(code);
  });

  channel.subscribe(async (status) => {
    if (status === "SUBSCRIBED") {
      try {
        await channel.track({ role, at: Date.now() });
      } catch {
        // presence is a nicety; the barcode broadcast still works
      }
    }
  });

  return {
    sendBarcode: (code: string) => {
      void channel.send({ type: "broadcast", event: "barcode", payload: { code } });
    },
    leave: () => {
      void supabase.removeChannel(channel);
    },
  };
}
