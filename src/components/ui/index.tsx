import { cva, type VariantProps } from "class-variance-authority";
import { clsx, type ClassValue } from "clsx";
import { Search, X } from "lucide-react";
import { BackButton } from "@/components/back-button";
import { twMerge } from "tailwind-merge";
import type {
  ButtonHTMLAttributes,
  HTMLAttributes,
  InputHTMLAttributes,
  ReactNode,
  TableHTMLAttributes,
  TdHTMLAttributes,
  ThHTMLAttributes,
} from "react";

export const cn = (...v: ClassValue[]) => twMerge(clsx(v));

/**
 * Buttons follow the Apple HIG: hit regions of at least 44 pt, a visible press state, and style (not size) carries
 * hierarchy. "primary" is the prominent style (use one or two per view), "secondary" a gray fill, "ghost" plain text,
 * "danger" is the destructive role and is never the prominent action.
 */
const button = cva(
  "inline-flex cursor-pointer select-none items-center justify-center gap-2 rounded-full font-semibold transition-[background-color,opacity,transform] duration-150 active:scale-[0.97] active:opacity-85 disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-40",
  {
    variants: {
      variant: {
        primary: "bg-primary text-primary-foreground hover:brightness-110",
        secondary: "bg-surface-elevated text-foreground hover:brightness-95 dark:hover:brightness-125",
        ghost: "text-primary hover:bg-primary/10",
        danger: "bg-danger text-danger-foreground hover:brightness-110",
        "danger-outline": "bg-danger-bg text-danger hover:brightness-95 dark:hover:brightness-125",
      },
      size: {
        md: "min-h-12 px-6 text-base",
        sm: "min-h-11 px-4 text-sm",
      },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
);

export function Button({
  className,
  variant,
  size,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & VariantProps<typeof button>) {
  return <button type="button" className={cn(button({ variant, size }), className)} {...props} />;
}

export const buttonClass = (
  variant: VariantProps<typeof button>["variant"] = "primary",
  size: VariantProps<typeof button>["size"] = "md",
) => button({ variant, size });

export { BackButton };

/** Uniform input, select dropdown, and textarea styling with generous 48px field touch targets. */
export const inputClass =
  "min-h-12 w-full rounded-xl border border-border bg-surface px-4 text-base text-foreground transition-[border-color,box-shadow] placeholder:text-muted/60 hover:border-muted/60 focus:border-primary focus:outline-none focus:ring-4 focus:ring-primary/20 disabled:cursor-not-allowed disabled:bg-surface-elevated disabled:opacity-70";

export const selectClass = cn(inputClass, "select-ledger appearance-none cursor-pointer");

export const textareaClass = cn(inputClass, "min-h-24 py-3 leading-relaxed");

/** Standardized search input with leading icon and accessible clear button. */
export function SearchInput({
  value,
  onClear,
  className,
  clearLabel = "Hapus pencarian",
  ...props
}: Omit<InputHTMLAttributes<HTMLInputElement>, "type"> & {
  value: string;
  onClear: () => void;
  clearLabel?: string;
}) {
  return (
    <div className="relative">
      <Search
        className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted"
        aria-hidden="true"
      />
      <input
        type="search"
        value={value}
        className={cn(
          inputClass,
          "pl-10 pr-10 [&::-webkit-search-cancel-button]:hidden [&::-webkit-search-decoration]:hidden",
          className,
        )}
        {...props}
      />
      {value ? (
        <button
          type="button"
          onClick={onClear}
          aria-label={clearLabel}
          className="absolute top-1/2 right-2 inline-flex size-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-muted transition-colors hover:bg-surface hover:text-foreground"
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      ) : null}
    </div>
  );
}

/** Standardized filter toggle chip with optional numeric count badge. */
export function FilterChip({
  active,
  count,
  className,
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  active: boolean;
  count?: number;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      className={cn(
        "inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-full border px-4 py-1.5 text-sm font-medium transition-colors active:scale-[0.97]",
        active
          ? "border-primary bg-primary text-primary-foreground"
          : "border-border bg-surface text-muted hover:text-foreground",
        className,
      )}
      {...props}
    >
      <span>{children}</span>
      {count !== undefined ? <span className="font-mono text-xs tabular-nums opacity-80">{count}</span> : null}
    </button>
  );
}

export function Field({
  label,
  description,
  hint,
  error,
  required,
  need,
  htmlFor,
  children,
}: {
  label: string;
  description?: ReactNode;
  hint?: ReactNode;
  error?: string;
  /** Same as need="wajib". */
  required?: boolean;
  /** How binding the field is: "wajib" (before submitting), "wajib_tutup" (before closing; blank needs a reason), "opsional". */
  need?: FieldNeed;
  htmlFor?: string;
  children: ReactNode;
}) {
  const level = need ?? (required ? "wajib" : undefined);
  return (
    <div
      className={cn(
        "space-y-1.5",
        // A blank required control turns red; the message below says what to do.
        error && "[&_input]:!border-danger [&_select]:!border-danger [&_textarea]:!border-danger [&_button]:!border-danger",
      )}
    >
      <label htmlFor={htmlFor} className="flex flex-wrap items-center gap-2 text-base font-medium tracking-[-0.01em] text-foreground">
        <span>{label}</span>
        {level ? <NeedTag need={level} /> : null}
        {hint ? <Hint>{hint}</Hint> : null}
      </label>
      {description ? <p className="text-sm leading-relaxed text-muted">{description}</p> : null}
      {children}
      {error ? (
        <p role="alert" className="text-sm font-medium text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export type FieldNeed = "wajib" | "wajib_tutup" | "opsional";

const NEED_LABEL: Record<FieldNeed, string> = {
  wajib: "Wajib",
  wajib_tutup: "Wajib saat ditutup",
  opsional: "Opsional",
};

/** Small text tag that says whether a field may be skipped. Text, not colour alone. */
export function NeedTag({ need }: { need: FieldNeed }) {
  return (
    <span
      className={cn(
        "rounded-full px-2 py-0.5 text-xs font-medium",
        need === "wajib" && "bg-danger-bg text-danger",
        need === "wajib_tutup" && "bg-notice-bg text-notice-fg",
        need === "opsional" && "bg-surface-elevated text-muted",
      )}
    >
      {NEED_LABEL[need]}
    </span>
  );
}

/** Tooltip-style explanation that also works on touch screens (tap to open). */
export function Hint({ children }: { children: ReactNode }) {
  return (
    <details className="group relative inline-block font-normal">
      <summary
        aria-label="Penjelasan"
        className="inline-flex size-6 cursor-pointer list-none items-center justify-center rounded-full border border-border bg-surface font-mono text-xs text-muted transition-colors hover:border-foreground/40 hover:text-foreground group-open:border-primary group-open:bg-primary group-open:text-primary-foreground [&::-webkit-details-marker]:hidden"
      >
        ?
      </summary>
      <div className="animate-step-enter absolute left-0 z-20 mt-2 w-72 max-w-[80vw] rounded-xl border border-border bg-surface p-3.5 text-sm font-normal leading-relaxed text-foreground shadow-lg">
        {children}
      </div>
    </details>
  );
}

const badge = cva(
  "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold",
  {
    variants: {
      tone: {
        neutral: "border-transparent bg-surface-elevated text-muted",
        info: "border-transparent bg-primary/12 text-primary",
        notice: "border-transparent bg-notice-bg text-notice-fg",
        success: "border-transparent bg-success-bg text-success-fg",
      },
    },
    defaultVariants: { tone: "neutral" },
  },
);

export function Badge({
  tone,
  className,
  children,
}: VariantProps<typeof badge> & { className?: string; children: ReactNode }) {
  return <span className={cn(badge({ tone }), className)}>{children}</span>;
}

export function Card({ className, children, ...props }: HTMLAttributes<HTMLElement>) {
  return (
    <section
      className={cn(
        "rounded-2xl border border-border/70 bg-surface p-5 shadow-[var(--shadow-card)] sm:p-6",
        className,
      )}
      {...props}
    >
      {children}
    </section>
  );
}

/** Standardized header inside an Information Card for clear section hierarchy. */
export function CardHeader({
  eyebrow,
  title,
  description,
  action,
  className,
}: {
  eyebrow?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between", className)}>
      <div className="space-y-1">
        {eyebrow ? (
          <p className="text-sm font-medium text-muted">{eyebrow}</p>
        ) : null}
        <h2 className="text-xl font-semibold tracking-[-0.015em] text-foreground">{title}</h2>
        {description ? <p className="max-w-3xl text-sm leading-relaxed text-muted">{description}</p> : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}

/** Standardized page-level title block for consistent typography and spacing across all routes. */
export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
  back,
  className,
}: {
  eyebrow?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  back?: string;
  className?: string;
}) {
  return (
    <header className={cn("pb-2", className)}>
      {back && <div className="mb-4"><BackButton href={back} /></div>}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-2">
          {eyebrow ? (
            <p className="text-sm font-semibold text-primary">{eyebrow}</p>
          ) : null}
          <h1 className="text-[1.75rem] font-bold leading-tight tracking-[-0.025em] text-foreground sm:text-[2.125rem]">{title}</h1>
          {description ? (
            <p className="max-w-3xl text-base leading-relaxed text-muted">{description}</p>
          ) : null}
        </div>
        {actions ? <div className="flex flex-wrap items-center gap-2.5 shrink-0">{actions}</div> : null}
      </div>
    </header>
  );
}

const statCard = cva("h-full rounded-2xl border p-4 shadow-[var(--shadow-card)] sm:p-5", {
  variants: {
    tone: {
      default: "border-border/70 bg-surface",
      primary: "border-primary/40 bg-surface",
      notice: "border-notice-fg/30 bg-notice-bg",
    },
  },
  defaultVariants: { tone: "default" },
});

/** Standardized Statistics Card with tabular numeric emphasis and optional metadata caption. */
export function StatCard({
  label,
  value,
  detail,
  tone = "default",
  icon,
  className,
}: VariantProps<typeof statCard> & {
  label: ReactNode;
  value: ReactNode;
  detail?: ReactNode;
  icon?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn(statCard({ tone }), className)}>
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm font-medium text-muted">{label}</p>
        {icon ? <span className="text-muted" aria-hidden="true">{icon}</span> : null}
      </div>
      <p
        className={cn(
          "mt-2 break-words text-2xl font-bold tracking-[-0.02em] tabular-nums sm:text-3xl",
          tone === "notice" ? "text-notice-fg" : "text-foreground",
        )}
      >
        {value}
      </p>
      {detail ? <p className="mt-1.5 text-xs leading-relaxed text-muted sm:text-sm">{detail}</p> : null}
    </div>
  );
}

const alertStyles = cva(
  "flex flex-col gap-3 rounded-2xl border px-5 py-4 text-sm leading-relaxed sm:flex-row sm:items-center sm:justify-between sm:text-base",
  {
    variants: {
      tone: {
        neutral: "border-border/70 bg-surface text-foreground",
        info: "border-primary/25 bg-primary/10 text-foreground",
        notice: "border-notice-fg/25 bg-notice-bg text-notice-fg",
        success: "border-success-fg/25 bg-success-bg text-success-fg",
      },
    },
    defaultVariants: { tone: "info" },
  },
);

/** Standardized Alert / Notice banner for warnings, revision notes, and archival disclaimers. */
export function Alert({
  tone = "info",
  title,
  action,
  role,
  className,
  children,
  ...props
}: HTMLAttributes<HTMLDivElement> &
  VariantProps<typeof alertStyles> & {
    title?: ReactNode;
    action?: ReactNode;
  }) {
  const resolvedRole = role ?? (tone === "notice" ? "alert" : "status");
  return (
    <div role={resolvedRole} className={cn(alertStyles({ tone }), className)} {...props}>
      <div className="max-w-3xl space-y-1">
        {title ? <p className="font-semibold">{title}</p> : null}
        <div>{children}</div>
      </div>
      {action ? <div className="shrink-0 self-start sm:self-center">{action}</div> : null}
    </div>
  );
}

/** Responsive data table primitives with consistent header contrast, spacing, and numeric alignment. */
export function Table({
  className,
  wrapperClassName,
  children,
  ...props
}: TableHTMLAttributes<HTMLTableElement> & { wrapperClassName?: string }) {
  return (
    <div className={cn("overflow-x-auto rounded-2xl border border-border/70 bg-surface shadow-[var(--shadow-card)]", wrapperClassName)}>
      <table className={cn("w-full border-collapse text-left text-sm sm:text-base", className)} {...props}>
        {children}
      </table>
    </div>
  );
}

export function TableHead({ className, children, ...props }: HTMLAttributes<HTMLTableSectionElement>) {
  return (
    <thead
      className={cn("border-b border-border bg-surface-elevated/60 text-xs font-semibold text-muted", className)}
      {...props}
    >
      {children}
    </thead>
  );
}

export function TableBody({ className, children, ...props }: HTMLAttributes<HTMLTableSectionElement>) {
  return (
    <tbody className={cn("divide-y divide-border/70", className)} {...props}>
      {children}
    </tbody>
  );
}

export function TableRow({ className, children, ...props }: HTMLAttributes<HTMLTableRowElement>) {
  return (
    <tr className={cn("transition-colors hover:bg-surface-elevated/50", className)} {...props}>
      {children}
    </tr>
  );
}

export function Th({
  numeric = false,
  className,
  children,
  ...props
}: ThHTMLAttributes<HTMLTableCellElement> & { numeric?: boolean }) {
  return (
    <th
      scope="col"
      className={cn(
        "px-4 py-3 font-medium whitespace-nowrap",
        numeric ? "text-right" : "text-left",
        className,
      )}
      {...props}
    >
      {children}
    </th>
  );
}

export function Td({
  numeric = false,
  className,
  children,
  ...props
}: TdHTMLAttributes<HTMLTableCellElement> & { numeric?: boolean }) {
  return (
    <td
      className={cn(
        "px-4 py-3 align-top text-foreground",
        numeric ? "text-right font-mono tabular-nums whitespace-nowrap" : "text-left",
        className,
      )}
      {...props}
    >
      {children}
    </td>
  );
}
