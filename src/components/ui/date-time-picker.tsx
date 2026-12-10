"use client";

import { CalendarDays, ChevronLeft, ChevronRight, Clock, Minus, Plus } from "lucide-react";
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

const HOURS = Array.from({ length: 24 }, (_, i) => i);
const MINUTE_STEPS = Array.from({ length: 12 }, (_, i) => i * 5);

function TimeCell({ label, on, onClick }: { label: string; on: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={cn(
        "inline-flex h-10 cursor-pointer items-center justify-center rounded-[3px] text-sm tabular-nums transition-colors",
        on ? "bg-primary font-semibold text-primary-foreground" : "bg-background/40 hover:bg-surface",
      )}
    >
      {label}
    </button>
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

  const setPart = (part: "h" | "min", n: number) => {
    const cur = parsed ?? { h: 0, min: 0 };
    const next = { ...cur, [part]: n };
    onChange(formatTime(next.h, next.min));
  };

  /** Moves by whole minutes, wrapping around midnight. */
  const step = (delta: number) => {
    const cur = parsed ?? { h: 0, min: 0 };
    const total = (((cur.h * 60 + cur.min + delta) % 1440) + 1440) % 1440;
    onChange(formatTime(Math.floor(total / 60), total % 60));
  };

  return (
    <div ref={ref} className="relative">
      <Trigger id={id} open={open} onClick={() => setOpen(!open)} placeholder={placeholder} icon={<Clock className="size-5" />}>
        {parsed ? formatTime(parsed.h, parsed.min) : ""}
      </Trigger>
      {open ? (
        <div role="dialog" aria-label="Pilih jam" className={cn(panel, "w-[19.5rem] max-w-[calc(100vw-2rem)]")}>
          <div className="mb-3 flex items-center justify-between gap-3 rounded-[3px] bg-background/50 px-3 py-2">
            <button
              type="button"
              aria-label="Kurangi satu menit"
              onClick={() => step(-1)}
              className="inline-flex size-10 cursor-pointer items-center justify-center rounded-[3px] hover:bg-surface"
            >
              <Minus className="size-5" aria-hidden="true" />
            </button>
            <p className="font-mono text-3xl font-semibold tabular-nums tracking-wider" aria-live="polite">
              {parsed ? formatTime(parsed.h, parsed.min) : "--:--"}
            </p>
            <button
              type="button"
              aria-label="Tambah satu menit"
              onClick={() => step(1)}
              className="inline-flex size-10 cursor-pointer items-center justify-center rounded-[3px] hover:bg-surface"
            >
              <Plus className="size-5" aria-hidden="true" />
            </button>
          </div>

          <p className="pb-1.5 font-mono text-[11px] uppercase tracking-wider text-muted">Jam</p>
          <div className="grid grid-cols-6 gap-1">
            {HOURS.map((h) => (
              <TimeCell key={h} label={String(h).padStart(2, "0")} on={parsed?.h === h} onClick={() => setPart("h", h)} />
            ))}
          </div>

          <p className="pb-1.5 pt-3 font-mono text-[11px] uppercase tracking-wider text-muted">Menit</p>
          <div className="grid grid-cols-6 gap-1">
            {MINUTE_STEPS.map((m) => (
              <TimeCell key={m} label={String(m).padStart(2, "0")} on={parsed?.min === m} onClick={() => setPart("min", m)} />
            ))}
          </div>

          <div className="mt-3 flex items-center justify-between border-t border-border pt-2">
            {clearable && value ? (
              <button
                type="button"
                className={footerBtn}
                onClick={() => {
                  onChange("");
                  setOpen(false);
                }}
              >
                Hapus
              </button>
            ) : (
              <button
                type="button"
                className={footerBtn}
                onClick={() => {
                  const now = new Date();
                  onChange(formatTime(now.getHours(), now.getMinutes()));
                }}
              >
                Sekarang
              </button>
            )}
            <button type="button" className={footerBtn} onClick={() => setOpen(false)}>Selesai</button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
