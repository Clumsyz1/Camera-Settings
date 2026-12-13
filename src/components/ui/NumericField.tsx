"use client";

import React, { useId } from "react";

export type FieldAccent = "amber" | "emerald" | "sky" | "default";

export interface NumericFieldProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "size"> {
  label: string;
  unit?: string;
  accent?: FieldAccent;
  hint?: string;
  leading?: React.ReactNode;
  wrapperClassName?: string;
}

const ACCENT_MAP: Record<
  FieldAccent,
  { label: string; ring: string }
> = {
  amber: {
    label: "text-amber-300",
    ring: "focus-within:border-amber-400/80 focus-within:ring-amber-400/20",
  },
  emerald: {
    label: "text-emerald-300",
    ring: "focus-within:border-emerald-400/80 focus-within:ring-emerald-400/20",
  },
  sky: {
    label: "text-sky-300",
    ring: "focus-within:border-sky-400/80 focus-within:ring-sky-400/20",
  },
  default: {
    label: "text-zinc-300",
    ring: "focus-within:border-zinc-400/70 focus-within:ring-white/10",
  },
};

export function NumericField({
  label,
  unit,
  accent = "default",
  hint,
  leading,
  wrapperClassName = "",
  className = "",
  id: providedId,
  ...props
}: NumericFieldProps) {
  const generatedId = useId();
  const id = providedId ?? generatedId;
  const hintId = hint ? `${id}-hint` : undefined;
  const styles = ACCENT_MAP[accent];

  return (
    <div className={`space-y-1.5 ${wrapperClassName}`}>
      <label
        htmlFor={id}
        className={`block text-xs font-medium tracking-normal ${styles.label}`}
      >
        {label}
      </label>
      <div className="flex items-center gap-2">
        {leading}
        <div
          className={`flex flex-1 items-center rounded-lg bg-zinc-950/95 border border-white/[0.1] transition-colors focus-within:ring-2 ${styles.ring}`}
        >
          <input
            id={id}
            aria-describedby={hintId}
            className={`w-full bg-transparent px-3.5 py-2.5 text-sm sm:text-base font-semibold font-mono tabular-nums text-white placeholder:text-zinc-500 focus:outline-none ${className}`}
            {...props}
          />
          {unit && (
            <span className="pr-3 text-xs font-mono text-zinc-400 select-none shrink-0">
              {unit}
            </span>
          )}
        </div>
      </div>
      {hint && (
        <p id={hintId} className="text-xs text-zinc-400 leading-relaxed">
          {hint}
        </p>
      )}
    </div>
  );
}
