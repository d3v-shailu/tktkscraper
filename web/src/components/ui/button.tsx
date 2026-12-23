"use client";

import { forwardRef, type ButtonHTMLAttributes } from "react";

const VARIANTS = {
  primary: "btn-glass",
  ghost:
    "bg-transparent text-muted hover:text-text hover:bg-muted/10 border border-transparent hover:border-border",
  danger: "btn-danger",
  subtle: "btn-glass-soft text-text",
  outline: "btn-outline",
} as const;

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: keyof typeof VARIANTS;
  size?: "sm" | "md" | "lg";
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { className = "", variant = "primary", size = "md", ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      className={`inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl font-medium transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 disabled:pointer-events-none disabled:opacity-50 ${
        size === "sm" ? "h-8 px-3 text-xs" :
        size === "lg" ? "h-12 px-6 text-base" :
        "h-10 px-4 text-sm"
      } ${VARIANTS[variant]} ${className}`}
      {...props}
    />
  );
});