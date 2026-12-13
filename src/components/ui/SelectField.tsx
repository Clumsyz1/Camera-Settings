"use client";

import React, { useId } from "react";
import type { FieldAccent } from "./NumericField";

export interface SelectFieldProps
  extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label: string;
  accent?: FieldAccent;
  wrapperClassName?: string;
}

const ACCENT_LABEL: Record<FieldAccent, string> = {
  amber: "text-amber-300",
  emerald: "text-emerald-300",
  sky: "text-sky-300",
  default: "text-zinc-300",
};

const ACCENT_FOCUS: Record<FieldAccent, string> = {
  amber: "focus:border-amber-400/80 focus:ring-amber-400/20",
  emerald: "focus:border-emerald-400/80 focus:ring-emerald-400/20",
  sky: "focus:border-sky-400/80 focus:ring-sky-400/20",
  default: "focus:border-zinc-400/70 focus:ring-white/10",
};

export function SelectField({
  label,
  accent = "default",
  wrapperClassName = "",
  className = "",
  id: providedId,
  children,
  ...props
}: SelectFieldProps) {
  const generatedId = useId();
  const id = providedId ?? generatedId;

  return (
    <div className={`space-y-1.5 ${wrapperClassName}`}>
      <label
        htmlFor={id}
        className={`block text-xs font-medium ${ACCENT_LABEL[accent]}`}
      >
        {label}
      </label>
      <select
        id={id}
        className={`w-full rounded-lg bg-zinc-950/95 border border-white/[0.1] px-3 py-2.5 text-sm font-medium text-white transition-colors focus:outline-none focus:ring-2 ${ACCENT_FOCUS[accent]} ${className}`}
        {...props}
      >
        {children}
      </select>
    </div>
  );
}
