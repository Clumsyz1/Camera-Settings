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
    setActiveTab(tab);
  };

  return (
    <section id="calculator-suite" className="py-8 sm:py-14 relative">
      {/* Background ambient glow */}
      <div className="absolute top-1/4 left-1/4 w-[600px] h-[600px] bg-amber-500/[0.05] rounded-full blur-[180px] pointer-events-none" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        {/* Header */}
        <div className="text-center max-w-3xl mx-auto">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-zinc-900 border border-zinc-800 text-amber-400 text-xs font-semibold tracking-wider uppercase mb-4">
            <Calculator className="w-3.5 h-3.5" />
            <span>
              Cinema Exposure &amp; Gaffer Suite • Incident C=
              {INCIDENT_CONSTANT_C}
            </span>
          </div>

          <h1 className="text-3xl sm:text-5xl font-extrabold text-white tracking-tight leading-tight">
            ระบบคำนวณค่าแสง กล้อง และไฟกองถ่าย{" "}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-amber-400 via-amber-200 to-amber-400">
              ครบชุดในหน้าเดียว
            </span>
          </h1>

          <p className="mt-3 text-sm sm:text-base text-zinc-400 leading-relaxed">
            Exposure (EV / Lux / FC / Shutter Angle), ระยะไฟ (Inverse Square),
            แปลงเป็น % &amp; วัตต์, สูตร Kelvin / เจล CTO–CTB, เบส HMI
            และคำนวณโหลดกำลังไฟ
          </p>
        </div>

        {/* Navigation Tabs */}
        <div className="flex justify-center">
          <div
            role="tablist"
            aria-label="หมวดเครื่องคำนวณ"
            className="w-full max-w-4xl p-1.5 rounded-2xl bg-zinc-900/90 border border-zinc-800 grid grid-cols-2 lg:grid-cols-4 gap-1.5"
          >
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => handleSelectTab(tab.id)}
                  className={`flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-xs font-bold transition-all ${
                    isActive
                      ? "bg-amber-400 text-black shadow-md"
                      : "text-zinc-400 hover:text-white hover:bg-zinc-800/70"
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="hidden sm:inline">{tab.label}</span>
                  <span className="sm:hidden">{tab.shortLabel}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Main Workspace Container (all tabs stay mounted to preserve state) */}
        <div className="p-4 sm:p-8 lg:p-10 rounded-[2rem] sm:rounded-[2.5rem] bg-zinc-950/80 border border-zinc-800 shadow-2xl">
          <div className={activeTab === "exposure" ? "block" : "hidden"}>
            <ExposureSection embedded snapshotRef={snapshotRef} />
          </div>

          <div className={activeTab === "lighting" ? "block" : "hidden"}>
            <LightingDistanceTab
              syncedLux={syncedSnapshot.lux}
              syncedFC={syncedSnapshot.fc}
            />
          </div>

          <div className={activeTab === "kelvin" ? "block" : "hidden"}>
            <KelvinColorTab syncedCct={syncedSnapshot.cct} />
          </div>

          <div className={activeTab === "power" ? "block" : "hidden"}>
            <PowerHmiTab
              syncedFps={syncedSnapshot.fps}
              syncedShutterSeconds={syncedSnapshot.shutterSeconds}
            />
          </div>
        </div>
      </div>
    </section>
  );
}
