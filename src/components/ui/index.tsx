import { cva, type VariantProps } from "class-variance-authority";
import { clsx, type ClassValue } from "clsx";
import { ArrowLeft, Search, X } from "lucide-react";
import Link from "next/link";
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

/** Large touch targets (min 48px) for field use, crisp architectural geometry without glow or bloat. */
const button = cva(
  "inline-flex cursor-pointer items-center justify-center gap-2 rounded-[3px] font-medium transition-colors duration-150 active:translate-y-[0.5px] disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-45",
  {
    variants: {
      variant: {
        primary: "bg-primary text-primary-foreground hover:bg-primary/90",
        secondary: "border border-border bg-surface text-foreground hover:border-foreground/35 hover:bg-surface-elevated",
        ghost: "text-primary hover:bg-primary/10",
        danger: "bg-[#dc2626] text-white hover:bg-[#b91c1c]",
        "danger-outline": "border border-[#ef4444] bg-[#ef4444]/10 text-[#fca5a5] hover:bg-[#ef4444]/20",
      },
      size: {
        md: "min-h-12 px-5 text-base",
        sm: "min-h-10 px-3.5 text-sm",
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

export function BackButton({ href = "/" }: { href?: string }) {
  return (
    <Link
      href={href}
      className={cn(
        button({ variant: "secondary", size: "sm" }),
        "inline-flex gap-1.5",
      )}
      aria-label="Kembali"
    >
      <ArrowLeft className="size-4" />
      <span>Kembali</span>
    </Link>
  );
}

/** Uniform input, select dropdown, and textarea styling with generous 48px field touch targets. */
export const inputClass =
  "min-h-12 w-full rounded-[3px] border border-border bg-background/90 px-3.5 text-base text-foreground transition-colors placeholder:text-muted/70 hover:border-foreground/35 focus:border-primary disabled:cursor-not-allowed disabled:opacity-55";

export const selectClass = cn(inputClass, "select-ledger cursor-pointer");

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
        className={cn(inputClass, "pl-10 pr-10", className)}
        {...props}
      />
      {value ? (
        <button
          type="button"
          onClick={onClear}
          aria-label={clearLabel}
          className="absolute top-1/2 right-2 inline-flex size-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-[2px] text-muted transition-colors hover:bg-surface hover:text-foreground"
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
        "inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-[3px] border px-3 py-1.5 text-sm font-medium transition-colors",
        active
          ? "border-primary bg-primary text-primary-foreground"
          : "border-border bg-background/70 text-muted hover:border-foreground/35 hover:text-foreground",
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
  htmlFor,
  children,
}: {
  label: string;
  description?: ReactNode;
  hint?: ReactNode;
  error?: string;
  required?: boolean;
  htmlFor?: string;
  children: ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={htmlFor} className="flex items-center gap-2 text-base font-medium tracking-[-0.01em] text-foreground">
        <span>
          {label}
          {required ? <span className="ml-1 text-notice-fg" aria-hidden="true">*</span> : null}
        </span>
        {hint ? <Hint>{hint}</Hint> : null}
      </label>
      {description ? <p className="text-sm leading-relaxed text-muted">{description}</p> : null}
      {children}
      {error ? (
        <p role="alert" className="text-sm font-medium text-notice-fg">
          {error}
        </p>
      ) : null}
    </div>
  );
}

/** Tooltip-style explanation that also works on touch screens (tap to open). */
export function Hint({ children }: { children: ReactNode }) {
  return (
    <details className="group relative inline-block font-normal">
      <summary
        aria-label="Penjelasan"
        className="inline-flex size-6 cursor-pointer list-none items-center justify-center rounded-[2px] border border-border bg-surface font-mono text-xs text-muted transition-colors hover:border-foreground/40 hover:text-foreground group-open:border-primary group-open:bg-primary group-open:text-primary-foreground [&::-webkit-details-marker]:hidden"
      >
        ?
      </summary>
      <div className="animate-step-enter absolute left-0 z-20 mt-2 w-72 max-w-[80vw] rounded-[3px] border border-border bg-surface p-3.5 text-sm font-normal leading-relaxed text-foreground shadow-lg">
        {children}
      </div>
    </details>
  );
}

const badge = cva(
  "inline-flex items-center gap-1 rounded-[2px] border px-2 py-0.5 font-mono text-xs font-medium tracking-tight",
  {
    variants: {
      tone: {
        neutral: "border-border bg-background text-muted",
        info: "border-primary/35 bg-primary/10 text-primary",
        notice: "border-notice-fg/30 bg-notice-bg text-notice-fg",
        success: "border-success-fg/30 bg-success-bg text-success-fg",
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
        "rounded-[3px] border border-border/85 bg-surface/95 p-5 sm:p-6",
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
          <p className="font-mono text-xs uppercase tracking-[0.14em] text-muted">{eyebrow}</p>
        ) : null}
        <h2 className="text-lg font-semibold tracking-[-0.015em] text-foreground sm:text-xl">{title}</h2>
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
    <header className={cn("border-b border-border/80 pb-6", className)}>
      {back && <div className="mb-4"><BackButton href={back} /></div>}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-2">
          {eyebrow ? (
            <p className="font-mono text-xs uppercase tracking-[0.16em] text-primary">{eyebrow}</p>
          ) : null}
          <h1 className="text-2xl font-semibold tracking-[-0.025em] text-foreground sm:text-3xl">{title}</h1>
          {description ? (
            <p className="max-w-3xl text-base leading-relaxed text-muted">{description}</p>
          ) : null}
        </div>
        {actions ? <div className="flex flex-wrap items-center gap-2.5 shrink-0">{actions}</div> : null}
      </div>
    </header>
  );
}

const statCard = cva("rounded-[3px] border p-4 sm:p-5", {
  variants: {
    tone: {
      default: "border-border/85 bg-surface/95",
      primary: "border-primary/40 bg-surface/95",
      notice: "border-notice-fg/35 bg-notice-bg/75",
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
        <p className="font-mono text-xs uppercase tracking-[0.1em] text-muted">{label}</p>
        {icon ? <span className="text-muted" aria-hidden="true">{icon}</span> : null}
      </div>
      <p
        className={cn(
          "mt-2 font-mono text-2xl font-semibold tracking-[-0.02em] tabular-nums sm:text-3xl",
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
  "flex flex-col gap-3 rounded-[3px] border border-l-2 px-5 py-4 text-sm leading-relaxed sm:flex-row sm:items-center sm:justify-between sm:text-base",
  {
    variants: {
      tone: {
        neutral: "border-border border-l-muted bg-surface/95 text-foreground",
        info: "border-primary/35 border-l-primary bg-primary/10 text-foreground",
        notice: "border-notice-fg/30 border-l-accent-gold bg-notice-bg text-notice-fg",
        success: "border-success-fg/30 border-l-success-fg bg-success-bg text-success-fg",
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
    <div className={cn("overflow-x-auto rounded-[3px] border border-border/85 bg-surface/95", wrapperClassName)}>
      <table className={cn("w-full border-collapse text-left text-sm sm:text-base", className)} {...props}>
        {children}
      </table>
    </div>
  );
}

export function TableHead({ className, children, ...props }: HTMLAttributes<HTMLTableSectionElement>) {
  return (
    <thead
      className={cn("border-b border-border bg-background/65 font-mono text-xs uppercase tracking-[0.08em] text-muted", className)}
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
    <tr className={cn("transition-colors hover:bg-background/35", className)} {...props}>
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
