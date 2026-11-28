"use client";

import {
  MotionConfig,
  motion,
  useMotionValue,
  useScroll,
  useSpring,
  useTransform,
} from "motion/react";
import { useEffect, type ReactNode } from "react";
import { cn } from "@/components/ui";

export const LEDGER_EASE = [0.22, 1, 0.36, 1] as const;

/** Global motion configuration that automatically honors OS reduced-motion preferences. */
export function MotionProvider({ children }: { children: ReactNode }) {
  return (
    <MotionConfig reducedMotion="user" transition={{ duration: 0.48, ease: LEDGER_EASE }}>
      {children}
    </MotionConfig>
  );
}

/**
 * Spring-damped hairline scroll progress indicator anchored to the sticky header.
 * Runs entirely on Framer Motion's MotionValue pipeline (zero React re-renders during scroll).
 */
export function ScrollProgress() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 260, damping: 32, restDelta: 0.001 });
  const opacity = useTransform(scrollYProgress, [0, 0.015], [0, 1]);

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] overflow-hidden">
      <motion.div
        style={{ scaleX, opacity }}
        className="h-full w-full origin-left bg-primary will-change-transform"
      />
    </div>
  );
}

/**
 * Scroll-triggered reveal primitive with crisp editorial easing.
 */
export function Reveal({
  children,
  className,
  delayMs = 0,
  y = 18,
}: {
  children: ReactNode;
  className?: string;
  delayMs?: number;
  y?: number;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.14 }}
      transition={{ duration: 0.56, delay: delayMs / 1000, ease: LEDGER_EASE }}
      className={cn(className)}
    >
      {children}
    </motion.div>
  );
}

/**
 * Smoothly interpolates numeric figures (e.g. Rupiah values) on a damped spring.
 * Renders directly inside a motion.span without causing parent component re-renders per frame.
 */
export function SpringNumber({
  value,
  format,
  className,
}: {
  value: number;
  format: (n: number) => string;
  className?: string;
}) {
  const target = useMotionValue(value);
  const spring = useSpring(target, { stiffness: 180, damping: 28, mass: 0.6 });
  const display = useTransform(spring, (latest) => format(Math.round(latest)));

  useEffect(() => {
    target.set(value);
  }, [target, value]);

  return <motion.span className={className}>{display}</motion.span>;
}
