"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { createDraft } from "@/lib/db/local";
import { ubahUrl } from "@/lib/routes";
import { useActor } from "@/lib/db/hooks";

/** Creates an empty local draft and opens the wizard on it. */
export function NewDraft() {
  const router = useRouter();
  const { actor } = useActor();
  const started = useRef(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (started.current || !actor) return;
    started.current = true;
    createDraft(actor).then((id) => router.replace(ubahUrl(id))).catch(() => setError("Draf belum dapat dibuat di perangkat ini."));
  }, [router, actor]);

  return error ? <p role="alert">{error}</p> : <p className="text-muted">Menyiapkan draf…</p>;
}
