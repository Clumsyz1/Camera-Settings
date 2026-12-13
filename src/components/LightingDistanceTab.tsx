"use client";

import {
  computeDimmerPercent,
  computeFcToWatts,
  computeLightDistance,
  LAMP_TYPE_SPECS,
  type DimmerCalcMode,
  type DistanceMeasureMode,
  type LampTypeId,
} from "@/lib/photometry";
import {
  AlertTriangle,
  ArrowDownToLine,
  ArrowRightLeft,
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
  // --- 1. Inverse Square Law (H, Y, d or Angle, d -> Throw T, E = I*d/T^3) ---
  const [distMode, setDistMode] = useState<DistanceMeasureMode>("height");
  const [distIntensity, setDistIntensity] = useState<string>("10800");
  const [distLampHeight, setDistLampHeight] = useState<string>("3.2");
  const [distTargetHeight, setDistTargetHeight] = useState<string>("1.7");
  const [distAngle, setDistAngle] = useState<string>("36.9");
  const [distHorizontal, setDistHorizontal] = useState<string>("2");

  const distanceResult = useMemo(
    () =>
      computeLightDistance(
        distMode,
        parseFloat(distIntensity),
        parseFloat(distHorizontal),
        distMode === "height"
          ? parseFloat(distLampHeight)
          : parseFloat(distAngle),
        parseFloat(distTargetHeight),
      ),
    [
      distMode,
      distIntensity,
      distHorizontal,
      distLampHeight,
      distTargetHeight,
      distAngle,
    ],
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
    [fcIlluminance, fcDistance, fcBeamAngle, efficacyInput, opticalEffPercent],
  );

  const hasSyncedExposure =
    Number.isFinite(syncedLux) &&
    syncedLux > 0 &&
    Number.isFinite(syncedFC) &&
    syncedFC > 0;

  // --- 4. Standalone Lux -> FC Converter (Lux * 0.0929) ---
  const [convertLuxInput, setConvertLuxInput] = useState<string>("1000");
  const convertedFc = useMemo(() => {
    const val = parseFloat(convertLuxInput);
    if (!Number.isFinite(val) || val < 0) return NaN;
    return val * 0.0929;
  }, [convertLuxInput]);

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
                  Inverse Square Law (ระยะไฟ)
                </h2>
              </div>
              <span className="px-2.5 py-1 rounded-lg bg-zinc-950 border border-zinc-800 text-[10px] font-mono text-zinc-400">
                E = (I × d) / T³
              </span>
            </div>

            {/* Measure Mode Toggle */}
            <div className="p-1 rounded-xl bg-zinc-950 border border-zinc-800 grid grid-cols-2 gap-1">
              <button
                type="button"
                onClick={() => setDistMode("height")}
                className={`py-2 rounded-lg text-xs font-bold transition-all ${
                  distMode === "height"
                    ? "bg-amber-400 text-black"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                วัดความสูง (H, Y, d)
              </button>
              <button
                type="button"
                onClick={() => setDistMode("angle")}
                className={`py-2 rounded-lg text-xs font-bold transition-all ${
                  distMode === "angle"
                    ? "bg-emerald-400 text-black"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                วัดมุมก้ม (θ, d)
              </button>
            </div>

            {/* Inputs */}
            <div
              className={`grid grid-cols-1 gap-3 ${
                distMode === "height" ? "sm:grid-cols-2" : "sm:grid-cols-3"
              }`}
            >
              <div>
                <label className="block text-[10px] font-mono text-amber-400 font-bold mb-1">
                  ความแรงโคม I (cd)
                </label>
                <input
                  type="number"
                  value={distIntensity}
                  step="100"
                  onChange={(e) => setDistIntensity(e.target.value)}
                  className="w-full bg-zinc-950 border border-zinc-700/80 focus:border-amber-400 rounded-xl px-3.5 py-2.5 text-sm font-bold text-white outline-none font-mono"
                />
              </div>

              {distMode === "height" ? (
                <>
                  <div>
                    <label className="block text-[10px] font-mono text-zinc-400 font-bold mb-1">
                      ความสูงโคมจากพื้น H (m)
                    </label>
                    <input
                      type="number"
                      value={distLampHeight}
                      min="0"
                      step="0.1"
                      onChange={(e) => setDistLampHeight(e.target.value)}
                      className="w-full bg-zinc-950 border border-zinc-700/80 focus:border-amber-400 rounded-xl px-3.5 py-2.5 text-sm font-bold text-white outline-none font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-mono text-zinc-400 font-bold mb-1">
                      ความสูงตัวแบบ Y (m)
                    </label>
                    <input
                      type="number"
                      value={distTargetHeight}
                      min="0"
                      step="0.1"
                      onChange={(e) => setDistTargetHeight(e.target.value)}
                      className="w-full bg-zinc-950 border border-zinc-700/80 focus:border-amber-400 rounded-xl px-3.5 py-2.5 text-sm font-bold text-white outline-none font-mono"
                    />
                  </div>
                </>
              ) : (
                <div>
                  <label className="block text-[10px] font-mono text-zinc-400 font-bold mb-1">
                    มุมก้มหัวโคม θ (°)
                  </label>
                  <input
                    type="number"
                    value={distAngle}
                    min="0"
                    max="89"
                    step="0.5"
                    onChange={(e) => setDistAngle(e.target.value)}
                    className="w-full bg-zinc-950 border border-zinc-700/80 focus:border-emerald-400 rounded-xl px-3.5 py-2.5 text-sm font-bold text-white outline-none font-mono"
                  />
                </div>
              )}

              <div>
                <label className="block text-[10px] font-mono text-zinc-400 font-bold mb-1">
                  ระยะห่างบนพื้น d (m)
                </label>
                <input
                  type="number"
                  value={distHorizontal}
                  min="0.1"
                  step="0.5"
                  onChange={(e) => setDistHorizontal(e.target.value)}
                  className="w-full bg-zinc-950 border border-zinc-700/80 focus:border-amber-400 rounded-xl px-3.5 py-2.5 text-sm font-bold text-white outline-none font-mono"
                />
              </div>
            </div>

            <p className="text-[11px] font-mono text-zinc-500">
              {distMode === "height"
                ? "สูตร: Z = H − Y, T = √(d² + Z²), E = (I × d) / T³"
                : "สูตร: T = d / cos θ, Z = d × tan θ, E = (I × d) / T³"}
            </p>
          </div>

          {/* Outputs */}
          <div className="grid grid-cols-3 gap-2.5 pt-2">
            <div className="p-3 rounded-2xl bg-zinc-950 border border-amber-500/30 text-center">
              <span className="text-[10px] font-mono text-zinc-500 uppercase block">
                Illuminance (E)
              </span>
              <div className="text-lg sm:text-2xl font-black text-amber-400 mt-1 font-mono">
                {distanceResult.valid
                  ? `${Math.round(distanceResult.illuminanceLux).toLocaleString()}`
                  : "--"}
              </div>
              <div className="text-[10px] font-mono text-zinc-500 mt-0.5">
                Lux
              </div>
            </div>

            <div className="p-3 rounded-2xl bg-zinc-950 border border-zinc-800 text-center">
              <span className="text-[10px] font-mono text-zinc-500 uppercase block">
                Throw (T)
              </span>
              <div className="text-lg sm:text-2xl font-black text-white mt-1 font-mono">
                {distanceResult.valid
                  ? `${distanceResult.throwMeters.toFixed(2)} m`
                  : "--"}
              </div>
              <div className="text-[10px] font-mono text-zinc-500 mt-0.5">
                {distanceResult.valid
                  ? `Z = ${distanceResult.heightDiffZ.toFixed(2)} m`
                  : "--"}
              </div>
            </div>

            <div className="p-3 rounded-2xl bg-zinc-950 border border-zinc-800 text-center">
              <span className="text-[10px] font-mono text-zinc-500 uppercase block">
                Angle / cos θ
              </span>
              <div className="text-lg sm:text-2xl font-black text-teal-300 mt-1 font-mono">
                {distanceResult.valid
                  ? `${distanceResult.angleDegrees.toFixed(1)}°`
                  : "--"}
              </div>
              <div className="text-[10px] font-mono text-zinc-500 mt-0.5">
                {distanceResult.valid
                  ? `cos = ${distanceResult.cosAngle.toFixed(3)}`
                  : "--"}
              </div>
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

      {/* Row 3: Standalone Lux -> Foot-Candle Converter */}
      <div className="p-5 sm:p-7 rounded-3xl bg-zinc-900/60 border border-zinc-800/80 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-zinc-800">
          <div className="flex items-center gap-2">
            <ArrowRightLeft className="w-4 h-4 text-emerald-400" />
            <h2 className="text-sm font-mono uppercase font-bold text-zinc-200 tracking-wider">
              แปลงค่า Lux → Foot-Candle (FC)
            </h2>
          </div>
          <div className="flex items-center gap-2">
            {hasSyncedExposure && (
              <button
                type="button"
                onClick={() => setConvertLuxInput(syncedLux.toFixed(1))}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-mono font-bold bg-emerald-400/15 text-emerald-300 border border-emerald-500/30 hover:bg-emerald-400/25 transition-colors"
              >
                <ArrowDownToLine className="w-3 h-3" />
                <span>ดึงค่าจาก Exposure</span>
              </button>
            )}
            <span className="px-2.5 py-1 rounded-lg bg-zinc-950 border border-zinc-800 text-[10px] font-mono text-zinc-400">
              FC = Lux × 0.0929
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
          <div className="sm:col-span-6">
            <label className="block text-[10px] font-mono text-emerald-400 font-bold uppercase mb-1">
              ค่าความสว่าง (Lux)
            </label>
            <input
              type="number"
              value={convertLuxInput}
              min="0"
              step="10"
              onChange={(e) => setConvertLuxInput(e.target.value)}
              className="w-full bg-zinc-950 border border-zinc-700/80 focus:border-emerald-400 rounded-xl px-4 py-3 text-base font-bold text-white outline-none font-mono"
            />
          </div>

          <div className="sm:col-span-6 p-4 rounded-2xl bg-zinc-950 border border-emerald-500/30 text-center">
            <span className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest block">
              Foot-Candle (FC)
            </span>
            <div className="text-2xl sm:text-3xl font-black text-emerald-400 mt-1 font-mono">
              {Number.isFinite(convertedFc)
                ? `${convertedFc.toFixed(2)} fc`
                : "--"}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
