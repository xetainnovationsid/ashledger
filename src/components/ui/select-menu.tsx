"use client";

import { Check, ChevronsUpDown, Search, X } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { cn, inputClass } from "@/components/ui";
import { filterOptions, moveIndex, typeAheadIndex, type MenuOption } from "@/lib/select-menu";

export type { MenuOption };

/**
 * Pop-up menu following the Apple HIG: a button that shows the current choice, a menu that opens right under it with a
 * checkmark on the chosen row, 44 pt rows, a search field when the list is long, and full keyboard support.
 * Replaces the native <select>/<datalist> popups, whose look cannot be controlled and which are hard to use on a phone.
 */
export function SelectMenu({
  id,
  value,
  onChange,
  options,
  placeholder = "Pilih",
  /** Show a search field above the list (use from about 8 options). */
  searchable = false,
  /** Let the user keep text that is not in the list ("Gunakan “…”"). Needs searchable. */
  allowCustom = false,
  /** Label of a first row that clears the choice. Leave out when a choice is required. */
  clearLabel,
  searchPlaceholder = "Cari",
  ariaLabel,
  disabled = false,
}: {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  options: readonly MenuOption[];
  placeholder?: string;
  searchable?: boolean;
  allowCustom?: boolean;
  clearLabel?: string;
  searchPlaceholder?: string;
  ariaLabel?: string;
  disabled?: boolean;
}) {
  const uid = useId();
  const listId = `${uid}-list`;
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(-1);
  const [flip, setFlip] = useState(false);
  const [maxH, setMaxH] = useState(320);
  const [focusBack, setFocusBack] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const typed = useRef({ text: "", at: 0 });

  const selected = options.find((o) => o.value === value);
  const shown = useMemo(() => (searchable ? filterOptions(options, query) : [...options]), [options, query, searchable]);
  const custom = allowCustom && searchable ? query.trim() : "";
  const hasExact = custom !== "" && options.some((o) => o.label.toLowerCase() === custom.toLowerCase());

  // Rows in order: optional "clear", the options, then the custom entry.
  type Row = { key: string; value: string; label: string; detail?: string; kind: "clear" | "option" | "custom" };
  const rows: Row[] = useMemo(() => {
    const r: Row[] = [];
    if (clearLabel && !query.trim()) r.push({ key: "clear", value: "", label: clearLabel, kind: "clear" });
    for (const o of shown) r.push({ key: `o-${o.value}`, value: o.value, label: o.label, detail: o.detail, kind: "option" });
    if (custom && !hasExact) r.push({ key: "custom", value: custom, label: `Gunakan “${custom}”`, kind: "custom" });
    return r;
  }, [clearLabel, query, shown, custom, hasExact]);

  function openMenu() {
    // Place the menu under the button, or above it when there is not enough room below.
    if (root.current) {
      const r = root.current.getBoundingClientRect();
      const below = window.innerHeight - r.bottom - 16;
      const above = r.top - 16;
      const up = below < 240 && above > below;
      setFlip(up);
      setMaxH(Math.max(180, Math.min(360, up ? above : below)));
    }
    // Start on the chosen row, so the keyboard continues from where the user is.
    const first: Row[] = clearLabel ? [{ key: "clear", value: "", label: clearLabel, kind: "clear" }] : [];
    const all = [...first, ...options.map((o) => ({ key: `o-${o.value}`, value: o.value, label: o.label, kind: "option" as const }))];
    const i = all.findIndex((r) => r.kind === "option" && r.value === value);
    setActive(i >= 0 ? i : all.length > 0 ? 0 : -1);
    setQuery("");
    setOpen(true);
  }

  function close(refocus = true) {
    setOpen(false);
    setQuery("");
    setActive(-1);
    if (refocus) setFocusBack((n) => n + 1);
  }

  function commit(row: Row) {
    onChange(row.value);
    close();
  }

  // Focus follows the menu: into the search field (or list) on open, back to the button on close.
  useEffect(() => {
    if (open) (searchable ? search.current : list.current)?.focus({ preventScroll: true });
  }, [open, searchable]);

  useEffect(() => {
    if (focusBack > 0) trigger.current?.focus();
  }, [focusBack]);

  useEffect(() => {
    if (!open) return;
    const down = (e: MouseEvent | TouchEvent) => {
      if (root.current && !root.current.contains(e.target as Node)) {
        setOpen(false);
        setQuery("");
        setActive(-1);
      }
    };
    document.addEventListener("mousedown", down);
    document.addEventListener("touchstart", down);
    return () => {
      document.removeEventListener("mousedown", down);
      document.removeEventListener("touchstart", down);
    };
  }, [open]);

  useEffect(() => {
    if (open && active >= 0) document.getElementById(`${uid}-r${active}`)?.scrollIntoView({ block: "nearest" });
  }, [open, active, uid]);

  function onMenuKey(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown" || e.key === "ArrowUp" || e.key === "Home" || e.key === "End") {
      e.preventDefault();
      setActive((a) => moveIndex(a, rows.length, e.key as "ArrowDown" | "ArrowUp" | "Home" | "End"));
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (active >= 0 && rows[active]) commit(rows[active]);
    } else if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      close();
    } else if (e.key === "Tab") {
      close(false);
    } else if (!searchable && e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      // Type-ahead on short lists without a search field.
      const now = Date.now();
      typed.current = { text: (now - typed.current.at > 700 ? "" : typed.current.text) + e.key, at: now };
      const i = typeAheadIndex(rows, typed.current.text, typed.current.text.length > 1 ? active - 1 : active);
      if (i >= 0) setActive(i);
    }
  }

  function onTriggerKey(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      openMenu();
    }
  }

  return (
    <div ref={root} className="relative">
      <button
        ref={trigger}
        id={id}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-label={ariaLabel}
        onClick={() => (open ? close() : openMenu())}
        onKeyDown={onTriggerKey}
        className={cn(inputClass, "flex cursor-pointer items-center justify-between gap-3 text-left", open && "border-primary ring-4 ring-primary/20")}
      >
        <span className={cn("truncate", !value && "text-muted/70")}>{selected?.label ?? (value || placeholder)}</span>
        <ChevronsUpDown className="size-4 shrink-0 text-muted" aria-hidden="true" />
      </button>

      {open ? (
        <div
          className={cn(
            "animate-menu-in absolute left-0 right-0 z-50 overflow-hidden rounded-2xl border border-border/70 bg-surface-elevated/90 backdrop-blur-xl shadow-[var(--shadow-float)]",
            flip ? "bottom-full mb-2 origin-bottom" : "top-full mt-2 origin-top",
          )}
        >
          {searchable ? (
            <div className="border-b border-border/60 p-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden="true" />
                <input
                  ref={search}
                  type="text"
                  role="combobox"
                  aria-expanded="true"
                  aria-controls={listId}
                  aria-activedescendant={active >= 0 ? `${uid}-r${active}` : undefined}
                  aria-autocomplete="list"
                  aria-label={searchPlaceholder}
                  autoComplete="off"
                  autoCapitalize="off"
                  spellCheck={false}
                  enterKeyHint="done"
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setActive(0);
                  }}
                  onKeyDown={onMenuKey}
                  placeholder={searchPlaceholder}
                  className="h-10 w-full rounded-xl bg-foreground/[0.07] pl-9 pr-9 text-base text-foreground placeholder:text-muted/70 focus:outline-none focus:ring-2 focus:ring-primary/40"
                />
                {query ? (
                  <button
                    type="button"
                    aria-label="Hapus pencarian"
                    onClick={() => {
                      setQuery("");
                      search.current?.focus();
                    }}
                    className="absolute right-1.5 top-1/2 inline-flex size-7 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-muted hover:text-foreground"
                  >
                    <X className="size-4" aria-hidden="true" />
                  </button>
                ) : null}
              </div>
            </div>
          ) : null}

          <div
            ref={list}
            id={listId}
            role="listbox"
            tabIndex={searchable ? -1 : 0}
            aria-label={ariaLabel ?? placeholder}
            aria-activedescendant={!searchable && active >= 0 ? `${uid}-r${active}` : undefined}
            onKeyDown={searchable ? undefined : onMenuKey}
            style={{ maxHeight: maxH }}
            className="overflow-y-auto overscroll-contain p-1.5 focus:outline-none"
          >
            {rows.length === 0 ? (
              <p className="px-3 py-6 text-center text-sm text-muted">Tidak ada yang cocok.</p>
            ) : (
              rows.map((r, i) => {
                const chosen = r.kind === "option" ? r.value === value : r.kind === "clear" ? value === "" : false;
                return (
                  <div
                    key={r.key}
                    id={`${uid}-r${i}`}
                    role="option"
                    aria-selected={chosen}
                    onMouseMove={() => active !== i && setActive(i)}
                    onClick={() => commit(r)}
                    className={cn(
                      "flex min-h-11 cursor-pointer select-none items-center gap-2 rounded-xl px-2.5 py-2 text-base text-foreground",
                      active === i && "bg-primary/15",
                      r.kind === "clear" && "text-muted",
                      r.kind === "custom" && "text-primary",
                    )}
                  >
                    <span className="flex size-5 shrink-0 items-center justify-center text-primary" aria-hidden="true">
                      {chosen ? <Check className="size-4" strokeWidth={2.75} /> : null}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className={cn("block truncate", chosen && "font-semibold")}>{r.label}</span>
                      {r.detail ? <span className="block truncate text-sm text-muted">{r.detail}</span> : null}
                    </span>
                  </div>
                );
              })
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
