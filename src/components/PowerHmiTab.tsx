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
        ballast
      ),
    [flickerFps, flickerShutter, lineFreq, ballast]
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
        (item) => item.name === preset.name && item.watts === preset.watts
      );
      if (existing) {
        return prev.map((item) =>
          item.id === existing.id ? { ...item, qty: item.qty + 1 } : item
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
          item.id === id ? { ...item, qty: item.qty + delta } : item
        )
        .filter((item) => item.qty > 0)
    );
  };

  const removeItem = (id: string) => {
    setLoadItems((prev) => prev.filter((item) => item.id !== id));
  };

  const loadSummary = useMemo(
    () =>
      computeElectricalLoad(loadItems, phase, parseFloat(voltage), breakerAmps),
    [loadItems, phase, voltage, breakerAmps]
  );

  const hmiPresets = useMemo(
    () => FIXTURE_PRESETS.filter((p) => p.category === "hmi"),
    []
  );
  const otherPresets = useMemo(
    () => FIXTURE_PRESETS.filter((p) => p.category !== "hmi"),
    []
  );

  const parsedVoltage = parseFloat(voltage) || 220;

  return (
    <div className="space-y-8">
      {/* Row 1: Power Load Calculator & Breaker Sizing */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left: System Setup & Fixture List */}
        <div className="lg:col-span-7 p-5 sm:p-7 rounded-3xl bg-zinc-900/60 border border-zinc-800/80 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-zinc-800">
            <div className="flex items-center gap-2">
              <Zap className="w-4 h-4 text-amber-400" />
              <h2 className="text-sm font-mono uppercase font-bold text-zinc-200 tracking-wider">
                ค่ากำลังไฟ & คำนวณโหลดเบรกเกอร์ (Electrical Load)
              </h2>
            </div>
            {loadItems.length > 0 && (
              <button
                type="button"
                onClick={() => setLoadItems([])}
                className="text-xs font-mono text-red-400 hover:text-red-300"
              >
                ล้างรายการ
              </button>
            )}
          </div>

          {/* Power Phase & Voltage & Breaker */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[10px] font-mono text-zinc-400 font-bold uppercase mb-1">
                ระบบไฟฟ้า (Phase)
              </label>
              <div className="p-1 rounded-xl bg-zinc-950 border border-zinc-800 grid grid-cols-2 gap-1">
                <button
                  type="button"
                  onClick={() => {
                    setPhase("1p");
                    setVoltage("220");
                  }}
                  className={`py-1.5 rounded-lg text-xs font-bold ${
                    phase === "1p"
                      ? "bg-amber-400 text-black"
                      : "text-zinc-400 hover:text-white"
                  }`}
                >
                  1 เฟส (220V)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPhase("3p");
                    setVoltage("380");
                  }}
                  className={`py-1.5 rounded-lg text-xs font-bold ${
                    phase === "3p"
                      ? "bg-emerald-400 text-black"
                      : "text-zinc-400 hover:text-white"
                  }`}
                >
                  3 เฟส (380V)
                </button>
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-mono text-zinc-400 font-bold uppercase mb-1">
                แรงดันไฟฟ้า (Voltage V)
              </label>
              <input
                type="number"
                value={voltage}
                step="10"
                onChange={(e) => setVoltage(e.target.value)}
                className="w-full bg-zinc-950 border border-zinc-700/80 focus:border-amber-400 rounded-xl px-3.5 py-2 text-sm font-bold text-white outline-none font-mono"
              />
            </div>

            <div>
              <label className="block text-[10px] font-mono text-zinc-400 font-bold uppercase mb-1">
                ขนาดเบรกเกอร์ (Amps)
              </label>
              <select
                value={breakerAmps}
                onChange={(e) => setBreakerAmps(Number(e.target.value))}
                className="w-full bg-zinc-950 border border-zinc-700/80 focus:border-amber-400 rounded-xl px-3 py-2 text-sm font-bold text-white outline-none font-mono"
              >
                {BREAKER_OPTIONS.map((amp) => (
                  <option key={amp} value={amp}>
                    {amp}A (ปลอดภัย ≤ {(amp * 0.8).toFixed(1)}A)
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Quick Add LED & Tungsten */}
          <div>
            <span className="text-[10px] font-mono text-zinc-500 uppercase tracking-wider block mb-2">
              เพิ่มโคม LED / Tungsten ด่วน (หรือกดเพิ่ม HMI จากตารางด้านล่าง):
            </span>
            <div className="flex flex-wrap gap-1.5">
              {otherPresets.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => addPresetFixture(preset)}
                  className="inline-flex items-center gap-1 text-[11px] font-mono px-2.5 py-1.5 rounded-lg bg-zinc-950 hover:bg-zinc-800 text-zinc-300 border border-zinc-800 transition-colors"
                >
                  <Plus className="w-3 h-3 text-emerald-400" />
                  <span>{preset.name}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Add Custom Fixture */}
          <div className="grid grid-cols-12 gap-2 pt-1">
            <input
              type="text"
              value={customName}
              onChange={(e) => setCustomName(e.target.value)}
              placeholder="ชื่อโคม (เช่น Aputure 300x)"
              className="col-span-5 bg-zinc-950 border border-zinc-800 focus:border-amber-400 rounded-xl px-3 py-2 text-xs text-white outline-none font-mono"
            />
            <input
              type="number"
              value={customWatts}
              onChange={(e) => setCustomWatts(e.target.value)}
              placeholder="Watts"
              className="col-span-3 bg-zinc-950 border border-zinc-800 focus:border-amber-400 rounded-xl px-3 py-2 text-xs text-white outline-none font-mono"
            />
            <input
              type="number"
              value={customPf}
              step="0.05"
              min="0.5"
              max="1"
              onChange={(e) => setCustomPf(e.target.value)}
              placeholder="PF"
              className="col-span-2 bg-zinc-950 border border-zinc-800 focus:border-amber-400 rounded-xl px-2.5 py-2 text-xs text-white outline-none font-mono"
              title="Power Factor (0.5 - 1.0)"
            />
            <button
              type="button"
              onClick={addCustomFixture}
              className="col-span-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-black font-bold text-xs flex items-center justify-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>เพิ่ม</span>
            </button>
          </div>

          {/* Active Load List */}
          <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
            {loadItems.length === 0 ? (
              <div className="py-6 text-center text-xs font-mono text-zinc-500 border border-dashed border-zinc-800 rounded-2xl">
                ยังไม่มีโคมไฟในรายการ กดปุ่ม + ด้านบนหรือจากตารางเบส HMI ด้านล่าง
              </div>
            ) : (
              loadItems.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-2 p-3 rounded-xl bg-zinc-950 border border-zinc-800 text-xs font-mono"
                >
                  <div className="min-w-0">
                    <div className="font-bold text-white truncate">
                      {item.name}
                    </div>
                    <div className="text-[10px] text-zinc-500">
                      {item.watts.toLocaleString()}W • PF {item.powerFactor}
                      {item.strikeMultiplier > 1
                        ? ` • Strike ×${item.strikeMultiplier}`
                        : ""}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => updateItemQty(item.id, -1)}
                      className="w-6 h-6 rounded-md bg-zinc-900 border border-zinc-700 text-zinc-300 hover:text-white"
                    >
                      −
                    </button>
                    <span className="w-5 text-center font-bold text-white">
                      {item.qty}
                    </span>
                    <button
                      type="button"
                      onClick={() => updateItemQty(item.id, 1)}
                      className="w-6 h-6 rounded-md bg-zinc-900 border border-zinc-700 text-zinc-300 hover:text-white"
                    >
                      +
                    </button>
                    <span className="w-16 text-right font-bold text-amber-300">
                      {(item.watts * item.qty).toLocaleString()}W
                    </span>
                    <button
                      type="button"
                      onClick={() => removeItem(item.id)}
                      className="text-zinc-500 hover:text-red-400"
                      title="ลบรายการ"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Right: Load Summary & Breaker Status */}
        <div className="lg:col-span-5 p-5 sm:p-7 rounded-3xl bg-zinc-900/60 border border-zinc-800/80 flex flex-col justify-between space-y-5">
          <div className="space-y-4">
            <h3 className="text-sm font-mono uppercase font-bold text-zinc-200 tracking-wider pb-2 border-b border-zinc-800">
              สรุปโหลดไฟฟ้า ({phase === "1p" ? "1-Phase" : "3-Phase"}{" "}
              {parsedVoltage}V)
            </h3>

            {/* Breaker Utilization Bar */}
            <div className="p-4 rounded-2xl bg-zinc-950 border border-zinc-800 space-y-2.5">
              <div className="flex items-center justify-between text-xs font-mono">
                <span className="text-zinc-400">
                  โหลดเบรกเกอร์ {breakerAmps}A (กฎ 80% ≤{" "}
                  {loadSummary.safeBreakerAmps.toFixed(1)}A)
                </span>
                <span
                  className={`font-bold ${
                    loadSummary.breakerStatus === "safe"
                      ? "text-emerald-400"
                      : loadSummary.breakerStatus === "warning"
                      ? "text-amber-400"
                      : "text-red-400"
                  }`}
                >
                  {loadSummary.breakerUtilizationPercent.toFixed(1)}%
                </span>
              </div>

              <div className="h-2.5 rounded-full bg-zinc-800 overflow-hidden">
                <div
                  className={`h-full transition-all ${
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

              <div className="text-[11px] font-mono">
                {loadSummary.breakerStatus === "safe" && (
                  <span className="text-emerald-400">
                    🟢 ปลอดภัยสำหรับการใช้งานต่อเนื่อง
                  </span>
                )}
                {loadSummary.breakerStatus === "warning" && (
                  <span className="text-amber-300">
                    🟡 เกินกฎ 80% Continuous Load — ควรแบ่งเฟสหรือเพิ่มเบรกเกอร์
                  </span>
                )}
                {loadSummary.breakerStatus === "overload" && (
                  <span className="text-red-400">
                    🔴 โหลดเกินพิกัด {breakerAmps}A — เบรกเกอร์จะตัด!
                  </span>
                )}
              </div>
            </div>

            {/* 4 Key Electrical Metrics */}
            <div className="grid grid-cols-2 gap-3">
              <div className="p-3.5 rounded-2xl bg-zinc-950 border border-zinc-800 text-center">
                <span className="text-[10px] font-mono text-zinc-500 uppercase block">
                  กระแสใช้งาน (Running)
                </span>
                <div className="text-2xl sm:text-3xl font-black text-amber-400 mt-1 font-mono">
                  {loadSummary.runningAmps.toFixed(1)} A
                </div>
                <div className="text-[10px] font-mono text-zinc-500">
                  {phase === "3p" ? "ต่อเฟส (Line)" : "วงจร 1 เฟส"}
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-zinc-950 border border-zinc-800 text-center">
                <span className="text-[10px] font-mono text-zinc-500 uppercase block">
                  กระแสสตาร์ท HMI (Strike)
                </span>
                <div className="text-2xl sm:text-3xl font-black text-rose-400 mt-1 font-mono">
                  {loadSummary.staggeredStrikeAmps.toFixed(1)} A
                </div>
                <div className="text-[10px] font-mono text-zinc-500">
                  จุดทีละโคม (Staggered)
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-zinc-950 border border-zinc-800 text-center">
                <span className="text-[10px] font-mono text-zinc-500 uppercase block">
                  กำลังไฟรวม (Watts)
                </span>
                <div className="text-xl font-bold text-white mt-1 font-mono">
                  {loadSummary.totalWatts.toLocaleString()} W
                </div>
                <div className="text-[10px] font-mono text-zinc-500">
                  PF เฉลี่ย {loadSummary.effectivePowerFactor.toFixed(2)}
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-zinc-950 border border-zinc-800 text-center">
                <span className="text-[10px] font-mono text-zinc-500 uppercase block">
                  ขนาดเครื่องปั่นไฟ (kVA)
                </span>
                <div className="text-xl font-bold text-emerald-400 mt-1 font-mono">
                  ≥ {loadSummary.recommendedGeneratorKVA.toFixed(1)} kVA
                </div>
                <div className="text-[10px] font-mono text-zinc-500">
                  โหลดจริง {loadSummary.totalKVA.toFixed(2)} kVA
                </div>
              </div>
            </div>
          </div>

          <p className="text-[11px] font-mono text-zinc-500">
            สูตร: I₁P = W / (V × PF), I₃P = W / (√3 × V × PF) • เผื่อ Headroom
            20% สำหรับเครื่องปั่นไฟ
          </p>
        </div>
      </div>

      {/* Row 2: HMI Base Flicker-Free Checker & Base HMI Specs Table */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Flicker-Free Checker */}
        <div className="lg:col-span-5 p-5 sm:p-7 rounded-3xl bg-zinc-900/60 border border-zinc-800/80 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-zinc-800">
            <div className="flex items-center gap-2">
              <Radio className="w-4 h-4 text-emerald-400" />
              <h2 className="text-sm font-mono uppercase font-bold text-zinc-200 tracking-wider">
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
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-mono font-bold bg-emerald-400/15 text-emerald-300 border border-emerald-500/30 hover:bg-emerald-400/25 transition-colors"
                >
                  <ArrowDownToLine className="w-3 h-3" />
                  <span>ดึงจาก Exposure</span>
                </button>
              )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[10px] font-mono text-zinc-400 font-bold uppercase mb-1">
                ความถี่ไฟฟ้า (Hz)
              </label>
              <div className="p-1 rounded-xl bg-zinc-950 border border-zinc-800 grid grid-cols-2 gap-1">
                <button
                  type="button"
                  onClick={() => setLineFreq(50)}
                  className={`py-1.5 rounded-lg text-xs font-bold ${
                    lineFreq === 50
                      ? "bg-amber-400 text-black"
                      : "text-zinc-400 hover:text-white"
                  }`}
                >
                  50Hz (ไทย)
                </button>
                <button
                  type="button"
                  onClick={() => setLineFreq(60)}
                  className={`py-1.5 rounded-lg text-xs font-bold ${
                    lineFreq === 60
                      ? "bg-amber-400 text-black"
                      : "text-zinc-400 hover:text-white"
                  }`}
                >
                  60Hz (US)
                </button>
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-mono text-zinc-400 font-bold uppercase mb-1">
                ชนิด Ballast
              </label>
              <div className="p-1 rounded-xl bg-zinc-950 border border-zinc-800 grid grid-cols-2 gap-1">
                <button
                  type="button"
                  onClick={() => setBallast("magnetic")}
                  className={`py-1.5 rounded-lg text-xs font-bold ${
                    ballast === "magnetic"
                      ? "bg-emerald-400 text-black"
                      : "text-zinc-400 hover:text-white"
                  }`}
                >
                  Magnetic
                </button>
                <button
                  type="button"
                  onClick={() => setBallast("electronic")}
                  className={`py-1.5 rounded-lg text-xs font-bold ${
                    ballast === "electronic"
                      ? "bg-emerald-400 text-black"
                      : "text-zinc-400 hover:text-white"
                  }`}
                >
                  Electronic
                </button>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[10px] font-mono text-zinc-400 font-bold uppercase mb-1">
                เฟรมเรต (FPS)
              </label>
              <input
                type="number"
                value={flickerFps}
                step="1"
                onChange={(e) => setFlickerFps(e.target.value)}
                className="w-full bg-zinc-950 border border-zinc-700/80 focus:border-emerald-400 rounded-xl px-3.5 py-2.5 text-sm font-bold text-white outline-none font-mono"
              />
            </div>
            <div>
              <label className="block text-[10px] font-mono text-zinc-400 font-bold uppercase mb-1">
                Shutter Speed
              </label>
              <input
                type="text"
                value={flickerShutter}
                onChange={(e) => setFlickerShutter(e.target.value)}
                placeholder="1/50"
                className="w-full bg-zinc-950 border border-zinc-700/80 focus:border-emerald-400 rounded-xl px-3.5 py-2.5 text-sm font-bold text-white outline-none font-mono"
              />
            </div>
          </div>

          {/* Flicker Result Banner */}
          <div
            className={`p-3.5 rounded-2xl border text-xs font-mono flex items-start gap-2.5 ${
              flickerEval.status === "safe"
                ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
                : flickerEval.status === "caution"
                ? "bg-amber-500/10 border-amber-500/30 text-amber-300"
                : "bg-red-500/10 border-red-500/30 text-red-300"
            }`}
          >
            {flickerEval.status === "safe" ? (
              <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
            ) : (
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
            )}
            <span>{flickerEval.summary}</span>
          </div>

          {/* Safe Shutter Windows */}
          {flickerEval.safeOptions.length > 0 && (
            <div className="space-y-2">
              <span className="text-[10px] font-mono text-zinc-500 uppercase block">
                มุมชัตเตอร์ปลอดภัยสำหรับ {flickerFps}fps @ {lineFreq}Hz:
              </span>
              <div className="flex flex-wrap gap-1.5">
                {flickerEval.safeOptions.slice(0, 6).map((opt) => (
                  <button
                    key={opt.halfCycles}
                    type="button"
                    onClick={() =>
                      setFlickerShutter(opt.speedLabel.replace(/s$/, ""))
                    }
                    className="text-[11px] font-mono px-2.5 py-1 rounded-lg bg-zinc-950 border border-zinc-800 hover:border-emerald-500/50 text-zinc-200"
                  >
                    <span className="text-emerald-400 font-bold">
                      {opt.angleLabel}
                    </span>{" "}
                    <span className="text-zinc-500">({opt.speedLabel})</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Base HMI Specs Reference Table */}
        <div className="lg:col-span-7 p-5 sm:p-7 rounded-3xl bg-zinc-900/60 border border-zinc-800/80 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-zinc-800">
            <h2 className="text-sm font-mono uppercase font-bold text-zinc-200 tracking-wider">
              ตารางสเปกเบส HMI (Base HMI 5600K • ~90 lm/W)
            </h2>
            <span className="text-[11px] font-mono text-zinc-500">
              คำนวณกระแสที่ {parsedVoltage}V (
              {ballast === "magnetic" ? "Magnetic PF 0.85" : "Electronic PF 0.98"}
              )
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-mono">
              <thead>
                <tr className="border-b border-zinc-800 text-zinc-400">
                  <th className="pb-2">รุ่นโคม HMI</th>
                  <th className="pb-2">Watts</th>
                  <th className="pb-2">Lumens (โดยประมาณ)</th>
                  <th className="pb-2">Run Amps</th>
                  <th className="pb-2">Strike Amps</th>
                  <th className="pb-2 text-right">เพิ่มโหลด</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/70">
                {hmiPresets.map((preset) => {
                  const pf =
                    ballast === "magnetic"
                      ? preset.powerFactorMagnetic
                      : preset.powerFactorElectronic;
                  const runAmps = preset.watts / (parsedVoltage * pf);
                  const strikeAmps = runAmps * preset.strikeMultiplier;
                  return (
                    <tr key={preset.id} className="hover:bg-zinc-800/30">
                      <td className="py-2 font-bold text-white">
                        {preset.name}
                      </td>
                      <td className="py-2 text-amber-300">
                        {preset.watts.toLocaleString()}W
                      </td>
                      <td className="py-2 text-zinc-300">
                        ~{preset.approxLumens.toLocaleString()} lm
                      </td>
                      <td className="py-2 text-emerald-400 font-bold">
                        {runAmps.toFixed(1)} A
                      </td>
                      <td className="py-2 text-rose-300">
                        {strikeAmps.toFixed(1)} A
                      </td>
                      <td className="py-2 text-right">
                        <button
                          type="button"
                          onClick={() => addPresetFixture(preset)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-amber-400/15 text-amber-300 border border-amber-500/30 hover:bg-amber-400 hover:text-black transition-colors"
                        >
                          <Plus className="w-3 h-3" />
                          <span>เพิ่ม</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
