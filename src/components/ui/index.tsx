import { cva, type VariantProps } from "class-variance-authority";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import type { ButtonHTMLAttributes, HTMLAttributes, ReactNode } from "react";

export const cn = (...v: ClassValue[]) => twMerge(clsx(v));

/** Large touch targets (min 48px) for field use, crisp architectural geometry without glow or bloat. */
const button = cva(
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-[3px] px-5 text-base font-medium transition-colors duration-150 disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-45",
  {
    variants: {
      variant: {
        primary: "bg-primary text-primary-foreground hover:bg-primary/90",
        secondary: "border border-border bg-surface text-foreground hover:border-foreground/35 hover:bg-[#11214e]",
        ghost: "text-primary hover:bg-primary/10",
      },
    },
    defaultVariants: { variant: "primary" },
  },
);

export function Button({
  className, variant, ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & VariantProps<typeof button>) {
  return <button type="button" className={cn(button({ variant }), className)} {...props} />;
}

export const buttonClass = (variant: VariantProps<typeof button>["variant"] = "primary") => button({ variant });

export const inputClass =
  "min-h-12 w-full rounded-[3px] border border-border bg-background/90 px-3.5 text-base text-foreground transition-colors placeholder:text-muted/70 hover:border-foreground/35 focus:border-primary";

export function Field({
  label, hint, error, htmlFor, children,
}: { label: string; hint?: ReactNode; error?: string; htmlFor?: string; children: ReactNode }) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={htmlFor} className="flex items-center gap-2 text-base font-medium tracking-[-0.01em]">
        {label}
        {hint ? <Hint>{hint}</Hint> : null}
      </label>
      {children}
      {error ? <p role="alert" className="text-sm text-notice-fg">{error}</p> : null}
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
      <div className="animate-step-enter absolute left-0 z-20 mt-2 w-72 max-w-[80vw] rounded-[3px] border border-border bg-surface p-3.5 text-sm font-normal leading-relaxed text-foreground">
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
      },
    },
    defaultVariants: { tone: "neutral" },
  },
);
export function Badge({ tone, children }: VariantProps<typeof badge> & { children: ReactNode }) {
  return <span className={badge({ tone })}>{children}</span>;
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

