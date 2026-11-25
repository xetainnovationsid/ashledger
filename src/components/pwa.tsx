"use client";

import { useEffect, useSyncExternalStore } from "react";
import { Badge } from "@/components/ui";

/** Registers the service worker in production builds only (it would get in the way of `next dev`). */
export function PwaRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {
      /* the app still works online without it */
    });
  }, []);
  return null;
}

function subscribe(cb: () => void) {
  window.addEventListener("online", cb);
  window.addEventListener("offline", cb);
  return () => {
    window.removeEventListener("online", cb);
    window.removeEventListener("offline", cb);
  };
}

export function useOnline(): boolean {
  return useSyncExternalStore(subscribe, () => navigator.onLine, () => true);
}

export function OfflineBanner() {
  const online = useOnline();
  if (online) return null;
  return (
    <div role="status" className="border-b border-border bg-notice-bg px-4 py-2 text-center text-sm text-notice-fg">
      <Badge tone="notice">Tanpa sambungan</Badge>{" "}
      Pengisian tetap dapat dilanjutkan. Data tersimpan di perangkat dan dikirim otomatis saat tersambung.
    </div>
  );
}
