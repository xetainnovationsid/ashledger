import { describe, expect, it } from "vitest";
import { emptyKejadian, type KejadianLocal } from "./db/local";
import { dashboardScope } from "./dashboard-scope";

const rec = (id: string, over: Partial<KejadianLocal>): KejadianLocal => ({ ...emptyKejadian(), id, status: "divalidasi", ...over });

const all = [
  rec("a", { syncState: "tersinkron" }),
  rec("b", { syncState: "tersinkron", status: "ditutup" }),
  rec("c", { syncState: "menunggu" }),
  rec("d", { syncState: "konflik" }),
  rec("e", { syncState: "lokal" }),
  rec("f", { syncState: "tersinkron", isDummy: true }),
  rec("g", { syncState: "menunggu", status: "draft" }),
];

describe("dashboardScope", () => {
  it("counts only records the server holds when the account syncs, and says what was left out", () => {
    const s = dashboardScope(all, true);
    expect(s.rows.map((k) => k.id)).toEqual(["a", "b"]);
    expect(s.excluded).toEqual({ belumTersinkron: 3, demo: 1 });
  });

  it("does not report drafts that are not on the server", () => {
    expect(dashboardScope([rec("g", { syncState: "menunggu", status: "draft" })], true).excluded).toEqual({ belumTersinkron: 0, demo: 0 });
  });

  it("counts everything on the device in a demo session", () => {
    const s = dashboardScope(all, false);
    expect(s.rows).toHaveLength(all.length);
    expect(s.excluded).toEqual({ belumTersinkron: 0, demo: 0 });
  });
});
