"use client";

import { useEffect } from "react";
import { ensureReferenceSeeded } from "@/lib/db/reference-store";

/** Prepares local storage once per page load (seeds the flagged placeholder reference version). Renders nothing. */
export function Bootstrap() {
  useEffect(() => {
    ensureReferenceSeeded().catch(() => {
      /* storage unavailable (e.g. private mode): pages fall back to the built-in placeholder */
    });
  }, []);
  return null;
}
