"use client";

import { CalendarDays, Check, ChevronLeft, ChevronRight, Clock, X } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { cn, inputClass } from "@/components/ui";
import {
  formatIsoId,
  formatTime,
  MONTHS_ID,
  monthGrid,
  parseIso,
  parseTime,
  shiftMonth,
  todayIso,
  WEEKDAYS_ID,
} from "@/lib/calendar";

/** Opens a floating panel under a trigger button; closes on outside click or Escape. */
function usePopover() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent | TouchEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("touchstart", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("touchstart", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return { open, setOpen, ref };
}

function Trigger({
  id,
  open,
  onClick,
  placeholder,
  icon,
  children,
  ariaLabel,
}: {
  id?: string;
  open: boolean;
  onClick: () => void;
  placeholder: string;
  icon: ReactNode;
  children: string;
  ariaLabel?: string;
}) {
  return (
    <button
      id={id}
      type="button"
      aria-haspopup="dialog"
      aria-expanded={open}
      aria-label={ariaLabel}
      onClick={onClick}
      className={cn(inputClass, "flex cursor-pointer items-center justify-between gap-3 text-left", !children && "text-muted/70")}
    >
      <span className="truncate">{children || placeholder}</span>
      <span className="shrink-0 text-muted" aria-hidden="true">{icon}</span>
    </button>
  );
}

const panel =
  "absolute left-0 top-full z-50 mt-2 rounded-[3px] border border-border bg-surface-elevated p-3 shadow-[0_12px_32px_rgba(3,10,38,0.55)]";
const footerBtn =
  "min-h-10 rounded-[3px] px-3 text-sm font-medium text-primary transition-colors hover:bg-primary/10";

export function DatePicker({
  id,
  value,
  onChange,
  clearable = false,
  placeholder = "Pilih tanggal",
}: {
  id?: string;
  /** ISO date "YYYY-MM-DD", or "" for none. */
  value: string;
  onChange: (iso: string) => void;
  clearable?: boolean;
  placeholder?: string;
}) {
  const { open, setOpen, ref } = usePopover();
  const [view, setView] = useState(() => {
    const p = parseIso(value) ?? parseIso(todayIso())!;
    return { y: p.y, m: p.m };
  });
  const today = todayIso();

  const toggle = () => {
    if (!open) {
      const p = parseIso(value) ?? parseIso(todayIso())!;
      setView({ y: p.y, m: p.m });
    }
    setOpen(!open);
  };

  const pick = (iso: string) => {
    onChange(iso);
    setOpen(false);
  };

  return (
    <div ref={ref} className="relative">
      <Trigger id={id} open={open} onClick={toggle} placeholder={placeholder} icon={<CalendarDays className="size-5" />}>
        {formatIsoId(value)}
      </Trigger>
      {open ? (
        <div role="dialog" aria-label="Pilih tanggal" className={cn(panel, "w-[19.5rem] max-w-[calc(100vw-2rem)]")}>
          <div className="mb-2 flex items-center justify-between">
            <button
              type="button"
              aria-label="Bulan sebelumnya"
              onClick={() => setView((v) => shiftMonth(v.y, v.m, -1))}
              className="inline-flex size-10 cursor-pointer items-center justify-center rounded-[3px] hover:bg-surface"
            >
              <ChevronLeft className="size-5" aria-hidden="true" />
            </button>
            <p className="text-sm font-semibold" aria-live="polite">
              {MONTHS_ID[view.m - 1]} {view.y}
            </p>
            <button
              type="button"
              aria-label="Bulan berikutnya"
              onClick={() => setView((v) => shiftMonth(v.y, v.m, 1))}
              className="inline-flex size-10 cursor-pointer items-center justify-center rounded-[3px] hover:bg-surface"
            >
              <ChevronRight className="size-5" aria-hidden="true" />
            </button>
          </div>
          <div className="grid grid-cols-7 text-center font-mono text-[11px] uppercase tracking-wider text-muted">
            {WEEKDAYS_ID.map((d) => (
              <span key={d} className="py-1.5">{d}</span>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-y-0.5">
            {monthGrid(view.y, view.m).map((c) => {
              const selected = c.iso === value;
              return (
                <button
                  key={c.iso}
                  type="button"
                  aria-label={formatIsoId(c.iso)}
                  aria-pressed={selected}
                  aria-current={c.iso === today ? "date" : undefined}
                  onClick={() => pick(c.iso)}
                  className={cn(
                    "inline-flex size-10 cursor-pointer items-center justify-center rounded-[3px] text-sm transition-colors",
                    selected ? "bg-primary font-semibold text-primary-foreground" : "hover:bg-surface",
                    !c.inMonth && !selected && "text-muted/55",
                    c.iso === today && !selected && "border border-primary/60 text-primary",
                  )}
                >
                  {c.day}
                </button>
              );
            })}
          </div>
          <div className="mt-2 flex items-center justify-between border-t border-border pt-2">
            {clearable && value ? (
              <button type="button" className={footerBtn} onClick={() => pick("")}>Hapus</button>
            ) : (
              <span />
            )}
            <button type="button" className={footerBtn} onClick={() => pick(today)}>Hari ini</button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

const ITEM_H = 44; // px per wheel row
const VISIBLE_ROWS = 5;
const HOURS = Array.from({ length: 24 }, (_, i) => i);
const MINUTES = Array.from({ length: 60 }, (_, i) => i);

/** iOS-style wheel: scroll-snap column whose centered row is the value. */
function WheelColumn({
  label,
  values,
  selected,
  onChange,
}: {
  label: string;
  values: number[];
  selected: number;
  onChange: (n: number) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const pad = ((VISIBLE_ROWS - 1) / 2) * ITEM_H;

  // Keep the wheel in sync with the value (initial position and external changes).
  useEffect(() => {
    const el = ref.current;
    if (el && Math.abs(el.scrollTop - selected * ITEM_H) > 1) el.scrollTop = selected * ITEM_H;
  }, [selected]);

  useEffect(() => () => clearTimeout(timer.current), []);

  const settle = () => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const el = ref.current;
      if (!el) return;
      const idx = Math.min(values.length - 1, Math.max(0, Math.round(el.scrollTop / ITEM_H)));
      if (values[idx] !== selected) onChange(values[idx]);
    }, 80);
  };

  const mask = "linear-gradient(to bottom, transparent, black 32%, black 68%, transparent)";

  return (
    <div
      ref={ref}
      role="listbox"
      aria-label={label}
      tabIndex={0}
      onScroll={settle}
      onKeyDown={(e) => {
        if (e.key === "ArrowDown" || e.key === "ArrowUp") {
          e.preventDefault();
          const next = Math.min(values.length - 1, Math.max(0, selected + (e.key === "ArrowDown" ? 1 : -1)));
          ref.current?.scrollTo({ top: next * ITEM_H, behavior: "smooth" });
        }
      }}
      className="relative z-10 w-20 snap-y snap-mandatory overflow-y-auto [scrollbar-width:none] focus-visible:outline-none [&::-webkit-scrollbar]:hidden"
      style={{ height: ITEM_H * VISIBLE_ROWS, paddingBlock: pad, WebkitMaskImage: mask, maskImage: mask }}
    >
      {values.map((n) => {
        const on = n === selected;
        return (
          <div
            key={n}
            role="option"
            aria-selected={on}
            onClick={() => ref.current?.scrollTo({ top: n * ITEM_H, behavior: "smooth" })}
            style={{ height: ITEM_H }}
            className={cn(
              "flex cursor-pointer snap-center items-center justify-center tabular-nums transition-[color,font-size] duration-100",
              on ? "text-2xl font-semibold text-foreground" : "text-xl text-muted/70",
            )}
          >
            {String(n).padStart(2, "0")}
          </div>
        );
      })}
    </div>
  );
}

export function TimePicker({
  id,
  value,
  onChange,
  clearable = true,
  placeholder = "Pilih jam",
}: {
  id?: string;
  /** "HH:MM" (24 hour), or "" for none. */
  value: string;
  onChange: (time: string) => void;
  clearable?: boolean;
  placeholder?: string;
}) {
  const { open, setOpen, ref } = usePopover();
  const parsed = parseTime(value);
  const [draft, setDraft] = useState({ h: 0, min: 0 });

  const toggle = () => {
    if (!open) {
      const now = new Date();
      setDraft(parsed ?? { h: now.getHours(), min: now.getMinutes() });
    }
    setOpen(!open);
  };

  const circle =
    "inline-flex size-10 cursor-pointer items-center justify-center rounded-full transition-colors";

  return (
    <div ref={ref} className="relative">
      <Trigger id={id} open={open} onClick={toggle} placeholder={placeholder} icon={<Clock className="size-5" />}>
        {parsed ? formatTime(parsed.h, parsed.min) : ""}
      </Trigger>
      {open ? (
        <div role="dialog" aria-label="Pilih jam" className={cn(panel, "w-[17rem] max-w-[calc(100vw-2rem)] p-4")}>
          <div className="flex items-center justify-between">
            <button
              type="button"
              aria-label="Batal"
              onClick={() => setOpen(false)}
              className={cn(circle, "border border-border bg-background/60 text-foreground hover:bg-surface")}
            >
              <X className="size-5" aria-hidden="true" />
            </button>
            <p className="text-sm font-semibold">Jam kejadian</p>
            <button
              type="button"
              aria-label="Terapkan jam"
              onClick={() => {
                onChange(formatTime(draft.h, draft.min));
                setOpen(false);
              }}
              className={cn(circle, "bg-primary text-primary-foreground hover:bg-primary/90")}
            >
              <Check className="size-5" aria-hidden="true" />
            </button>
          </div>

          <div className="relative mt-3 flex items-center justify-center gap-1" style={{ height: ITEM_H * VISIBLE_ROWS }}>
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 rounded-[10px] border border-primary/35 bg-primary/15"
              style={{ height: ITEM_H }}
            />
            <WheelColumn label="Jam" values={HOURS} selected={draft.h} onChange={(h) => setDraft((d) => ({ ...d, h }))} />
            <span aria-hidden="true" className="relative z-10 pb-0.5 text-2xl font-semibold text-foreground">:</span>
            <WheelColumn label="Menit" values={MINUTES} selected={draft.min} onChange={(min) => setDraft((d) => ({ ...d, min }))} />
          </div>

          {clearable && value ? (
            <div className="mt-2 flex justify-center">
              <button
                type="button"
                className={footerBtn}
                onClick={() => {
                  onChange("");
                  setOpen(false);
                }}
              >
                Hapus jam
              </button>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
