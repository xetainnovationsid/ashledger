import { describe, expect, it, vi } from "vitest";
import { listenForSyncWake, requestBackgroundSync, setAttentionBadge, SYNC_TAG, WAKE_MESSAGE } from "./background";

describe("requestBackgroundSync", () => {
  it("registers the sync tag when the browser supports it", async () => {
    const register = vi.fn(async () => undefined);
    expect(await requestBackgroundSync(async () => ({ sync: { register } }))).toBe(true);
    expect(register).toHaveBeenCalledWith(SYNC_TAG);
  });

  it("returns false, without throwing, when unsupported, unregistered or refused", async () => {
    expect(await requestBackgroundSync(async () => ({}))).toBe(false);
    expect(await requestBackgroundSync(async () => undefined)).toBe(false);
    expect(await requestBackgroundSync(async () => ({ sync: { register: async () => { throw new Error("denied"); } } }))).toBe(false);
    expect(await requestBackgroundSync(async () => { throw new Error("no worker"); })).toBe(false);
  });
});

describe("setAttentionBadge", () => {
  it("sets the count when above zero and clears it at zero", () => {
    const nav = { setAppBadge: vi.fn(async () => undefined), clearAppBadge: vi.fn(async () => undefined) };
    setAttentionBadge(3, nav);
    expect(nav.setAppBadge).toHaveBeenCalledWith(3);
    setAttentionBadge(0, nav);
    expect(nav.clearAppBadge).toHaveBeenCalledTimes(1);
  });

  it("ignores a browser without badging and a refused request", async () => {
    expect(() => setAttentionBadge(2, {})).not.toThrow();
    expect(() => setAttentionBadge(2, undefined)).not.toThrow();
    const nav = { setAppBadge: vi.fn(async () => { throw new Error("denied"); }) };
    expect(() => setAttentionBadge(2, nav)).not.toThrow();
    await Promise.resolve();
  });
});

describe("listenForSyncWake", () => {
  const target = () => {
    const fns = new Set<(e: { data?: unknown }) => void>();
    return { fns, addEventListener: (_: "message", f: (e: { data?: unknown }) => void) => fns.add(f), removeEventListener: (_: "message", f: (e: { data?: unknown }) => void) => fns.delete(f) };
  };

  it("fires only for the wake message and stops after unsubscribing", () => {
    const t = target();
    const onWake = vi.fn();
    const off = listenForSyncWake(onWake, t);
    t.fns.forEach((f) => f({ data: { type: "other" } }));
    t.fns.forEach((f) => f({ data: "text" }));
    t.fns.forEach((f) => f({}));
    expect(onWake).not.toHaveBeenCalled();
    t.fns.forEach((f) => f({ data: { type: WAKE_MESSAGE } }));
    expect(onWake).toHaveBeenCalledTimes(1);
    off();
    expect(t.fns.size).toBe(0);
  });

  it("is a no-op without a service worker", () => {
    expect(listenForSyncWake(() => undefined, undefined)()).toBeUndefined();
  });
});
