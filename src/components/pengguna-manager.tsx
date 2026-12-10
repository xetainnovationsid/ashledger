"use client";

import { RefreshCw, UserPlus } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert,
  Badge,
  Button,
  Card,
  CardHeader,
  cn,
  FilterChip,
  inputClass,
  SearchInput,
  selectClass,
  StatCard,
  Table,
  TableBody,
  TableHead,
  TableRow,
  Td,
  Th,
} from "@/components/ui";
import { ROLE_LABEL } from "@/lib/auth/permissions";
import { DEMO_USERS, setSession, useSession } from "@/lib/auth/session";
import type { Role } from "@/lib/calc/status";
import { formatNumber } from "@/lib/labels";
import { supabaseBrowser, supabaseConfigured } from "@/lib/supabase/client";

export interface PenggunaRow {
  id: string;
  nama: string;
  email: string | null;
  role: Role;
  created_at: string;
  last_sign_in_at: string | null;
}

// Legacy "admin" is merged into System Admin and is no longer assignable.
const ALL_ROLES: Role[] = ["petugas", "validator", "pimpinan", "system_admin"];

function roleTone(r: Role): "neutral" | "info" | "notice" | "success" {
  if (r === "system_admin") return "notice";
  if (r === "pimpinan") return "info";
  if (r === "validator") return "success";
  return "neutral";
}

function formatDateTime(iso: string | null): string {
  if (!iso) return "Belum pernah login";
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(iso));
}

function friendlyError(message: string): string {
  if (message.includes("peran_tidak_diizinkan")) return "Hanya Pimpinan atau System Admin yang dapat melihat atau mengubah data pengguna.";
  if (message.includes("system_admin_terakhir")) return "Minimal harus ada satu Pimpinan atau System Admin aktif.";
  if (message.includes("tidak_boleh_ubah_peran_sendiri")) return "Anda tidak dapat mengubah peran akun Anda sendiri. Minta Pimpinan atau System Admin lain.";
  if (message.includes("tidak_boleh_ubah_pimpinan")) return "Pimpinan tidak dapat mengubah peran Pimpinan lain. Hubungi System Admin.";
  if (message.includes("peran_tidak_tersedia")) return "Peran tersebut sudah tidak tersedia.";
  if (message.includes("hanya_nama_sendiri")) return "Nama hanya dapat diubah oleh pemilik akun itu sendiri.";
  if (message.includes("nama_wajib")) return "Nama pengguna tidak boleh kosong.";
  if (message.includes("email_wajib")) return "Email pengguna wajib diisi.";
  if (message.includes("akun_belum_terdaftar_auth")) {
    return "Email tersebut belum pernah masuk/mendaftar dengan Google atau belum ada di sistem autentikasi.";
  }
  if (message.includes("pengguna_sudah_terdaftar")) return "Pengguna dengan email tersebut sudah terdaftar.";
  if (message.includes("pengguna_tidak_ditemukan")) return "Pengguna tidak ditemukan.";
  return message;
}

/** Why this row's role is read-only for the signed-in user, or null when it can be changed. */
function roleLockReason(actor: { userId: string; role: Role } | null | undefined, target: PenggunaRow): string | null {
  if (!actor) return null;
  if (target.id === actor.userId) return "Peran akun Anda sendiri tidak dapat diubah.";
  if (actor.role === "pimpinan" && target.role === "pimpinan") return "Peran Pimpinan hanya dapat diubah oleh System Admin.";
  return null;
}

export function PenggunaManager() {
  const { session } = useSession();
  const [rows, setRows] = useState<PenggunaRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [draftNames, setDraftNames] = useState<Record<string, string>>({});
  const [query, setQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<Role | "semua">("semua");
  const [newEmail, setNewEmail] = useState("");
  const [newNama, setNewNama] = useState("");
  const [newRole, setNewRole] = useState<Role>("petugas");
  const [registering, setRegistering] = useState(false);

  const fetchRows = useCallback(async (): Promise<{ rows: PenggunaRow[]; error: string | null }> => {
    if (!supabaseConfigured || session?.demo) {
      return {
        rows: DEMO_USERS.map((u) => ({
          id: u.userId,
          nama: u.nama,
          email: `${u.userId}@demo.local`,
          role: u.role,
          created_at: new Date().toISOString(),
          last_sign_in_at: u.userId === session?.userId ? new Date().toISOString() : null,
        })),
        error: null,
      };
    }

    try {
      const sb = supabaseBrowser();
      const { data, error: rpcErr } = await sb.rpc("list_pengguna");
      if (rpcErr) throw new Error(rpcErr.message);
      return { rows: (data ?? []) as PenggunaRow[], error: null };
    } catch (e) {
      return {
        rows: [],
        error: friendlyError(e instanceof Error ? e.message : "Gagal memuat daftar pengguna."),
      };
    }
  }, [session?.demo, session?.userId]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const res = await fetchRows();
    if (res.error) setError(res.error);
    else setRows(res.rows);
    setLoading(false);
  }, [fetchRows]);

  useEffect(() => {
    let active = true;
    void fetchRows().then((res) => {
      if (!active) return;
      if (res.error) setError(res.error);
      else setRows(res.rows);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [fetchRows]);

  const handleNameSave = async (user: PenggunaRow) => {
    const raw = draftNames[user.id] ?? user.nama;
    const trimmed = raw.trim();
    if (!trimmed) {
      setError("Nama pengguna tidak boleh kosong.");
      return;
    }
    if (trimmed === user.nama || user.id !== session?.userId) return;

    setError(null);
    setNotice(null);

    if (!supabaseConfigured || session?.demo) {
      setRows((prev) => prev.map((r) => (r.id === user.id ? { ...r, nama: trimmed } : r)));
      setDraftNames((prev) => {
        const next = { ...prev };
        delete next[user.id];
        return next;
      });
      if (session && user.id === session.userId) setSession({ ...session, nama: trimmed });
      setNotice(`Nama pengguna diperbarui menjadi ${trimmed} (mode demo lokal).`);
      return;
    }

    setSavingId(user.id);
    try {
      const sb = supabaseBrowser();
      const { error: rpcErr } = await sb.rpc("set_pengguna_nama", {
        target_user_id: user.id,
        new_nama: trimmed,
      });
      if (rpcErr) throw new Error(rpcErr.message);
      setRows((prev) => prev.map((r) => (r.id === user.id ? { ...r, nama: trimmed } : r)));
      setDraftNames((prev) => {
        const next = { ...prev };
        delete next[user.id];
        return next;
      });
      if (session && user.id === session.userId) setSession({ ...session, nama: trimmed });
      setNotice(`Nama pengguna berhasil diubah menjadi ${trimmed}.`);
    } catch (e) {
      setError(friendlyError(e instanceof Error ? e.message : "Gagal mengubah nama pengguna."));
    } finally {
      setSavingId(null);
    }
  };

  const handleRoleChange = async (user: PenggunaRow, newRole: Role) => {
    if (user.role === newRole || roleLockReason(session, user)) return;
    setError(null);
    setNotice(null);

    if (!supabaseConfigured || session?.demo) {
      setRows((prev) => prev.map((r) => (r.id === user.id ? { ...r, role: newRole } : r)));
      if (session && user.id === session.userId) setSession({ ...session, role: newRole });
      setNotice(`Peran ${user.nama} diperbarui menjadi ${ROLE_LABEL[newRole]} (mode demo lokal).`);
      return;
    }

    setSavingId(user.id);
    try {
      const sb = supabaseBrowser();
      const { error: rpcErr } = await sb.rpc("set_pengguna_role", {
        target_user_id: user.id,
        new_role: newRole,
      });
      if (rpcErr) throw new Error(rpcErr.message);
      setRows((prev) => prev.map((r) => (r.id === user.id ? { ...r, role: newRole } : r)));
      if (session && user.id === session.userId) setSession({ ...session, role: newRole });
      setNotice(`Peran ${user.nama} berhasil diubah menjadi ${ROLE_LABEL[newRole]}.`);
    } catch (e) {
      setError(friendlyError(e instanceof Error ? e.message : "Gagal mengubah peran pengguna."));
    } finally {
      setSavingId(null);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    const email = newEmail.trim().toLowerCase();
    const nama = newNama.trim();
    if (!email) {
      setError("Email pengguna wajib diisi.");
      return;
    }

    setError(null);
    setNotice(null);

    if (!supabaseConfigured || session?.demo) {
      if (rows.some((r) => r.email?.toLowerCase() === email)) {
        setError("Pengguna dengan email tersebut sudah terdaftar.");
        return;
      }
      const created: PenggunaRow = {
        id: `demo-${Date.now()}`,
        nama: nama || email,
        email,
        role: newRole,
        created_at: new Date().toISOString(),
        last_sign_in_at: null,
      };
      setRows((prev) => [created, ...prev]);
      setNewEmail("");
      setNewNama("");
      setNewRole("petugas");
      setNotice(`Pengguna ${created.nama} (${ROLE_LABEL[newRole]}) ditambahkan (mode demo lokal).`);
      return;
    }

    setRegistering(true);
    try {
      const sb = supabaseBrowser();
      const { error: rpcErr } = await sb.rpc("daftarkan_pengguna", {
        p_email: email,
        p_role: newRole,
        p_nama: nama || null,
      });
      if (rpcErr) throw new Error(rpcErr.message);
      setNewEmail("");
      setNewNama("");
      setNewRole("petugas");
      await load();
      setNotice(`Pengguna ${email} berhasil didaftarkan sebagai ${ROLE_LABEL[newRole]}.`);
    } catch (err) {
      setError(friendlyError(err instanceof Error ? err.message : "Gagal mendaftarkan pengguna."));
    } finally {
      setRegistering(false);
    }
  };

  const roleCounts = useMemo(() => {
    const counts: Record<Role, number> = {
      petugas: 0,
      validator: 0,
      pimpinan: 0,
      admin: 0,
      system_admin: 0,
    };
    // Legacy "admin" accounts are shown and counted as System Admin.
    for (const r of rows) counts[r.role === "admin" ? "system_admin" : r.role] += 1;
    return counts;
  }, [rows]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((r) => {
      if (roleFilter !== "semua" && (r.role === "admin" ? "system_admin" : r.role) !== roleFilter) return false;
      if (!q) return true;
      return `${r.nama} ${r.email ?? ""} ${ROLE_LABEL[r.role]}`.toLowerCase().includes(q);
    });
  }, [rows, query, roleFilter]);

  const pernahLogin = useMemo(() => rows.filter((r) => r.last_sign_in_at !== null).length, [rows]);

  return (
    <div className="space-y-6">
      {!supabaseConfigured || session?.demo ? (
        <Alert tone="info" title="Mode demo lokal">
          Aplikasi sedang berjalan tanpa koneksi Supabase aktif. Daftar di bawah menampilkan akun demo lokal; perubahan peran pada akun sungguhan aktif setelah terhubung ke Supabase dan masuk sebagai System Admin.
        </Alert>
      ) : null}

      <section aria-label="Ringkasan pengguna" className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Total pengguna" value={formatNumber(rows.length)} />
        <StatCard
          tone="primary"
          label="Pernah login"
          value={formatNumber(pernahLogin)}
          detail={`${formatNumber(rows.length - pernahLogin)} akun belum pernah masuk`}
        />
        <StatCard
          tone="notice"
          label="Pimpinan & System Admin"
          value={formatNumber(roleCounts.pimpinan + roleCounts.system_admin)}
          detail="Pengelola penuh & hak akses"
        />
      </section>

      <Card className="space-y-4">
        <CardHeader
          eyebrow="Pendaftaran Manual"
          title="Daftarkan pengguna baru"
          description="Pengguna yang baru masuk/mendaftar dengan Google belum memiliki peran apa pun sampai didaftarkan secara manual oleh System Admin."
        />
        <form onSubmit={(e) => void handleRegister(e)} className="grid gap-3 sm:grid-cols-12 sm:items-end">
          <div className="space-y-1.5 sm:col-span-5">
            <label htmlFor="daftar-email" className="block text-sm font-medium text-foreground">
              Email akun
            </label>
            <input
              id="daftar-email"
              type="email"
              required
              disabled={registering}
              className={inputClass}
              placeholder="petugas@surabaya.go.id"
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
            />
          </div>
          <div className="space-y-1.5 sm:col-span-3">
            <label htmlFor="daftar-nama" className="block text-sm font-medium text-foreground">
              Nama <span className="text-xs text-muted">(opsional)</span>
            </label>
            <input
              id="daftar-nama"
              type="text"
              disabled={registering}
              className={inputClass}
              placeholder="Nama lengkap"
              value={newNama}
              onChange={(e) => setNewNama(e.target.value)}
            />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <label htmlFor="daftar-peran" className="block text-sm font-medium text-foreground">
              Peran
            </label>
            <select
              id="daftar-peran"
              disabled={registering}
              className={selectClass}
              value={newRole}
              onChange={(e) => setNewRole(e.target.value as Role)}
            >
              {ALL_ROLES.map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABEL[r]}
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-2">
            <Button type="submit" className="w-full" disabled={registering}>
              <UserPlus className="size-4" aria-hidden="true" />
              <span>{registering ? "Menyimpan…" : "Daftarkan"}</span>
            </Button>
          </div>
        </form>
      </Card>

      <Card className="space-y-4">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="w-full max-w-md space-y-1.5">
            <label htmlFor="cari-pengguna" className="block text-sm font-medium text-foreground">
              Cari pengguna
            </label>
            <SearchInput
              id="cari-pengguna"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onClear={() => setQuery("")}
              clearLabel="Hapus pencarian pengguna"
              placeholder="Cari nama, email, atau peran"
            />
          </div>
          <Button variant="secondary" size="sm" disabled={loading} onClick={() => void load()}>
            <RefreshCw className={loading ? "size-4 animate-spin" : "size-4"} aria-hidden="true" />
            <span>{loading ? "Memuat…" : "Muat ulang"}</span>
          </Button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/70 pt-4">
          <div className="flex flex-wrap gap-2" role="group" aria-label="Filter peran pengguna">
            <FilterChip active={roleFilter === "semua"} count={rows.length} onClick={() => setRoleFilter("semua")}>
              Semua
            </FilterChip>
            {ALL_ROLES.map((r) => (
              <FilterChip key={r} active={roleFilter === r} count={roleCounts[r]} onClick={() => setRoleFilter(r)}>
                {ROLE_LABEL[r]}
              </FilterChip>
            ))}
          </div>
          <p className="font-mono text-xs text-muted">
            Menampilkan <strong className="text-foreground">{filtered.length}</strong> dari {rows.length} pengguna
          </p>
        </div>
      </Card>

      {error ? <Alert tone="notice">{error}</Alert> : null}
      {notice ? <Alert tone="success">{notice}</Alert> : null}

      <Card className="space-y-4">
        <CardHeader
          eyebrow="Daftar Akun"
          title="Pengguna terdaftar dan riwayat login"
          description="Perubahan peran langsung disimpan ke database dan dicatat pada log audit. Nama hanya dapat diubah oleh pemilik akunnya sendiri."
        />

        {loading && rows.length === 0 ? (
          <p className="text-sm text-muted">Memuat daftar pengguna…</p>
        ) : filtered.length === 0 ? (
          <Alert tone="neutral" title="Tidak ada pengguna yang cocok">
            Ubah kata kunci pencarian atau pilih filter peran lain.
          </Alert>
        ) : (
          <>
            {/* Desktop table */}
            <div className="hidden md:block">
              <Table>
                <TableHead>
                  <TableRow className="hover:bg-transparent">
                    <Th>Nama &amp; Email</Th>
                    <Th>Peran Saat Ini</Th>
                    <Th>Login Terakhir</Th>
                    <Th>Ubah Peran</Th>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {filtered.map((u) => {
                    const isSelf = u.id === session?.userId;
                    const lockReason = roleLockReason(session, u);
                    const draftName = draftNames[u.id] ?? u.nama;
                    const nameDirty = draftName.trim() !== "" && draftName.trim() !== u.nama;
                    return (
                      <TableRow key={u.id}>
                        <Td>
                          <div className="flex flex-wrap items-center gap-2">
                            {isSelf ? (
                            <input
                              type="text"
                              aria-label={`Nama untuk ${u.email ?? u.nama}`}
                              className={cn(inputClass, "min-h-10 max-w-56 text-sm")}
                              value={draftName}
                              disabled={savingId === u.id}
                              onChange={(e) => setDraftNames((prev) => ({ ...prev, [u.id]: e.target.value }))}
                              onKeyDown={(e) => {
                                if (e.key === "Enter" && nameDirty) void handleNameSave(u);
                              }}
                            />
                            ) : (
                              <span className="py-2 text-sm font-medium text-foreground">{u.nama}</span>
                            )}
                            {nameDirty ? (
                              <Button
                                size="sm"
                                variant="secondary"
                                disabled={savingId === u.id}
                                onClick={() => void handleNameSave(u)}
                              >
                                Simpan
                              </Button>
                            ) : null}
                            {isSelf ? <Badge tone="info">Anda</Badge> : null}
                          </div>
                          <span className="mt-1 block font-mono text-xs text-muted">{u.email ?? "—"}</span>
                        </Td>
                        <Td>
                          <Badge tone={roleTone(u.role)}>{ROLE_LABEL[u.role]}</Badge>
                        </Td>
                        <Td className="font-mono text-xs text-muted">{formatDateTime(u.last_sign_in_at)}</Td>
                        <Td>
                          <select
                            aria-label={`Ubah peran untuk ${u.nama}`}
                            className={selectClass}
                            value={u.role === "admin" ? "system_admin" : u.role}
                            disabled={savingId === u.id || lockReason !== null}
                            title={lockReason ?? undefined}
                            onChange={(e) => void handleRoleChange(u, e.target.value as Role)}
                          >
                            {ALL_ROLES.map((r) => (
                              <option key={r} value={r}>
                                {ROLE_LABEL[r]}
                              </option>
                            ))}
                          </select>
                        </Td>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>

            {/* Mobile cards */}
            <ul className="space-y-3 md:hidden">
              {filtered.map((u) => {
                const isSelf = u.id === session?.userId;
                const lockReason = roleLockReason(session, u);
                const draftName = draftNames[u.id] ?? u.nama;
                const nameDirty = draftName.trim() !== "" && draftName.trim() !== u.nama;
                return (
                  <li
                    key={u.id}
                    className="space-y-3 rounded-[3px] border border-border/80 bg-background/65 p-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-foreground">{u.nama}</span>
                          {isSelf ? <Badge tone="info">Anda</Badge> : null}
                        </div>
                        <p className="font-mono text-xs text-muted">{u.email ?? "—"}</p>
                      </div>
                      <Badge tone={roleTone(u.role)}>{ROLE_LABEL[u.role]}</Badge>
                    </div>
                    <p className="font-mono text-xs text-muted">
                      Login terakhir: <span className="text-foreground">{formatDateTime(u.last_sign_in_at)}</span>
                    </p>
                    {isSelf ? (
                    <div className="space-y-1">
                      <label htmlFor={`nama-m-${u.id}`} className="block text-xs font-medium text-muted">
                        Ubah nama
                      </label>
                      <div className="flex gap-2">
                        <input
                          id={`nama-m-${u.id}`}
                          type="text"
                          className={inputClass}
                          value={draftName}
                          disabled={savingId === u.id}
                          onChange={(e) => setDraftNames((prev) => ({ ...prev, [u.id]: e.target.value }))}
                        />
                        {nameDirty ? (
                          <Button
                            size="sm"
                            variant="secondary"
                            disabled={savingId === u.id}
                            onClick={() => void handleNameSave(u)}
                          >
                            Simpan
                          </Button>
                        ) : null}
                      </div>
                    </div>
                    ) : null}
                    <div className="space-y-1">
                      <label htmlFor={`role-m-${u.id}`} className="block text-xs font-medium text-muted">
                        Ubah peran
                      </label>
                      <select
                        id={`role-m-${u.id}`}
                        className={selectClass}
                        value={u.role === "admin" ? "system_admin" : u.role}
                        disabled={savingId === u.id || lockReason !== null}
                        onChange={(e) => void handleRoleChange(u, e.target.value as Role)}
                      >
                        {ALL_ROLES.map((r) => (
                          <option key={r} value={r}>
                            {ROLE_LABEL[r]}
                          </option>
                        ))}
                      </select>
                      {lockReason ? <p className="text-xs text-muted">{lockReason}</p> : null}
                    </div>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </Card>
    </div>
  );
}
