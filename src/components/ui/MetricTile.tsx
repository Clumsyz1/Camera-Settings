import React from "react";

export interface MetricTileProps {
  label: string;
  value: React.ReactNode;
  subtext?: React.ReactNode;
  valueClassName?: string;
  align?: "left" | "center";
  className?: string;
}

export function MetricTile({
  label,
  value,
  subtext,
  valueClassName = "text-white",
  align = "left",
  className = "",
}: MetricTileProps) {
  return (
    <div
      className={`p-3.5 sm:p-4 rounded-xl bg-zinc-950/90 border border-white/[0.08] ring-1 ring-inset ring-white/[0.03] ${
        align === "center" ? "text-center" : "text-left"
      } ${className}`}
    >
      <span className="text-xs font-medium text-zinc-400 block leading-snug">
        {label}
      </span>
      <div
        className={`mt-1.5 text-xl sm:text-2xl font-semibold tracking-tight font-mono tabular-nums ${valueClassName}`}
      >
        {value}
      </div>
      {subtext && (
        <div className="mt-1 text-xs font-mono tabular-nums text-zinc-400">
          {subtext}
        </div>
      )}
    </div>
  );
}
