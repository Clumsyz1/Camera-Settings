"use client";

import React, { useState, useMemo } from "react";
import {
  Zap,
  ShieldCheck,
  ShieldAlert,
  Plus,
  Trash2,
  ArrowDownToLine,
  Radio,
} from "lucide-react";
import { MetricTile } from "@/components/ui/MetricTile";
import { NumericField } from "@/components/ui/NumericField";
import { SectionCard } from "@/components/ui/SectionCard";
import { SelectField } from "@/components/ui/SelectField";
import { parseFraction, formatShutterSpeed } from "@/lib/photometry";
import {
  FIXTURE_PRESETS,
  evaluateHmiFlicker,
  computeElectricalLoad,
  type BallastType,
  type LineFrequencyHz,
  type PowerPhase,
  type LoadLineItem,
  type FixturePreset,
} from "@/lib/power";

export interface PowerHmiTabSyncProps {
  syncedFps: string;
  syncedShutterSeconds: number;
}

const BREAKER_OPTIONS = [16, 20, 32, 63, 100] as const;

export default function PowerHmiTab({
  syncedFps,
  syncedShutterSeconds,
}: PowerHmiTabSyncProps) {
  // --- 1. Base HMI & Flicker-Free Checker ---
  const [lineFreq, setLineFreq] = useState<LineFrequencyHz>(50);
  const [ballast, setBallast] = useState<BallastType>("magnetic");
  const [flickerFps, setFlickerFps] = useState<string>("24");
  const [flickerShutter, setFlickerShutter] = useState<string>("1/50");

  const flickerEval = useMemo(
    () =>
      evaluateHmiFlicker(
        parseFloat(flickerFps),
        parseFraction(flickerShutter),
        lineFreq,
        ballast,
      ),
    [flickerFps, flickerShutter, lineFreq, ballast],
  );

  // --- 2. Electrical Power & Breaker Load Sheet ---
  const [phase, setPhase] = useState<PowerPhase>("1p");
  const [voltage, setVoltage] = useState<string>("220");
  const [breakerAmps, setBreakerAmps] = useState<number>(16);
  const [loadItems, setLoadItems] = useState<LoadLineItem[]>([
    {
      id: "init-hmi-1800",
      name: "HMI 1.8kW (M18)",
      category: "hmi",
      watts: 1800,
      qty: 1,
      powerFactor: 0.98,
      strikeMultiplier: 1.35,
    },
  ]);

  // Custom fixture form
  const [customName, setCustomName] = useState<string>("");
  const [customWatts, setCustomWatts] = useState<string>("1000");
  const [customPf, setCustomPf] = useState<string>("0.95");

  const addPresetFixture = (preset: FixturePreset) => {
    const pf =
      ballast === "magnetic"
        ? preset.powerFactorMagnetic
        : preset.powerFactorElectronic;
    setLoadItems((prev) => {
      const existing = prev.find(
        (item) => item.name === preset.name && item.watts === preset.watts,
      );
      if (existing) {
        return prev.map((item) =>
          item.id === existing.id ? { ...item, qty: item.qty + 1 } : item,
        );
      }
      return [
        ...prev,
        {
          id: `${preset.id}-${Date.now()}`,
          name: preset.name,
          category: preset.category,
          watts: preset.watts,
          qty: 1,
          powerFactor: pf,
          strikeMultiplier: preset.strikeMultiplier,
        },
      ];
    });
  };

  const addCustomFixture = () => {
    const w = parseFloat(customWatts);
    const pf = parseFloat(customPf);
    if (!Number.isFinite(w) || w <= 0) return;
    const validPf = Number.isFinite(pf) && pf > 0 && pf <= 1 ? pf : 1;
    setLoadItems((prev) => [
      ...prev,
      {
        id: `custom-${Date.now()}`,
        name: customName.trim() || `Custom ${w}W`,
        category: "led",
        watts: w,
        qty: 1,
        powerFactor: validPf,
        strikeMultiplier: 1.0,
      },
    ]);
    setCustomName("");
  };

  const updateItemQty = (id: string, delta: number) => {
    setLoadItems((prev) =>
      prev
        .map((item) =>
          item.id === id ? { ...item, qty: item.qty + delta } : item,
        )
        .filter((item) => item.qty > 0),
    );
  };

  const removeItem = (id: string) => {
    setLoadItems((prev) => prev.filter((item) => item.id !== id));
  };

  const loadSummary = useMemo(
    () =>
      computeElectricalLoad(loadItems, phase, parseFloat(voltage), breakerAmps),
    [loadItems, phase, voltage, breakerAmps],
  );

  const hmiPresets = useMemo(
    () => FIXTURE_PRESETS.filter((p) => p.category === "hmi"),
    [],
  );
  const otherPresets = useMemo(
    () => FIXTURE_PRESETS.filter((p) => p.category !== "hmi"),
    [],
  );

  const parsedVoltage = parseFloat(voltage) || 220;

  return (
    <div className="space-y-6">
      {/* Row 1: Power Load Calculator & Breaker Sizing */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: System Setup & Fixture List */}
        <SectionCard className="lg:col-span-7 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-white/[0.08]">
            <div className="flex items-center gap-2">
              <Zap className="w-4 h-4 text-amber-400" aria-hidden="true" />
              <h2 className="text-sm font-semibold text-zinc-100">
                ค่ากำลังไฟ &amp; คำนวณโหลดเบรกเกอร์ (Electrical Load)
              </h2>
            </div>
            {loadItems.length > 0 && (
              <button
                type="button"
                onClick={() => setLoadItems([])}
                className="text-xs text-zinc-400 hover:text-red-300 px-2 py-1 rounded-md hover:bg-red-500/10 transition-colors"
              >
                ล้างรายการ
              </button>
            )}
          </div>

          {/* Power Phase & Voltage & Breaker */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
            <div className="space-y-1.5">
              <span className="block text-xs font-medium text-zinc-300">
                ระบบไฟฟ้า (Phase)
              </span>
              <div
                role="group"
                aria-label="เลือกระบบไฟฟ้า"
                className="p-1 rounded-lg bg-zinc-950 border border-white/[0.1] grid grid-cols-2 gap-1"
              >
                <button
                  type="button"
                  aria-pressed={phase === "1p"}
                  onClick={() => {
                    setPhase("1p");
                    setVoltage("220");
                  }}
                  className={`py-2 rounded-md text-xs font-semibold transition-colors ${
                    phase === "1p"
                      ? "bg-amber-400 text-zinc-950 shadow-sm"
                      : "text-zinc-400 hover:text-zinc-100"
                  }`}
                >
                  1 เฟส
                </button>
                <button
                  type="button"
                  aria-pressed={phase === "3p"}
                  onClick={() => {
                    setPhase("3p");
                    setVoltage("380");
                  }}
                  className={`py-2 rounded-md text-xs font-semibold transition-colors ${
                    phase === "3p"
                      ? "bg-emerald-400 text-zinc-950 shadow-sm"
                      : "text-zinc-400 hover:text-zinc-100"
                  }`}
                >
                  3 เฟส
                </button>
              </div>
            </div>

            <NumericField
              label="แรงดันไฟฟ้า (Voltage)"
              unit="V"
              type="number"
              value={voltage}
              step="10"
              onChange={(e) => setVoltage(e.target.value)}
            />

            <SelectField
              label="ขนาดเบรกเกอร์ (Amps)"
              value={breakerAmps}
              onChange={(e) => setBreakerAmps(Number(e.target.value))}
            >
              {BREAKER_OPTIONS.map((amp) => (
                <option key={amp} value={amp}>
                  {amp}A (ปลอดภัย ≤ {(amp * 0.8).toFixed(1)}A)
                </option>
              ))}
            </SelectField>
          </div>

          {/* Quick Add LED & Tungsten */}
          <div>
            <span className="text-xs text-zinc-400 block mb-2">
              เพิ่มโคม LED / Tungsten ด่วน (หรือกดเพิ่ม HMI จากตารางด้านล่าง):
            </span>
            <div className="flex flex-wrap gap-1.5">
              {otherPresets.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => addPresetFixture(preset)}
                  className="inline-flex items-center gap-1.5 text-xs font-mono px-2.5 py-1.5 rounded-lg bg-zinc-950 hover:bg-white/[0.06] text-zinc-200 border border-white/[0.08] hover:border-white/[0.2] transition-colors"
                >
                  <Plus className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                  <span>{preset.name}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Add Custom Fixture */}
          <div className="grid grid-cols-12 gap-2 pt-1">
            <input
              type="text"
              aria-label="ชื่อโคมไฟกำหนดเอง"
              value={customName}
              onChange={(e) => setCustomName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") addCustomFixture();
              }}
              placeholder="ชื่อโคม (เช่น Aputure 300x)"
              className="col-span-5 bg-zinc-950 border border-white/[0.1] focus:border-amber-400/80 focus:outline-none focus:ring-2 focus:ring-amber-400/20 rounded-lg px-3 py-2 text-xs text-white placeholder:text-zinc-500 transition-colors"
            />
            <input
              type="number"
              aria-label="กำลังวัตต์ของโคมกำหนดเอง"
              value={customWatts}
              onChange={(e) => setCustomWatts(e.target.value)}
              placeholder="Watts"
              className="col-span-3 bg-zinc-950 border border-white/[0.1] focus:border-amber-400/80 focus:outline-none focus:ring-2 focus:ring-amber-400/20 rounded-lg px-3 py-2 text-xs text-white font-mono tabular-nums placeholder:text-zinc-500 transition-colors"
            />
            <input
              type="number"
              aria-label="Power Factor (0.5 ถึง 1.0)"
              value={customPf}
              step="0.05"
              min="0.5"
              max="1"
              onChange={(e) => setCustomPf(e.target.value)}
              placeholder="PF"
              className="col-span-2 bg-zinc-950 border border-white/[0.1] focus:border-amber-400/80 focus:outline-none focus:ring-2 focus:ring-amber-400/20 rounded-lg px-2.5 py-2 text-xs text-white font-mono tabular-nums placeholder:text-zinc-500 transition-colors"
              title="Power Factor (0.5 - 1.0)"
            />
            <button
              type="button"
              onClick={addCustomFixture}
              className="col-span-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-zinc-950 font-semibold text-xs inline-flex items-center justify-center gap-1 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>เพิ่ม</span>
            </button>
          </div>

          {/* Active Load List */}
          <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
            {loadItems.length === 0 ? (
              <div className="py-8 px-4 text-center text-xs text-zinc-400 border border-dashed border-white/[0.1] bg-zinc-950/40 rounded-xl">
                ยังไม่มีโคมไฟในรายการ กดปุ่ม + ด้านบนหรือจากตารางเบส HMI ด้านล่าง
              </div>
            ) : (
              loadItems.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-2 p-3 rounded-xl bg-zinc-950/90 border border-white/[0.08] text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-white truncate">
                      {item.name}
                    </div>
                    <div className="text-xs font-mono tabular-nums text-zinc-400">
                      {item.watts.toLocaleString()}W · PF {item.powerFactor}
                      {item.strikeMultiplier > 1
                        ? ` · Strike ×${item.strikeMultiplier}`
                        : ""}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0 font-mono tabular-nums">
                    <button
                      type="button"
                      aria-label={`ลดจำนวน ${item.name}`}
                      onClick={() => updateItemQty(item.id, -1)}
                      className="inline-flex items-center justify-center w-7 h-7 rounded-md bg-surface-2 border border-white/[0.1] text-zinc-200 hover:text-white hover:bg-surface-3 transition-colors"
                    >
                      −
                    </button>
                    <span className="w-6 text-center font-semibold text-white">
                      {item.qty}
                    </span>
                    <button
                      type="button"
                      aria-label={`เพิ่มจำนวน ${item.name}`}
                      onClick={() => updateItemQty(item.id, 1)}
                      className="inline-flex items-center justify-center w-7 h-7 rounded-md bg-surface-2 border border-white/[0.1] text-zinc-200 hover:text-white hover:bg-surface-3 transition-colors"
                    >
                      +
                    </button>
                    <span className="w-16 text-right font-semibold text-amber-300">
                      {(item.watts * item.qty).toLocaleString()}W
                    </span>
                    <button
                      type="button"
                      aria-label={`ลบ ${item.name}`}
                      onClick={() => removeItem(item.id)}
                      className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-zinc-400 hover:text-red-300 hover:bg-red-500/10 transition-colors"
                      title="ลบรายการ"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </SectionCard>

        {/* Right: Load Summary & Breaker Status */}
        <SectionCard className="lg:col-span-5 flex flex-col justify-between space-y-5">
          <div className="space-y-4">
            <h3 className="text-sm font-semibold text-zinc-100 pb-2.5 border-b border-white/[0.08]">
              สรุปโหลดไฟฟ้า ({phase === "1p" ? "1-Phase" : "3-Phase"}{" "}
              <span className="font-mono tabular-nums">{parsedVoltage}V</span>)
            </h3>

            {/* Breaker Utilization Bar */}
            <div
              role="status"
              aria-live="polite"
              className="p-4 rounded-xl bg-zinc-950/90 border border-white/[0.08] space-y-2.5"
            >
              <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                <span className="text-zinc-300 font-sans">
                  โหลดเบรกเกอร์ {breakerAmps}A (กฎ 80% ≤{" "}
                  <span className="font-mono">
                    {loadSummary.safeBreakerAmps.toFixed(1)}A
                  </span>
                  )
                </span>
                <span
                  className={`font-semibold ${
                    loadSummary.breakerStatus === "safe"
                      ? "text-emerald-300"
                      : loadSummary.breakerStatus === "warning"
                        ? "text-amber-300"
                        : "text-red-300"
                  }`}
                >
                  {loadSummary.breakerUtilizationPercent.toFixed(1)}%
                </span>
              </div>

              <div
                aria-hidden="true"
                className="h-2.5 rounded-full bg-zinc-800 overflow-hidden"
              >
                <div
                  className={`h-full transition-[width] duration-200 ${
                    loadSummary.breakerStatus === "safe"
                      ? "bg-emerald-500"
                      : loadSummary.breakerStatus === "warning"
                        ? "bg-amber-400"
                        : "bg-red-500"
                  }`}
                  style={{
                    width: `${Math.min(loadSummary.breakerUtilizationPercent, 100)}%`,
                  }}
                />
              </div>

              <div className="text-xs leading-relaxed">
                {loadSummary.breakerStatus === "safe" && (
                  <span className="text-emerald-300">
                    ปลอดภัยสำหรับการใช้งานต่อเนื่อง
                  </span>
                )}
                {loadSummary.breakerStatus === "warning" && (
                  <span className="text-amber-300">
                    เกินกฎ 80% Continuous Load — ควรแบ่งเฟสหรือเพิ่มเบรกเกอร์
                  </span>
                )}
                {loadSummary.breakerStatus === "overload" && (
                  <span className="text-red-300">
                    โหลดเกินพิกัด {breakerAmps}A — เบรกเกอร์จะตัด!
                  </span>
                )}
              </div>
            </div>

            {/* 4 Key Electrical Metrics */}
            <div className="grid grid-cols-2 gap-3">
              <MetricTile
                align="center"
                label="กระแสใช้งาน (Running)"
                value={`${loadSummary.runningAmps.toFixed(1)} A`}
                valueClassName="text-amber-300"
                subtext={phase === "3p" ? "ต่อเฟส (Line)" : "วงจร 1 เฟส"}
              />

              <MetricTile
                align="center"
                label="กระแสสตาร์ท HMI (Strike)"
                value={`${loadSummary.staggeredStrikeAmps.toFixed(1)} A`}
                valueClassName="text-rose-300"
                subtext="จุดทีละโคม (Staggered)"
              />

              <MetricTile
                align="center"
                label="กำลังไฟรวม (Watts)"
                value={`${loadSummary.totalWatts.toLocaleString()} W`}
                subtext={`PF เฉลี่ย ${loadSummary.effectivePowerFactor.toFixed(2)}`}
              />

              <MetricTile
                align="center"
                label="ขนาดเครื่องปั่นไฟ (kVA)"
                value={`≥ ${loadSummary.recommendedGeneratorKVA.toFixed(1)} kVA`}
                valueClassName="text-emerald-300"
                subtext={`โหลดจริง ${loadSummary.totalKVA.toFixed(2)} kVA`}
              />
            </div>
          </div>

          <p className="text-xs text-zinc-400 leading-relaxed">
            <span className="font-mono text-zinc-300">
              I₁P = W / (V × PF), I₃P = W / (√3 × V × PF)
            </span>{" "}
            · เผื่อ Headroom 20% สำหรับเครื่องปั่นไฟ
          </p>
        </SectionCard>
      </div>

      {/* Row 2: HMI Base Flicker-Free Checker & Base HMI Specs Table */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Flicker-Free Checker */}
        <SectionCard className="lg:col-span-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-white/[0.08]">
            <div className="flex items-center gap-2">
              <Radio className="w-4 h-4 text-emerald-400" aria-hidden="true" />
              <h2 className="text-sm font-semibold text-zinc-100">
                เช็กไฟ HMI กระพริบ (Flicker-Free)
              </h2>
            </div>
            {Number.isFinite(syncedShutterSeconds) &&
              syncedShutterSeconds > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setFlickerFps(syncedFps || "25");
                    setFlickerShutter(formatShutterSpeed(syncedShutterSeconds));
                  }}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-mono font-semibold bg-emerald-400/15 text-emerald-300 border border-emerald-500/30 hover:bg-emerald-400/25 transition-colors"
                >
                  <ArrowDownToLine className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>ดึงจาก Exposure</span>
                </button>
              )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <span className="block text-xs font-medium text-zinc-300">
                ความถี่ไฟฟ้า (Hz)
              </span>
              <div
                role="group"
                aria-label="เลือกความถี่ไฟฟ้า"
                className="p-1 rounded-lg bg-zinc-950 border border-white/[0.1] grid grid-cols-2 gap-1"
              >
                <button
                  type="button"
                  aria-pressed={lineFreq === 50}
                  onClick={() => setLineFreq(50)}
                  className={`py-1.5 rounded-md text-xs font-semibold transition-colors ${
                    lineFreq === 50
                      ? "bg-amber-400 text-zinc-950 shadow-sm"
                      : "text-zinc-400 hover:text-zinc-100"
                  }`}
                >
                  50Hz
                </button>
                <button
                  type="button"
                  aria-pressed={lineFreq === 60}
                  onClick={() => setLineFreq(60)}
                  className={`py-1.5 rounded-md text-xs font-semibold transition-colors ${
                    lineFreq === 60
                      ? "bg-amber-400 text-zinc-950 shadow-sm"
                      : "text-zinc-400 hover:text-zinc-100"
                  }`}
                >
                  60Hz
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="block text-xs font-medium text-zinc-300">
                ชนิด Ballast
              </span>
              <div
                role="group"
                aria-label="เลือกชนิด Ballast"
                className="p-1 rounded-lg bg-zinc-950 border border-white/[0.1] grid grid-cols-2 gap-1"
              >
                <button
                  type="button"
                  aria-pressed={ballast === "magnetic"}
                  onClick={() => setBallast("magnetic")}
                  className={`py-1.5 rounded-md text-xs font-semibold transition-colors ${
                    ballast === "magnetic"
                      ? "bg-emerald-400 text-zinc-950 shadow-sm"
                      : "text-zinc-400 hover:text-zinc-100"
                  }`}
                >
                  Magnetic
                </button>
                <button
                  type="button"
                  aria-pressed={ballast === "electronic"}
                  onClick={() => setBallast("electronic")}
                  className={`py-1.5 rounded-md text-xs font-semibold transition-colors ${
                    ballast === "electronic"
                      ? "bg-emerald-400 text-zinc-950 shadow-sm"
                      : "text-zinc-400 hover:text-zinc-100"
                  }`}
                >
                  Electronic
                </button>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <NumericField
              label="เฟรมเรต (FPS)"
              accent="emerald"
              unit="fps"
              type="number"
              value={flickerFps}
              step="1"
              onChange={(e) => setFlickerFps(e.target.value)}
            />
            <NumericField
              label="Shutter Speed"
              accent="emerald"
              unit="s"
              type="text"
              value={flickerShutter}
              onChange={(e) => setFlickerShutter(e.target.value)}
              placeholder="1/50"
            />
          </div>

          {/* Flicker Result Banner */}
          <div
            role="status"
            aria-live="polite"
            className={`p-3.5 rounded-xl border text-xs leading-relaxed flex items-start gap-2.5 ${
              flickerEval.status === "safe"
                ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-200"
                : flickerEval.status === "caution"
                  ? "bg-amber-500/10 border-amber-500/30 text-amber-200"
                  : "bg-red-500/10 border-red-500/30 text-red-200"
            }`}
          >
            {flickerEval.status === "safe" ? (
              <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-emerald-400" aria-hidden="true" />
            ) : (
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" aria-hidden="true" />
            )}
            <span>{flickerEval.summary}</span>
          </div>

          {/* Safe Shutter Windows */}
          {flickerEval.safeOptions.length > 0 && (
            <div className="space-y-2">
              <span className="text-xs text-zinc-400 block">
                มุมชัตเตอร์ปลอดภัยสำหรับ{" "}
                <span className="font-mono tabular-nums text-zinc-200">
                  {flickerFps}fps @ {lineFreq}Hz
                </span>
                :
              </span>
              <div className="flex flex-wrap gap-1.5">
                {flickerEval.safeOptions.slice(0, 6).map((opt) => (
                  <button
                    key={opt.halfCycles}
                    type="button"
                    onClick={() =>
                      setFlickerShutter(opt.speedLabel.replace(/s$/, ""))
                    }
                    className="text-xs font-mono tabular-nums px-2.5 py-1 rounded-lg bg-zinc-950 border border-white/[0.08] hover:border-emerald-400/50 text-zinc-200 transition-colors"
                  >
                    <span className="text-emerald-300 font-semibold">
                      {opt.angleLabel}
                    </span>{" "}
                    <span className="text-zinc-400">({opt.speedLabel})</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </SectionCard>

        {/* Base HMI Specs Reference Table */}
        <SectionCard className="lg:col-span-7 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-white/[0.08]">
            <h2 className="text-sm font-semibold text-zinc-100">
              ตารางสเปกเบส HMI (Base HMI 5600K · ~90 lm/W)
            </h2>
            <span className="text-xs font-mono tabular-nums text-zinc-400">
              {parsedVoltage}V (
              {ballast === "magnetic" ? "Magnetic PF 0.85" : "Electronic PF 0.98"}
              )
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-white/[0.08] text-zinc-400 font-medium">
                  <th className="pb-2.5 pr-3">รุ่นโคม HMI</th>
                  <th className="pb-2.5 pr-3">Watts</th>
                  <th className="pb-2.5 pr-3">Lumens (โดยประมาณ)</th>
                  <th className="pb-2.5 pr-3">Run Amps</th>
                  <th className="pb-2.5 pr-3">Strike Amps</th>
                  <th className="pb-2.5 text-right">เพิ่มโหลด</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06] font-mono tabular-nums">
                {hmiPresets.map((preset) => {
                  const pf =
                    ballast === "magnetic"
                      ? preset.powerFactorMagnetic
                      : preset.powerFactorElectronic;
                  const runAmps = preset.watts / (parsedVoltage * pf);
                  const strikeAmps = runAmps * preset.strikeMultiplier;
                  return (
                    <tr
                      key={preset.id}
                      className="hover:bg-white/[0.03] transition-colors"
                    >
                      <td className="py-2.5 pr-3 font-sans font-semibold text-white">
                        {preset.name}
                      </td>
                      <td className="py-2.5 pr-3 text-amber-300">
                        {preset.watts.toLocaleString()}W
                      </td>
                      <td className="py-2.5 pr-3 text-zinc-300">
                        ~{preset.approxLumens.toLocaleString()} lm
                      </td>
                      <td className="py-2.5 pr-3 text-emerald-300 font-semibold">
                        {runAmps.toFixed(1)} A
                      </td>
                      <td className="py-2.5 pr-3 text-rose-300">
                        {strikeAmps.toFixed(1)} A
                      </td>
                      <td className="py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => addPresetFixture(preset)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-sans font-semibold bg-amber-400/15 text-amber-300 border border-amber-500/30 hover:bg-amber-400 hover:text-zinc-950 transition-colors"
                        >
                          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>เพิ่ม</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </SectionCard>
      </div>
    </div>
  );
}
