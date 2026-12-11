"use client";

import { useEffect, useRef, useState } from "react";

import { Button, type ButtonProps } from "./button";

export interface ConfirmButtonProps extends Omit<ButtonProps, "onClick"> {
  onConfirm: () => void;
  /** Label shown while the click is armed (waiting for confirmation). */
  confirmLabel?: string;
  /** ms before the armed state resets back to the initial label. */
  resetAfterMs?: number;
}

/**
 * Two-step destructive action: first click arms ("Sure?"), second click within
 * the window fires onConfirm. Replaces window.confirm and bare destructive
 * buttons with an inline, keyboard-friendly confirmation.
 */
export function ConfirmButton({
  onConfirm,
  confirmLabel = "Sure?",
  resetAfterMs = 4000,
  children,
  variant = "subtle",
  ...rest
}: ConfirmButtonProps) {
  const [armed, setArmed] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  function click() {
    if (timer.current) clearTimeout(timer.current);
    if (armed) {
      setArmed(false);
      onConfirm();
      return;
    }
    setArmed(true);
    timer.current = setTimeout(() => setArmed(false), resetAfterMs);
  }

  return (
    <Button
      {...rest}
      variant={armed ? "danger" : variant}
      aria-live="polite"
      onClick={click}
    >
      {armed ? confirmLabel : children}
    </Button>
  );
}
