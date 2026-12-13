import React from "react";

export interface SectionCardProps {
  children: React.ReactNode;
  className?: string;
}

export function SectionCard({ children, className = "" }: SectionCardProps) {
  return (
    <div
      className={`p-5 sm:p-6 rounded-2xl bg-surface-2/90 border border-white/[0.08] ring-1 ring-inset ring-white/[0.03] ${className}`}
    >
      {children}
    </div>
  );
}
