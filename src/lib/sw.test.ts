/**
 * Runs public/sw.js against in-memory stand-ins for the Cache API and fetch, to check its offline behaviour
 * without a browser: precaching, serving cached pages when offline, and what it leaves alone.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { describe, expect, it } from "vitest";

const SOURCE = readFileSync(path.resolve(__dirname, "../../public/sw.js"), "utf8");

type Req = { url: string; method: string; mode?: string };
const urlOf = (r: string | Req) => (typeof r === "string" ? r : r.url);

class MockCache {
  entries = new Map<string, Response>();
  async put(r: string | Req, res: Response) { this.entries.set(new URL(urlOf(r), "http://localhost").href, res); }
  async match(r: string | Req, opts: { ignoreSearch?: boolean } = {}) {
    const want = new URL(urlOf(r), "http://localhost");
    for (const [k, v] of this.entries) {
      const have = new URL(k);
      if (have.pathname === want.pathname && (opts.ignoreSearch || have.search === want.search)) return v.clone();
    }
    return undefined;
  }
  async add(u: string) {
    const res = await (sandbox.fetch as (u: string) => Promise<Response>)(u);
    if (!res.ok) throw new Error("bad response");
    await this.put(u, res);
  }
  async keys() { return [...this.entries.keys()]; }
}

class MockCaches {
  store = new Map<string, MockCache>();
  async open(n: string) { if (!this.store.has(n)) this.store.set(n, new MockCache()); return this.store.get(n) as MockCache; }
  async keys() { return [...this.store.keys()]; }
  async delete(n: string) { return this.store.delete(n); }
  async match(r: string | Req) { for (const c of this.store.values()) { const m = await c.match(r); if (m) return m; } return undefined; }
}

let sandbox: Record<string, unknown>;

function boot(opts: { online: () => boolean; pages?: Record<string, string> }) {
  const handlers: Record<string, (e: unknown) => void> = {};
  const caches = new MockCaches();
  const html = (assets: string[]) => `<html><script src="${assets.join('"></script><script src="')}"></script></html>`;
  const pages = opts.pages ?? { "/": html(["/_next/static/chunks/app.js"]), "/kejadian": html(["/_next/static/chunks/list.js", "/_next/static/css/a.css"]), "/offline": "offline page" };
  const fetchMock = async (r: string | Req) => {
    if (!opts.online()) throw new TypeError("Failed to fetch");
    const u = new URL(urlOf(r), "http://localhost");
    if (u.pathname.startsWith("/_next/static/")) return new Response("asset:" + u.pathname, { status: 200 });
    const body = pages[u.pathname];
    return body === undefined ? new Response("nope", { status: 404 }) : new Response(body, { status: 200 });
  };
  sandbox = {
    self: {
      location: { origin: "http://localhost" },
      addEventListener: (t: string, fn: (e: unknown) => void) => { handlers[t] = fn; },
      skipWaiting: () => Promise.resolve(),
      clients: { claim: () => Promise.resolve() },
    },
    caches, fetch: fetchMock, Response, URL, setTimeout, clearTimeout, Promise, Set, Error,
  };
  vm.runInNewContext(SOURCE, sandbox);

  const run = async (type: string, extra: Record<string, unknown> = {}) => {
    let waited: Promise<unknown> | undefined;
    let responded: Promise<Response> | undefined;
    handlers[type]({ ...extra, waitUntil: (p: Promise<unknown>) => { waited = p; }, respondWith: (p: Promise<Response>) => { responded = p; } });
    if (waited) await waited;
    return responded ? await responded : undefined;
  };
  return { caches, run, handlers };
}

describe("service worker (public/sw.js)", () => {
  it("precaches the app shell and the scripts and styles named in the pages", async () => {
    const sw = boot({ online: () => true });
    await sw.run("install");
    const shell = await sw.caches.open("ashledger-v2-shell");
    const assets = await sw.caches.open("ashledger-v2-assets");
    expect(await shell.keys()).toEqual(expect.arrayContaining(["http://localhost/", "http://localhost/kejadian", "http://localhost/offline"]));
    expect(await assets.keys()).toEqual(expect.arrayContaining([
      "http://localhost/_next/static/chunks/app.js", "http://localhost/_next/static/chunks/list.js", "http://localhost/_next/static/css/a.css",
    ]));
  });

  it("serves cached pages when offline, including record pages that differ only by ?id=", async () => {
    let online = true;
    const sw = boot({ online: () => online, pages: { "/kejadian/lihat": "detail shell", "/offline": "offline page" } });
    await sw.run("install");
    online = false;
    const res = await sw.run("fetch", { request: { url: "http://localhost/kejadian/lihat?id=abc-123", method: "GET", mode: "navigate" } });
    expect(await (res as Response).text()).toBe("detail shell");
  });

  it("falls back to the offline page for a page it never saw", async () => {
    let online = true;
    const sw = boot({ online: () => online });
    await sw.run("install");
    online = false;
    const res = await sw.run("fetch", { request: { url: "http://localhost/halaman-baru", method: "GET", mode: "navigate" } });
    expect(await (res as Response).text()).toBe("offline page");
  });

  it("prefers the network when online and refreshes the cached page", async () => {
    const online = true;
    const pages: Record<string, string> = { "/kejadian": "v1", "/offline": "o" };
    const sw = boot({ online: () => online, pages });
    await sw.run("install");
    pages["/kejadian"] = "v2";
    const res = await sw.run("fetch", { request: { url: "http://localhost/kejadian", method: "GET", mode: "navigate" } });
    expect(await (res as Response).text()).toBe("v2");
    const cached = await (await sw.caches.open("ashledger-v2-shell")).match("/kejadian");
    expect(await cached?.text()).toBe("v2");
  });

  it("serves static assets from cache first", async () => {
    let online = true;
    const sw = boot({ online: () => online });
    await sw.run("install");
    online = false;
    const res = await sw.run("fetch", { request: { url: "http://localhost/_next/static/chunks/app.js", method: "GET" } });
    expect(await (res as Response).text()).toBe("asset:/_next/static/chunks/app.js");
  });

  it("leaves non-GET requests, other origins and data requests alone", async () => {
    const sw = boot({ online: () => true });
    await sw.run("install");
    for (const request of [
      { url: "http://localhost/kejadian", method: "POST", mode: "navigate" },
      { url: "https://project.supabase.co/rest/v1/kejadian", method: "GET" },
      { url: "http://localhost/api/anything", method: "GET" },
    ]) {
      expect(await sw.run("fetch", { request })).toBeUndefined(); // no respondWith: the browser handles it normally
    }
  });

  it("removes caches from older versions when activated", async () => {
    const sw = boot({ online: () => true });
    await sw.caches.open("ashledger-v1-shell");
    await sw.caches.open("ashledger-v2-shell");
    await sw.run("activate");
    expect(await sw.caches.keys()).toEqual(["ashledger-v2-shell"]);
  });

  it("keeps working when some pages fail to precache", async () => {
    const sw = boot({ online: () => true, pages: { "/": "home" } }); // everything else 404s
    await expect(sw.run("install")).resolves.toBeUndefined();
    expect(await (await sw.caches.open("ashledger-v2-shell")).keys()).toEqual(["http://localhost/"]);
  });

  it("does not cache /verifikasi page (token in URL must not be cached)", async () => {
    const sw = boot({ online: () => true, pages: { "/verifikasi": "verify page" } });
    await sw.run("install");
    // Try to fetch /verifikasi with token - should NOT be cached
    const res = await sw.run("fetch", { request: { url: "http://localhost/verifikasi?t=abc123def456", method: "GET", mode: "navigate" } });
    // Should return undefined: service worker did not respondWith (lets browser fetch normally)
    expect(res).toBeUndefined();
    // Verify no /verifikasi entry in cache
    const shell = await sw.caches.open("ashledger-v2-shell");
    const shellKeys = await shell.keys();
    expect(shellKeys.every((k) => !k.includes("/verifikasi"))).toBe(true);
  });
});
