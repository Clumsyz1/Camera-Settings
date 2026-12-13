"use client";

import React, { useState, useRef } from "react";
import { Calculator, Ruler, Flame, Zap } from "lucide-react";
import { INCIDENT_CONSTANT_C } from "@/lib/photometry";
import ExposureSection, {
  type ExposureSyncSnapshot,
} from "@/components/ExposureSection";
import LightingDistanceTab from "@/components/LightingDistanceTab";
import KelvinColorTab from "@/components/KelvinColorTab";
import PowerHmiTab from "@/components/PowerHmiTab";

type WorkspaceTab = "exposure" | "lighting" | "kelvin" | "power";

const TABS: readonly {
  id: WorkspaceTab;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  {
    id: "exposure",
    label: "1. Exposure & Shutter",
    shortLabel: "Exposure",
    icon: Calculator,
  },
  {
    id: "lighting",
    label: "2. ระยะไฟ / % / วัตต์",
    shortLabel: "ระยะไฟ & วัตต์",
    icon: Ruler,
  },
  {
    id: "kelvin",
    label: "3. สูตร Kelvin & เจล",
    shortLabel: "Kelvin & เจล",
    icon: Flame,
  },
  {
    id: "power",
    label: "4. เบส HMI & กำลังไฟ",
    shortLabel: "HMI & กำลังไฟ",
    icon: Zap,
  },
] as const;

export default function CalculatorWorkspace() {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>("exposure");
  const [mountedTabs, setMountedTabs] = useState<Set<WorkspaceTab>>(
    () => new Set(["exposure"]),
  );
  const tabRefs = useRef<Record<WorkspaceTab, HTMLButtonElement | null>>({
    exposure: null,
    lighting: null,
    kelvin: null,
    power: null,
  });

  const snapshotRef = useRef<ExposureSyncSnapshot>({
    lux: 313.6,
    fc: 29.15,
    shutterSeconds: 0.02,
    fps: "25",
    cct: "5600",
  });

  const [syncedSnapshot, setSyncedSnapshot] = useState<ExposureSyncSnapshot>({
    lux: 313.6,
    fc: 29.15,
    shutterSeconds: 0.02,
    fps: "25",
    cct: "5600",
  });

  const handleSelectTab = (tab: WorkspaceTab) => {
    setSyncedSnapshot({ ...snapshotRef.current });
    setMountedTabs((prev) => (prev.has(tab) ? prev : new Set(prev).add(tab)));
    setActiveTab(tab);
  };

  const handleTabKeyDown = (
    e: React.KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) => {
    let nextIndex: number | null = null;
    if (e.key === "ArrowRight") nextIndex = (index + 1) % TABS.length;
    else if (e.key === "ArrowLeft")
      nextIndex = (index - 1 + TABS.length) % TABS.length;
    else if (e.key === "Home") nextIndex = 0;
    else if (e.key === "End") nextIndex = TABS.length - 1;

    if (nextIndex !== null) {
      e.preventDefault();
      const nextTab = TABS[nextIndex].id;
      handleSelectTab(nextTab);
      tabRefs.current[nextTab]?.focus();
    }
  };

  return (
    <section id="calculator-suite" className="py-5 sm:py-8 relative">
      {/* Zero-blur radial ambient glow (GPU-friendly) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[360px] bg-[radial-gradient(ellipse_60%_50%_at_50%_0%,rgba(245,158,11,0.08),transparent)]"
      />

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-5">
        {/* Compact Pro-Tool Studio Header */}
        <header className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4 pb-4 border-b border-white/[0.08]">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full bg-surface-2 border border-white/[0.08] text-amber-300 text-xs font-mono font-medium">
              <Calculator className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Cinema Exposure &amp; Gaffer Suite</span>
              <span className="text-zinc-600" aria-hidden="true">
                ·
              </span>
              <span className="tabular-nums text-zinc-300">
                Incident C={INCIDENT_CONSTANT_C}
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight leading-tight">
              ระบบคำนวณค่าแสง กล้อง และไฟกองถ่าย{" "}
              <span className="text-amber-300">ครบชุดในหน้าเดียว</span>
            </h1>

            <p className="text-xs sm:text-sm text-zinc-400 leading-relaxed max-w-2xl">
              Exposure (EV / Lux / FC / Shutter Angle), ระยะไฟ Inverse Square,
              แปลงเป็น % &amp; วัตต์, สูตร Kelvin / เจล CTO–CTB, เบส HMI
              และโหลดกำลังไฟ
            </p>
          </div>
        </header>

        {/* WAI-ARIA Navigation Tabs */}
        <nav aria-label="หมวดเครื่องคำนวณ">
          <div
            role="tablist"
            aria-label="หมวดเครื่องคำนวณ"
            className="w-full p-1 rounded-xl bg-surface-1 border border-white/[0.08] grid grid-cols-2 lg:grid-cols-4 gap-1"
          >
            {TABS.map((tab, index) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  ref={(el) => {
                    tabRefs.current[tab.id] = el;
                  }}
                  id={`tab-${tab.id}`}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  aria-controls={`panel-${tab.id}`}
                  tabIndex={isActive ? 0 : -1}
                  onClick={() => handleSelectTab(tab.id)}
                  onKeyDown={(e) => handleTabKeyDown(e, index)}
                  className={`flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg text-xs sm:text-sm font-semibold transition-colors ${
                    isActive
                      ? "bg-amber-400 text-zinc-950 shadow-sm"
                      : "text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.04]"
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="hidden sm:inline truncate">{tab.label}</span>
                  <span className="sm:hidden truncate">{tab.shortLabel}</span>
                </button>
              );
            })}
          </div>
        </nav>

        {/* Main Workspace Container (lazy-mounted on first visit, then preserved) */}
        <div className="p-4 sm:p-6 lg:p-7 rounded-2xl bg-surface-1/95 border border-white/[0.08] ring-1 ring-inset ring-white/[0.03] shadow-2xl">
          <div
            role="tabpanel"
            id="panel-exposure"
            aria-labelledby="tab-exposure"
            hidden={activeTab !== "exposure"}
          >
            {mountedTabs.has("exposure") && (
              <ExposureSection embedded snapshotRef={snapshotRef} />
            )}
          </div>

          <div
            role="tabpanel"
            id="panel-lighting"
            aria-labelledby="tab-lighting"
            hidden={activeTab !== "lighting"}
          >
            {mountedTabs.has("lighting") && (
              <LightingDistanceTab
                syncedLux={syncedSnapshot.lux}
                syncedFC={syncedSnapshot.fc}
              />
            )}
          </div>

          <div
            role="tabpanel"
            id="panel-kelvin"
            aria-labelledby="tab-kelvin"
            hidden={activeTab !== "kelvin"}
          >
            {mountedTabs.has("kelvin") && (
              <KelvinColorTab syncedCct={syncedSnapshot.cct} />
            )}
          </div>

          <div
            role="tabpanel"
            id="panel-power"
            aria-labelledby="tab-power"
            hidden={activeTab !== "power"}
          >
            {mountedTabs.has("power") && (
              <PowerHmiTab
                syncedFps={syncedSnapshot.fps}
                syncedShutterSeconds={syncedSnapshot.shutterSeconds}
              />
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
