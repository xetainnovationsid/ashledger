"use client";

import { useEffect } from "react";
import { ensureReferenceSeeded } from "@/lib/db/reference-store";
import { refreshSessionRole } from "@/lib/supabase/client";

/** Prepares local storage once per page load and keeps the cached session role synced with Supabase. */
export function Bootstrap() {
  useEffect(() => {
    ensureReferenceSeeded().catch(() => {
      /* storage unavailable (e.g. private mode): pages fall back to the built-in placeholder */
    });
    void refreshSessionRole().catch(() => {});

    const onFocusOrVisible = () => {
      if (document.visibilityState === "visible") {
        void refreshSessionRole().catch(() => {});
      }
    };
    window.addEventListener("focus", onFocusOrVisible);
    window.addEventListener("online", onFocusOrVisible);
    document.addEventListener("visibilitychange", onFocusOrVisible);
    return () => {
      window.removeEventListener("focus", onFocusOrVisible);
      window.removeEventListener("online", onFocusOrVisible);
      document.removeEventListener("visibilitychange", onFocusOrVisible);
    };
  }, []);
  return null;
}
