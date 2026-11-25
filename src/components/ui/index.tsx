import { cva, type VariantProps } from "class-variance-authority";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import type { ButtonHTMLAttributes, ReactNode } from "react";

export const cn = (...v: ClassValue[]) => twMerge(clsx(v));

/** Large touch targets (min 48px) for field use. */
const button = cva(
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-lg px-5 text-base font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50",
  {
    variants: {
      variant: {
        primary: "bg-primary text-primary-foreground hover:bg-primary/90",
        secondary: "border border-border bg-surface text-foreground hover:bg-background",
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
  "min-h-12 w-full rounded-lg border border-border bg-surface px-3 text-base text-foreground placeholder:text-muted/70";

export function Field({
  label, hint, error, htmlFor, children,
}: { label: string; hint?: ReactNode; error?: string; htmlFor?: string; children: ReactNode }) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={htmlFor} className="flex items-center gap-2 text-base font-medium">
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
        className="inline-flex size-7 cursor-pointer list-none items-center justify-center rounded-full border border-border text-sm text-muted [&::-webkit-details-marker]:hidden"
      >
        ?
      </summary>
      <div className="absolute left-0 z-10 mt-2 w-72 max-w-[80vw] rounded-lg border border-border bg-surface p-3 text-sm font-normal text-foreground shadow-md">
        {children}
      </div>
    </details>
  );
}

const badge = cva("inline-flex items-center rounded-full px-2.5 py-0.5 text-sm font-medium", {
  variants: {
    tone: {
      neutral: "bg-border/50 text-foreground",
      info: "bg-primary/10 text-primary",
      notice: "bg-notice-bg text-notice-fg",
    },
  },
  defaultVariants: { tone: "neutral" },
});
export function Badge({ tone, children }: VariantProps<typeof badge> & { children: ReactNode }) {
  return <span className={badge({ tone })}>{children}</span>;
}

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return <section className={cn("rounded-lg border border-border bg-surface p-4", className)}>{children}</section>;
}
