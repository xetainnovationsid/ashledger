import type { Role } from "./calc/status";
import type { KejadianLocal } from "./db/local";
import { lihatUrl, ubahUrl } from "./routes";

export type NotificationKind = "perlu_validasi" | "divalidasi" | "dikembalikan";

export interface AppNotification {
  id: string;
  /** Stable key that changes whenever status or updatedAt changes, used for unread tracking. */
  stamp: string;
  kind: NotificationKind;
  tanggal: string;
  kecamatan: string;
  jenisObjek: string;
  penilai: string;
  catatan: string | null;
  updatedAt: string;
  href: string;
}

export function buildNotifications(
  rows: KejadianLocal[],
  userId: string,
  role: Role,
): AppNotification[] {
  const isValidator = role === "validator";
  const isOfficer = role === "petugas";
  const isBoth = role === "system_admin" || role === "admin" || role === "pimpinan";

  const out: AppNotification[] = [];

  for (const k of rows) {
    const isOwn = k.dibuatOleh === userId;

    if ((isValidator || isBoth) && k.status === "diajukan") {
      out.push({
        id: k.id,
        stamp: `${k.id}:perlu_validasi:${k.updatedAt}`,
        kind: "perlu_validasi",
        tanggal: k.tanggal,
        kecamatan: k.kecamatan,
        jenisObjek: k.jenisObjek,
        penilai: k.penilai,
        catatan: null,
        updatedAt: k.updatedAt,
        href: lihatUrl(k.id),
      });
      continue;
    }

    if ((isOfficer && isOwn) || isBoth) {
      if (k.status === "dikembalikan") {
        out.push({
          id: k.id,
          stamp: `${k.id}:dikembalikan:${k.updatedAt}`,
          kind: "dikembalikan",
          tanggal: k.tanggal,
          kecamatan: k.kecamatan,
          jenisObjek: k.jenisObjek,
          penilai: k.penilai,
          catatan: k.catatanPengembalian,
          updatedAt: k.updatedAt,
          href: isOwn ? ubahUrl(k.id) : lihatUrl(k.id),
        });
      } else if (k.status === "divalidasi") {
        out.push({
          id: k.id,
          stamp: `${k.id}:divalidasi:${k.updatedAt}`,
          kind: "divalidasi",
          tanggal: k.tanggal,
          kecamatan: k.kecamatan,
          jenisObjek: k.jenisObjek,
          penilai: k.penilai,
          catatan: null,
          updatedAt: k.updatedAt,
          href: lihatUrl(k.id),
        });
      }
    }
  }

  return out.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}
