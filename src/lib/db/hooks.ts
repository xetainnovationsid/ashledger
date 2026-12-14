"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { useMemo } from "react";
import { useSession } from "../auth/session";
import type { ReferenceData } from "../calc/reference";
import { DPKP_BANGUNAN_REFERENCE as FALLBACK_REFERENCE } from "../ref/placeholder";
import { db, type KejadianLocal } from "./local";
import type { ActorR } from "./workflow";

/** The signed-in user as a workflow actor (or null when signed out). */
export function useActor(): { actor: ActorR | null; ready: boolean } {
  const { session, ready } = useSession();
  const actor = useMemo<ActorR | null>(
    () => (session ? { userId: session.userId, nama: session.nama, role: session.role } : null),
    [session],
  );
  return { actor, ready };
}

/** The active reference version. Falls back to the built-in placeholder until the local store is ready. */
export function useActiveReference(): ReferenceData {
  const data = useLiveQuery(async () => (await db().refVersi.filter((v) => v.aktif).first())?.data ?? null, [], null);
  return data ?? FALLBACK_REFERENCE;
}

/** The reference version an incident was assessed with (so old records never change when rules change). */
export function useReferenceFor(k: Pick<KejadianLocal, "refVersiId" | "snapshot"> | null | undefined): ReferenceData {
  const id = k?.snapshot?.refVersiId ?? k?.refVersiId ?? null;
  const data = useLiveQuery(
    async () => {
      if (id) {
        const v = await db().refVersi.get(id);
        if (v) return v.data;
      }
      return (await db().refVersi.filter((x) => x.aktif).first())?.data ?? null;
    },
    [id],
    null,
  );
  return data ?? FALLBACK_REFERENCE;
}
