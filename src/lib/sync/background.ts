/**
 * Browser helpers that make a device sync more reliably without the officer watching the screen:
 *  - Background Sync: when there is something to send, ask the browser to wake the service worker as soon as the
 *    connection is back; the worker then tells the open page to run the normal sync (it cannot sync by itself, the
 *    data and the sign-in live in the page).
 *  - App badge: the number of records that still need attention, on the installed app's icon.
 * Both are optional browser features (Chrome and Edge on Android and desktop; badging also on recent iOS home-screen
 * apps). Anything unsupported is skipped silently and the app syncs exactly as before.
 */

export const SYNC_TAG = "ashledger-sync";
export const WAKE_MESSAGE = "ashledger-sync-wake";

export interface RegistrationLike {
  sync?: { register(tag: string): Promise<void> };
}

/** Asks for a one-off background sync. Returns whether the browser accepted the request. */
export async function requestBackgroundSync(getRegistration?: () => Promise<RegistrationLike | undefined>): Promise<boolean> {
  try {
    const get = getRegistration ?? (typeof navigator !== "undefined" && navigator.serviceWorker ? () => navigator.serviceWorker.getRegistration() as Promise<RegistrationLike | undefined> : null);
    if (!get) return false;
    const reg = await get();
    if (!reg?.sync) return false;
    await reg.sync.register(SYNC_TAG);
    return true;
  } catch {
    return false;
  }
}

export interface BadgeNavigator {
  setAppBadge?: (count?: number) => Promise<void>;
  clearAppBadge?: () => Promise<void>;
}

/** Shows how many records need attention on the app icon; clears it at zero. Never throws. */
export function setAttentionBadge(count: number, nav: BadgeNavigator | undefined = typeof navigator === "undefined" ? undefined : (navigator as BadgeNavigator)): void {
  if (!nav) return;
  const done = count > 0 ? nav.setAppBadge?.(count) : nav.clearAppBadge?.();
  void Promise.resolve(done).catch(() => undefined);
}

export interface MessageTarget {
  addEventListener(type: "message", fn: (e: { data?: unknown }) => void): void;
  removeEventListener(type: "message", fn: (e: { data?: unknown }) => void): void;
}

/** Calls `onWake` whenever the service worker asks this page to sync. Returns the unsubscribe function. */
export function listenForSyncWake(onWake: () => void, target: MessageTarget | undefined = typeof navigator === "undefined" ? undefined : navigator.serviceWorker): () => void {
  if (!target) return () => undefined;
  const handler = (e: { data?: unknown }) => {
    if (typeof e.data === "object" && e.data !== null && (e.data as { type?: unknown }).type === WAKE_MESSAGE) onWake();
  };
  target.addEventListener("message", handler);
  return () => target.removeEventListener("message", handler);
}
