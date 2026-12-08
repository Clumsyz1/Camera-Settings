"use client";

import {
  computeDimmerPercent,
  computeFcToWatts,
  computeLightDistance,
  LAMP_TYPE_SPECS,
  type DimmerCalcMode,
  type DistanceCalcMode,
  type IlluminanceUnit,
  type LampTypeId,
} from "@/lib/photometry";
import {
  AlertTriangle,
  ArrowDownToLine,
  Percent,
  Ruler,
  Zap,
} from "lucide-react";
import { useMemo, useState } from "react";

export interface LightingTabSyncProps {
  syncedLux: number;
  syncedFC: number;
}

export default function LightingDistanceTab({
  syncedLux,
  syncedFC,
}: LightingTabSyncProps) {
  // --- 1. Inverse Square Law (Light Distance) ---
  const [distMode, setDistMode] =
    useState<DistanceCalcMode>("find-illuminance");
  const [distIllumUnit, setDistIllumUnit] = useState<IlluminanceUnit>("lux");
  const [distE1, setDistE1] = useState<string>("1280");
  const [distD1, setDistD1] = useState<string>("2");
  const [distTarget, setDistTarget] = useState<string>("4");

  const distanceResult = useMemo(
    () =>
      computeLightDistance(
        distMode,
        parseFloat(distE1),
        distIllumUnit,
        parseFloat(distD1),
        "m",
        parseFloat(distTarget),
      ),
    [distMode, distE1, distIllumUnit, distD1, distTarget],
  );

  // --- 2. Lux to Dimmer % ---
  const [dimmerMode, setDimmerMode] = useState<DimmerCalcMode>("find-percent");
  const [dimmerMax, setDimmerMax] = useState<string>("2560");
  const [dimmerInput, setDimmerInput] = useState<string>("640");

  const dimmerResult = useMemo(
    () =>
      computeDimmerPercent(
        dimmerMode,
        parseFloat(dimmerMax),
        parseFloat(dimmerInput),
        "lux",
      ),
    [dimmerMode, dimmerMax, dimmerInput],
  );

  // --- 3. Lux to Watts ---
  const [fcIlluminance, setFcIlluminance] = useState<string>("320");
  const [fcDistance, setFcDistance] = useState<string>("3");
  const [fcBeamAngle, setFcBeamAngle] = useState<string>("45");
  const [lampType, setLampType] = useState<LampTypeId>("hmi");
  const [efficacyInput, setEfficacyInput] = useState<string>("90");
  const [opticalEffPercent, setOpticalEffPercent] = useState<string>("45");

  const handleLampTypeChange = (nextId: LampTypeId) => {
    setLampType(nextId);
    const spec = LAMP_TYPE_SPECS.find((s) => s.id === nextId);
    if (spec && nextId !== "custom") {
      setEfficacyInput(String(spec.efficacyLmPerW));
      setOpticalEffPercent(String(Math.round(spec.opticalEfficiency * 100)));
    }
  };

  const fcWattsResult = useMemo(
    () =>
      computeFcToWatts(
        parseFloat(fcIlluminance),
        "lux",
        parseFloat(fcDistance),
        "m",
        parseFloat(fcBeamAngle),
        parseFloat(efficacyInput),
        parseFloat(opticalEffPercent) / 100,
      ),
    [
      fcIlluminance,
      fcDistance,
      fcBeamAngle,
      efficacyInput,
      opticalEffPercent,
    ],
  );

  const hasSyncedExposure =
    Number.isFinite(syncedLux) &&
    syncedLux > 0 &&
    Number.isFinite(syncedFC) &&
    syncedFC > 0;

  return (
    <div className="space-y-8">
      {/* Row 1: Light Distance (Inverse Square Law) & Dimmer % */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Card 1: Inverse Square Law */}
        <div className="lg:col-span-6 p-5 sm:p-7 rounded-3xl bg-zinc-900/60 border border-zinc-800/80 space-y-5 flex flex-col justify-between">
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-zinc-800">
              <div className="flex items-center gap-2">
                <Ruler className="w-4 h-4 text-amber-400" />
                <h2 className="text-sm font-mono uppercase font-bold text-zinc-200 tracking-wider">
                  Inverse Square Law(ระยะไฟ)
                </h2>
              </div>
              {hasSyncedExposure && (
                <button
                  type="button"
                  onClick={() => {
                    const val =
                      distIllumUnit === "lux"
                        ? syncedLux.toFixed(1)
                        : syncedFC.toFixed(1);
                    if (distMode === "find-distance") {
                      setDistTarget(val);
                    } else {
                      setDistE1(val);
                    }
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-mono font-bold bg-amber-400/15 text-amber-300 border border-amber-500/30 hover:bg-amber-400/25 transition-colors"
                >
                  <ArrowDownToLine className="w-3 h-3" />
                  <span>ดึงค่าจาก Exposure</span>
                </button>
              )}
            </div>

            {/* Mode Toggle */}
            <div className="p-1 rounded-xl bg-zinc-950 border border-zinc-800 grid grid-cols-2 gap-1">
              <button
                type="button"
                onClick={() => {
                  setDistMode("find-illuminance");
                  setDistTarget("4");
                }}
                className={`py-2 rounded-lg text-xs font-bold transition-all ${
                  distMode === "find-illuminance"
                    ? "bg-amber-400 text-black"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                หาแสงที่ระยะใหม่ (E₂)
              </button>
              <button
                type="button"
                onClick={() => {
                  setDistMode("find-distance");
                  setDistTarget("320");
                }}
                className={`py-2 rounded-lg text-xs font-bold transition-all ${
                  distMode === "find-distance"
                    ? "bg-emerald-400 text-black"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                หาระยะที่ต้องวางไฟ (d₂)
              </button>
            </div>

            {/* Unit Switch */}
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
              <div className="inline-flex items-center gap-1 bg-zinc-950 p-0.5 rounded-lg border border-zinc-800">
                <button
                  type="button"
                  onClick={() => setDistIllumUnit("lux")}
                  className={`px-2.5 py-1 rounded-md font-bold ${
                    distIllumUnit === "lux"
                      ? "bg-zinc-800 text-white"
                      : "text-zinc-500 hover:text-zinc-300"
                  }`}
                >
                  Lux
                </button>
                <button
                  type="button"
                  onClick={() => setDistIllumUnit("fc")}
                  className={`px-2.5 py-1 rounded-md font-bold ${
                    distIllumUnit === "fc"
                      ? "bg-zinc-800 text-white"
                      : "text-zinc-500 hover:text-zinc-300"
                  }`}
                >
                  Foot-Candle
                </button>
              </div>
              <span className="px-2.5 py-1 rounded-lg bg-zinc-950 border border-zinc-800 text-zinc-400">
                หน่วยระยะ: เมตร (m)
              </span>
            </div>

            {/* Inputs */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[10px] font-mono text-zinc-400 font-bold uppercase mb-1">
                  แสงเดิม E₁ ({distIllumUnit.toUpperCase()})
                </label>
                <input
                  type="number"
                  value={distE1}
                  step="10"
                  onChange={(e) => setDistE1(e.target.value)}
                  className="w-full bg-zinc-950 border border-zinc-700/80 focus:border-amber-400 rounded-xl px-3.5 py-2.5 text-sm font-bold text-white outline-none font-mono"
                />
              </div>
              <div>
                <label className="block text-[10px] font-mono text-zinc-400 font-bold uppercase mb-1">
                  ระยะเดิม d₁ (m)
                </label>
                <input
                  type="number"
                  value={distD1}
                  step="0.5"
                  onChange={(e) => setDistD1(e.target.value)}
                  className="w-full bg-zinc-950 border border-zinc-700/80 focus:border-amber-400 rounded-xl px-3.5 py-2.5 text-sm font-bold text-white outline-none font-mono"
                />
              </div>
              <div>
                <label
                  className={`block text-[10px] font-mono font-bold uppercase mb-1 ${
                    distMode === "find-illuminance"
                      ? "text-amber-400"
                      : "text-emerald-400"
                  }`}
                >
                  {distMode === "find-illuminance"
                    ? "ระยะที่ต้องการ d₂ (m)"
                    : `แสงเป้าหมาย E₂ (${distIllumUnit.toUpperCase()})`}
                </label>
                <input
                  type="number"
                  value={distTarget}
                  step={distMode === "find-illuminance" ? "0.5" : "10"}
                  onChange={(e) => setDistTarget(e.target.value)}
                  className="w-full bg-zinc-950 border border-zinc-700/80 focus:border-amber-400 rounded-xl px-3.5 py-2.5 text-sm font-bold text-white outline-none font-mono"
                />
              </div>
            </div>
          </div>

          {/* Output */}
          <div className="pt-2">
            <div className="p-3.5 rounded-2xl bg-zinc-950 border border-zinc-800 text-center">
              <span className="text-[10px] font-mono text-zinc-500 uppercase block">
                {distMode === "find-illuminance"
                  ? "แสงที่ระยะใหม่ (Lux / FC)"
                  : "ระยะที่ต้องวางไฟ (เมตร)"}
              </span>
              <div className="text-xl sm:text-2xl font-black text-amber-400 mt-1 font-mono">
                {!distanceResult.valid
                  ? "--"
                  : distMode === "find-illuminance"
                    ? `${distanceResult.newLux.toFixed(1)} lx`
                    : `${distanceResult.newDistanceMeters.toFixed(2)} m`}
              </div>
              {distMode === "find-illuminance" && (
                <div className="text-[11px] font-mono text-zinc-400 mt-0.5">
                  {!distanceResult.valid
                    ? "--"
                    : `${distanceResult.newFC.toFixed(1)} fc`}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Card 2: Lux to Dimmer % */}
        <div className="lg:col-span-6 p-5 sm:p-7 rounded-3xl bg-zinc-900/60 border border-zinc-800/80 space-y-5 flex flex-col justify-between">
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-zinc-800">
              <div className="flex items-center gap-2">
                <Percent className="w-4 h-4 text-emerald-400" />
                <h2 className="text-sm font-mono uppercase font-bold text-zinc-200 tracking-wider">
                  Lux แปลงเป็น % (Dimmer & Ratio)
                </h2>
              </div>
              {hasSyncedExposure && dimmerMode === "find-percent" && (
                <button
                  type="button"
                  onClick={() => setDimmerInput(syncedLux.toFixed(1))}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-mono font-bold bg-emerald-400/15 text-emerald-300 border border-emerald-500/30 hover:bg-emerald-400/25 transition-colors"
                >
                  <ArrowDownToLine className="w-3 h-3" />
                  <span>ดึงค่าจาก Exposure</span>
                </button>
              )}
            </div>

            {/* Mode Toggle */}
            <div className="p-1 rounded-xl bg-zinc-950 border border-zinc-800 grid grid-cols-2 gap-1">
              <button
                type="button"
                onClick={() => {
                  setDimmerMode("find-percent");
                  setDimmerInput("640");
                }}
                className={`py-2 rounded-lg text-xs font-bold transition-all ${
                  dimmerMode === "find-percent"
                    ? "bg-emerald-400 text-black"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                Lux → % Dimmer
              </button>
              <button
                type="button"
                onClick={() => {
                  setDimmerMode("find-illuminance");
                  setDimmerInput("50");
                }}
                className={`py-2 rounded-lg text-xs font-bold transition-all ${
                  dimmerMode === "find-illuminance"
                    ? "bg-amber-400 text-black"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                % Dimmer → Lux
              </button>
            </div>

            {/* Inputs */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[10px] font-mono text-zinc-400 font-bold uppercase mb-1">
                  แสงสูงสุดของโคมที่ 100% (LUX)
                </label>
                <input
                  type="number"
                  value={dimmerMax}
                  step="10"
                  onChange={(e) => setDimmerMax(e.target.value)}
                  className="w-full bg-zinc-950 border border-zinc-700/80 focus:border-emerald-400 rounded-xl px-3.5 py-2.5 text-sm font-bold text-white outline-none font-mono"
                />
              </div>
              <div>
                <label className="block text-[10px] font-mono text-emerald-400 font-bold uppercase mb-1">
                  {dimmerMode === "find-percent"
                    ? "แสงเป้าหมาย (LUX)"
                    : "ระดับ Dimmer (Linear %)"}
                </label>
                <input
                  type="number"
                  value={dimmerInput}
                  step={dimmerMode === "find-percent" ? "10" : "5"}
                  onChange={(e) => setDimmerInput(e.target.value)}
                  className="w-full bg-zinc-950 border border-zinc-700/80 focus:border-emerald-400 rounded-xl px-3.5 py-2.5 text-sm font-bold text-white outline-none font-mono"
                />
              </div>
            </div>

            {dimmerResult.valid && dimmerResult.isOverMax && (
              <div className="flex items-center gap-2 p-2.5 rounded-xl bg-red-500/10 border border-red-500/30 text-xs font-mono text-red-300">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>
                  แสงเป้าหมายสูงกว่ากำลังสูงสุด 100% ของโคม —
                  ต้องขยับไฟเข้าใกล้ขึ้นหรือเพิ่มขนาดวัตต์
                </span>
              </div>
            )}
          </div>

          {/* Outputs */}
          <div className="grid grid-cols-3 gap-2.5 pt-2">
            <div className="p-3 rounded-2xl bg-zinc-950 border border-zinc-800 text-center">
              <span className="text-[10px] font-mono text-zinc-500 uppercase block">
                Linear %
              </span>
              <div
                className={`text-lg sm:text-2xl font-black mt-1 font-mono ${
                  dimmerResult.isOverMax ? "text-red-400" : "text-emerald-400"
                }`}
              >
                {dimmerResult.valid
                  ? `${dimmerResult.linearPercent.toFixed(1)}%`
                  : "--"}
              </div>
              <div className="text-[10px] font-mono text-zinc-500 mt-0.5">
                {dimmerResult.valid
                  ? `${dimmerResult.targetLux.toFixed(0)} lx`
                  : "--"}
              </div>
            </div>

            <div className="p-3 rounded-2xl bg-zinc-950 border border-zinc-800 text-center">
              <span className="text-[10px] font-mono text-zinc-500 uppercase block">
                Square-Law %
              </span>
              <div className="text-lg sm:text-2xl font-black text-amber-400 mt-1 font-mono">
                {dimmerResult.valid
                  ? `${dimmerResult.squareLawPercent.toFixed(1)}%`
                  : "--"}
              </div>
              <div className="text-[10px] font-mono text-zinc-500 mt-0.5">
                บอร์ดไฟ / สายตา
              </div>
            </div>

            <div className="p-3 rounded-2xl bg-zinc-950 border border-zinc-800 text-center">
              <span className="text-[10px] font-mono text-zinc-500 uppercase block">
                Stops / Ratio
              </span>
              <div className="text-lg sm:text-2xl font-black text-teal-300 mt-1 font-mono">
                {dimmerResult.valid
                  ? `${dimmerResult.stopsDelta >= 0 ? "+" : ""}${dimmerResult.stopsDelta.toFixed(2)}`
                  : "--"}
              </div>
              <div className="text-[10px] font-mono text-zinc-500 mt-0.5">
                Ratio {dimmerResult.ratioLabel}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Row 2: Lux to Fixture Watts */}
      <div className="p-5 sm:p-7 rounded-3xl bg-zinc-900/60 border border-zinc-800/80 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-zinc-800">
          <div className="flex items-center gap-2">
            <Zap className="w-4 h-4 text-amber-400" />
            <h2 className="text-sm font-mono uppercase font-bold text-zinc-200 tracking-wider">
              Lux เป็นวัตต์ (Lux → Fixture Watts)
            </h2>
          </div>
          {hasSyncedExposure && (
            <button
              type="button"
              onClick={() => setFcIlluminance(syncedLux.toFixed(1))}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-mono font-bold bg-amber-400/15 text-amber-300 border border-amber-500/30 hover:bg-amber-400/25 transition-colors"
            >
              <ArrowDownToLine className="w-3 h-3" />
              <span>ดึงค่าจาก Exposure</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Inputs */}
          <div className="lg:col-span-7 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[10px] font-mono text-amber-400 font-bold uppercase mb-1">
                  แสงเป้าหมาย (LUX)
                </label>
                <input
                  type="number"
                  value={fcIlluminance}
                  step="10"
                  onChange={(e) => setFcIlluminance(e.target.value)}
                  className="w-full bg-zinc-950 border border-zinc-700/80 focus:border-amber-400 rounded-xl px-3.5 py-2.5 text-sm font-bold text-white outline-none font-mono"
                />
              </div>

              <div>
                <label className="block text-[10px] font-mono text-zinc-400 font-bold uppercase mb-1">
                  ระยะโคม (m)
                </label>
                <input
                  type="number"
                  value={fcDistance}
                  step="0.5"
                  onChange={(e) => setFcDistance(e.target.value)}
                  className="w-full bg-zinc-950 border border-zinc-700/80 focus:border-amber-400 rounded-xl px-3.5 py-2.5 text-sm font-bold text-white outline-none font-mono"
                />
              </div>

              <div>
                <label className="block text-[10px] font-mono text-zinc-400 font-bold uppercase mb-1">
                  มุมลำแสง Beam Angle (°)
                </label>
                <input
                  type="number"
                  value={fcBeamAngle}
                  min="5"
                  max="170"
                  step="5"
                  onChange={(e) => setFcBeamAngle(e.target.value)}
                  className="w-full bg-zinc-950 border border-zinc-700/80 focus:border-amber-400 rounded-xl px-3.5 py-2.5 text-sm font-bold text-white outline-none font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[10px] font-mono text-zinc-400 font-bold uppercase mb-1">
                  ประเภทโคมไฟ
                </label>
                <select
                  value={lampType}
                  onChange={(e) =>
                    handleLampTypeChange(e.target.value as LampTypeId)
                  }
                  className="w-full bg-zinc-950 border border-zinc-700/80 focus:border-amber-400 rounded-xl px-3 py-2.5 text-xs font-bold text-white outline-none font-mono"
                >
                  {LAMP_TYPE_SPECS.map((spec) => (
                    <option key={spec.id} value={spec.id}>
                      {spec.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-mono text-zinc-400 font-bold uppercase mb-1">
                  ประสิทธิภาพหลอด (lm/W)
                </label>
                <input
                  type="number"
                  value={efficacyInput}
                  step="5"
                  onChange={(e) => {
                    setLampType("custom");
                    setEfficacyInput(e.target.value);
                  }}
                  className="w-full bg-zinc-950 border border-zinc-700/80 focus:border-amber-400 rounded-xl px-3.5 py-2.5 text-sm font-bold text-white outline-none font-mono"
                />
              </div>

              <div>
                <label className="block text-[10px] font-mono text-zinc-400 font-bold uppercase mb-1">
                  Optical Efficiency (%)
                </label>
                <input
                  type="number"
                  value={opticalEffPercent}
                  min="5"
                  max="100"
                  step="5"
                  onChange={(e) => {
                    setLampType("custom");
                    setOpticalEffPercent(e.target.value);
                  }}
                  className="w-full bg-zinc-950 border border-zinc-700/80 focus:border-amber-400 rounded-xl px-3.5 py-2.5 text-sm font-bold text-white outline-none font-mono"
                />
              </div>
            </div>

            <p className="text-[11px] font-mono text-zinc-500">
              สูตร Solid Angle: I = E·d², Ω = 2π(1 − cos(θ/2)), Φ = I·Ω, Watts =
              Φ / (lm/W × Optical Eff.)
            </p>
          </div>

          {/* Right Outputs */}
          <div className="lg:col-span-5 grid grid-cols-2 gap-3">
            <div className="col-span-2 p-4 rounded-2xl bg-zinc-950 border border-amber-500/30 text-center">
              <span className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest block">
                กำลังไฟที่ต้องใช้โดยประมาณ (Estimated Watts)
              </span>
              <div className="text-3xl font-black text-amber-400 mt-1 font-mono">
                {fcWattsResult.valid
                  ? `${Math.ceil(fcWattsResult.wattsRequired).toLocaleString()} W`
                  : "--"}
              </div>
              <div className="text-xs font-mono text-emerald-400 mt-1">
                ขนาดโคมมาตรฐานแนะนำ: {fcWattsResult.recommendedTierLabel}
              </div>
            </div>

            <div className="p-3 rounded-2xl bg-zinc-950 border border-zinc-800 text-center">
              <span className="text-[10px] font-mono text-zinc-500 uppercase block">
                ฟลักซ์แสง (Lumens)
              </span>
              <div className="text-base sm:text-lg font-bold text-white mt-1 font-mono">
                {fcWattsResult.valid
                  ? `${Math.round(fcWattsResult.lumensRequired).toLocaleString()} lm`
                  : "--"}
              </div>
              <div className="text-[10px] font-mono text-zinc-500">
                {fcWattsResult.valid
                  ? `${Math.round(fcWattsResult.candelaRequired).toLocaleString()} cd`
                  : "--"}
              </div>
            </div>

            <div className="p-3 rounded-2xl bg-zinc-950 border border-zinc-800 text-center">
              <span className="text-[10px] font-mono text-zinc-500 uppercase block">
                ความกว้างวงแสง (Beam Ø)
              </span>
              <div className="text-base sm:text-lg font-bold text-teal-300 mt-1 font-mono">
                {fcWattsResult.valid
                  ? `${fcWattsResult.beamDiameterMeters.toFixed(2)} m`
                  : "--"}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
