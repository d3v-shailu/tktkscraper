"use client";

import { forwardRef, type ButtonHTMLAttributes } from "react";

const VARIANTS = {
  primary: "btn-glass",
  ghost:
    "bg-transparent text-muted hover:text-text hover:bg-muted/10 border border-transparent hover:border-border",
  danger:
    "bg-err/15 text-err border border-err/30 hover:bg-err/25 hover:border-err/50 backdrop-blur-sm",
  subtle: "btn-glass-soft text-text",
} as const;

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: keyof typeof VARIANTS;
  size?: "sm" | "md";
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { className = "", variant = "primary", size = "md", ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      className={`inline-flex items-center justify-center gap-2 rounded-xl font-medium transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-50 ${
        size === "sm" ? "px-3 py-1.5 text-sm" : "px-4 py-2 text-sm"
      } ${VARIANTS[variant]} ${className}`}
      {...props}
    />
  );
});
