"use client";

/** shadcn-style glassmorphism primitives: GlassCard, GlassBadge, GlassButton,
 *  TiltCard — cn() + class-variance-authority, framer-motion animations. */

import { cva, type VariantProps } from "class-variance-authority";
import { motion, useMotionTemplate, useMotionValue, useSpring, useReducedMotion } from "framer-motion";
import { forwardRef, useRef, type HTMLAttributes, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/* ------------------------------------------------------------------ card -- */

const cardVariants = cva(
  "relative overflow-hidden rounded-2xl transition-[border-color,box-shadow,transform] duration-300",
  {
    variants: {
      level: {
        default: "glass",
        strong: "glass-strong",
        plain: "border border-border bg-muted/[0.08]",
      },
      hover: {
        true: "glass-hover",
        false: "",
      },
      sheen: {
        true: "glass-sheen",
        false: "",
      },
    },
    defaultVariants: { level: "default", hover: false, sheen: false },
  },
);

export interface GlassCardProps
  extends HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof cardVariants> {
  /** radial spotlight that follows the cursor */
  spotlight?: boolean;
}

export const GlassCard = forwardRef<HTMLDivElement, GlassCardProps>(
  ({ className, level, hover, sheen, spotlight = false, children, ...props }, ref) => {
    const mx = useMotionValue(0);
    const my = useMotionValue(0);
    const background = useMotionTemplate`radial-gradient(340px circle at ${mx}px ${my}px, color-mix(in srgb, var(--gold) 16%, transparent), transparent 70%)`;

    return (
      <div
        ref={ref}
        className={cn(cardVariants({ level, hover, sheen }), className)}
        onPointerMove={spotlight ? (e) => {
          const r = e.currentTarget.getBoundingClientRect();
          mx.set(e.clientX - r.left);
          my.set(e.clientY - r.top);
        } : undefined}
        {...props}
      >
        {spotlight && (
          <motion.div
            aria-hidden
            className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 [div:hover>&]:opacity-100"
            style={{ background }}
          />
        )}
        {children}
      </div>
    );
  },
);
GlassCard.displayName = "GlassCard";

/* ------------------------------------------------------------------ tilt -- */

/** Subtle 3D tilt that follows the cursor. Disabled for reduced motion. */
export function TiltCard({
  children,
  className,
  max = 8,
}: {
  children: ReactNode;
  className?: string;
  max?: number;
}) {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const rx = useSpring(useMotionValue(0), { stiffness: 220, damping: 22 });
  const ry = useSpring(useMotionValue(0), { stiffness: 220, damping: 22 });

  if (reduce) return <div className={className}>{children}</div>;

  return (
    <motion.div
      ref={ref}
      className={cn("[transform-style:preserve-3d]", className)}
      style={{ rotateX: rx, rotateY: ry, perspective: 900 }}
      onPointerMove={(e) => {
        const r = ref.current?.getBoundingClientRect();
        if (!r) return;
        ry.set(((e.clientX - r.left) / r.width - 0.5) * max * 2);
        rx.set(-((e.clientY - r.top) / r.height - 0.5) * max * 2);
      }}
      onPointerLeave={() => { rx.set(0); ry.set(0); }}
    >
      {children}
    </motion.div>
  );
}

/* ----------------------------------------------------------------- badge -- */

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium",
  {
    variants: {
      variant: {
        glass: "glass-chip text-muted",
        accent: "border border-accent/30 bg-accent/12 text-accent",
        ok: "border border-ok/30 bg-ok/10 text-ok",
        warn: "border border-warn/30 bg-warn/10 text-warn",
        err: "border border-err/30 bg-err/10 text-err",
      },
    },
    defaultVariants: { variant: "glass" },
  },
);

export function GlassBadge({
  className,
  variant,
  ...props
}: HTMLAttributes<HTMLSpanElement> & VariantProps<typeof badgeVariants>) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}

/* ---------------------------------------------------------------- button -- */

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-medium transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        primary: "btn-glass",
        soft: "btn-glass-soft text-text",
        ghost: "text-muted transition-colors hover:text-text",
        outline: "border border-accent/30 bg-accent/10 text-accent hover:bg-accent/20",
      },
      size: {
        sm: "h-8 px-3 text-xs",
        md: "h-10 px-4",
        lg: "h-12 px-6 text-base",
      },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
);

export interface GlassButtonProps
  extends HTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  disabled?: boolean;
}

export const GlassButton = forwardRef<HTMLButtonElement, GlassButtonProps>(
  ({ className, variant, size, ...props }, ref) => (
    <button ref={ref} className={cn(buttonVariants({ variant, size }), className)} {...props} />
  ),
);
GlassButton.displayName = "GlassButton";
