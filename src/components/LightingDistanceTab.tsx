"use client";

import { MetricTile } from "@/components/ui/MetricTile";
import { NumericField } from "@/components/ui/NumericField";
import { SectionCard } from "@/components/ui/SectionCard";
import { SelectField } from "@/components/ui/SelectField";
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
    <div className="space-y-6">
      {/* Row 1: Light Distance (Inverse Square Law) & Dimmer % */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Card 1: Inverse Square Law */}
        <SectionCard className="lg:col-span-6 space-y-5 flex flex-col justify-between">
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-white/[0.08]">
              <div className="flex items-center gap-2">
                <Ruler className="w-4 h-4 text-amber-400" aria-hidden="true" />
                <h2 className="text-sm font-semibold text-zinc-100">
                  Inverse Square Law (ระยะไฟ)
                </h2>
              </div>
              <span className="px-2.5 py-1 rounded-lg bg-zinc-950 border border-white/[0.08] text-xs font-mono text-zinc-300">
                E = (I × d) / T³
              </span>
            </div>

            {/* Measure Mode Toggle */}
            <div
              role="group"
              aria-label="วิธีวัดระยะไฟ"
              className="p-1 rounded-xl bg-zinc-950 border border-white/[0.08] grid grid-cols-2 gap-1"
            >
              <button
                type="button"
                aria-pressed={distMode === "height"}
                onClick={() => setDistMode("height")}
                className={`py-2 rounded-lg text-xs font-semibold transition-colors ${
                  distMode === "height"
                    ? "bg-amber-400 text-zinc-950 shadow-sm"
                    : "text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.04]"
                }`}
              >
                วัดความสูง (H, Y, d)
              </button>
              <button
                type="button"
                aria-pressed={distMode === "angle"}
                onClick={() => setDistMode("angle")}
                className={`py-2 rounded-lg text-xs font-semibold transition-colors ${
                  distMode === "angle"
                    ? "bg-emerald-400 text-zinc-950 shadow-sm"
                    : "text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.04]"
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
              <NumericField
                label="ความแรงโคม I"
                accent="amber"
                unit="cd"
                type="number"
                value={distIntensity}
                step="100"
                onChange={(e) => setDistIntensity(e.target.value)}
              />

              {distMode === "height" ? (
                <>
                  <NumericField
                    label="ความสูงโคมจากพื้น H"
                    unit="m"
                    type="number"
                    value={distLampHeight}
                    min="0"
                    step="0.1"
                    onChange={(e) => setDistLampHeight(e.target.value)}
                  />
                  <NumericField
                    label="ความสูงตัวแบบ Y"
                    unit="m"
                    type="number"
                    value={distTargetHeight}
                    min="0"
                    step="0.1"
                    onChange={(e) => setDistTargetHeight(e.target.value)}
                  />
                </>
              ) : (
                <NumericField
                  label="มุมก้มหัวโคม θ"
                  accent="emerald"
                  unit="°"
                  type="number"
                  value={distAngle}
                  min="0"
                  max="89"
                  step="0.5"
                  onChange={(e) => setDistAngle(e.target.value)}
                />
              )}

              <NumericField
                label="ระยะห่างบนพื้น d"
                unit="m"
                type="number"
                value={distHorizontal}
                min="0.1"
                step="0.5"
                onChange={(e) => setDistHorizontal(e.target.value)}
              />
            </div>

            <p className="text-xs font-mono text-zinc-400 leading-relaxed">
              {distMode === "height"
                ? "Z = H − Y, T = √(d² + Z²), E = (I × d) / T³"
                : "T = d / cos θ, Z = d × tan θ, E = (I × d) / T³"}
            </p>
          </div>

          {/* Outputs */}
          <div className="grid grid-cols-3 gap-2.5 pt-2">
            <MetricTile
              align="center"
              label="Illuminance (E)"
              value={
                distanceResult.valid
                  ? Math.round(distanceResult.illuminanceLux).toLocaleString()
                  : "--"
              }
              valueClassName="text-amber-300"
              subtext="Lux"
              className="border-amber-500/30"
            />

            <MetricTile
              align="center"
              label="Throw (T)"
              value={
                distanceResult.valid
                  ? `${distanceResult.throwMeters.toFixed(2)} m`
                  : "--"
              }
              subtext={
                distanceResult.valid
                  ? `Z = ${distanceResult.heightDiffZ.toFixed(2)} m`
                  : "--"
              }
            />

            <MetricTile
              align="center"
              label="Angle / cos θ"
              value={
                distanceResult.valid
                  ? `${distanceResult.angleDegrees.toFixed(1)}°`
                  : "--"
              }
              valueClassName="text-teal-300"
              subtext={
                distanceResult.valid
                  ? `cos = ${distanceResult.cosAngle.toFixed(3)}`
                  : "--"
              }
            />
          </div>
        </SectionCard>

        {/* Card 2: Lux to Dimmer % */}
        <SectionCard className="lg:col-span-6 space-y-5 flex flex-col justify-between">
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-white/[0.08]">
              <div className="flex items-center gap-2">
                <Percent className="w-4 h-4 text-emerald-400" aria-hidden="true" />
                <h2 className="text-sm font-semibold text-zinc-100">
                  Lux แปลงเป็น % (Dimmer &amp; Ratio)
                </h2>
              </div>
              {hasSyncedExposure && dimmerMode === "find-percent" && (
                <button
                  type="button"
                  onClick={() => setDimmerInput(syncedLux.toFixed(1))}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-mono font-semibold bg-emerald-400/15 text-emerald-300 border border-emerald-500/30 hover:bg-emerald-400/25 transition-colors"
                >
                  <ArrowDownToLine className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>ดึงค่าจาก Exposure</span>
                </button>
              )}
            </div>

            {/* Mode Toggle */}
            <div
              role="group"
              aria-label="โหมดคำนวณ Dimmer"
              className="p-1 rounded-xl bg-zinc-950 border border-white/[0.08] grid grid-cols-2 gap-1"
            >
              <button
                type="button"
                aria-pressed={dimmerMode === "find-percent"}
                onClick={() => {
                  setDimmerMode("find-percent");
                  setDimmerInput("640");
                }}
                className={`py-2 rounded-lg text-xs font-semibold transition-colors ${
                  dimmerMode === "find-percent"
                    ? "bg-emerald-400 text-zinc-950 shadow-sm"
                    : "text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.04]"
                }`}
              >
                Lux → % Dimmer
              </button>
              <button
                type="button"
                aria-pressed={dimmerMode === "find-illuminance"}
                onClick={() => {
                  setDimmerMode("find-illuminance");
                  setDimmerInput("50");
                }}
                className={`py-2 rounded-lg text-xs font-semibold transition-colors ${
                  dimmerMode === "find-illuminance"
                    ? "bg-amber-400 text-zinc-950 shadow-sm"
                    : "text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.04]"
                }`}
              >
                % Dimmer → Lux
              </button>
            </div>

            {/* Inputs */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <NumericField
                label="แสงสูงสุดของโคมที่ 100%"
                unit="lx"
                type="number"
                value={dimmerMax}
                step="10"
                onChange={(e) => setDimmerMax(e.target.value)}
              />
              <NumericField
                label={
                  dimmerMode === "find-percent"
                    ? "แสงเป้าหมาย"
                    : "ระดับ Dimmer (Linear)"
                }
                accent="emerald"
                unit={dimmerMode === "find-percent" ? "lx" : "%"}
                type="number"
                value={dimmerInput}
                step={dimmerMode === "find-percent" ? "10" : "5"}
                onChange={(e) => setDimmerInput(e.target.value)}
              />
            </div>

            {dimmerResult.valid && dimmerResult.isOverMax && (
              <div
                role="alert"
                className="flex items-center gap-2 p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-200"
              >
                <AlertTriangle className="w-4 h-4 shrink-0 text-red-400" aria-hidden="true" />
                <span>
                  แสงเป้าหมายสูงกว่ากำลังสูงสุด 100% ของโคม —
                  ต้องขยับไฟเข้าใกล้ขึ้นหรือเพิ่มขนาดวัตต์
                </span>
              </div>
            )}
          </div>

          {/* Outputs */}
          <div className="grid grid-cols-3 gap-2.5 pt-2">
            <MetricTile
              align="center"
              label="Linear %"
              value={
                dimmerResult.valid
                  ? `${dimmerResult.linearPercent.toFixed(1)}%`
                  : "--"
              }
              valueClassName={
                dimmerResult.isOverMax ? "text-red-300" : "text-emerald-300"
              }
              subtext={
                dimmerResult.valid
                  ? `${dimmerResult.targetLux.toFixed(0)} lx`
                  : "--"
              }
            />

            <MetricTile
              align="center"
              label="Square-Law %"
              value={
                dimmerResult.valid
                  ? `${dimmerResult.squareLawPercent.toFixed(1)}%`
                  : "--"
              }
              valueClassName="text-amber-300"
              subtext="บอร์ดไฟ / สายตา"
            />

            <MetricTile
              align="center"
              label="Stops / Ratio"
              value={
                dimmerResult.valid
                  ? `${dimmerResult.stopsDelta >= 0 ? "+" : ""}${dimmerResult.stopsDelta.toFixed(2)}`
                  : "--"
              }
              valueClassName="text-teal-300"
              subtext={`Ratio ${dimmerResult.ratioLabel}`}
            />
          </div>
        </SectionCard>
      </div>

      {/* Row 2: Lux to Fixture Watts */}
      <SectionCard className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-white/[0.08]">
          <div className="flex items-center gap-2">
            <Zap className="w-4 h-4 text-amber-400" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-zinc-100">
              Lux เป็นวัตต์ (Lux → Fixture Watts)
            </h2>
          </div>
          {hasSyncedExposure && (
            <button
              type="button"
              onClick={() => setFcIlluminance(syncedLux.toFixed(1))}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-mono font-semibold bg-amber-400/15 text-amber-300 border border-amber-500/30 hover:bg-amber-400/25 transition-colors"
            >
              <ArrowDownToLine className="w-3.5 h-3.5" aria-hidden="true" />
              <span>ดึงค่าจาก Exposure</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Inputs */}
          <div className="lg:col-span-7 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <NumericField
                label="แสงเป้าหมาย"
                accent="amber"
                unit="lx"
                type="number"
                value={fcIlluminance}
                step="10"
                onChange={(e) => setFcIlluminance(e.target.value)}
              />
              <NumericField
                label="ระยะโคม"
                unit="m"
                type="number"
                value={fcDistance}
                step="0.5"
                onChange={(e) => setFcDistance(e.target.value)}
              />
              <NumericField
                label="มุมลำแสง Beam Angle"
                unit="°"
                type="number"
                value={fcBeamAngle}
                min="5"
                max="170"
                step="5"
                onChange={(e) => setFcBeamAngle(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <SelectField
                label="ประเภทโคมไฟ"
                value={lampType}
                onChange={(e) =>
                  handleLampTypeChange(e.target.value as LampTypeId)
                }
              >
                {LAMP_TYPE_SPECS.map((spec) => (
                  <option key={spec.id} value={spec.id}>
                    {spec.label}
                  </option>
                ))}
              </SelectField>

              <NumericField
                label="ประสิทธิภาพหลอด"
                unit="lm/W"
                type="number"
                value={efficacyInput}
                step="5"
                onChange={(e) => {
                  setLampType("custom");
                  setEfficacyInput(e.target.value);
                }}
              />

              <NumericField
                label="Optical Efficiency"
                unit="%"
                type="number"
                value={opticalEffPercent}
                min="5"
                max="100"
                step="5"
                onChange={(e) => {
                  setLampType("custom");
                  setOpticalEffPercent(e.target.value);
                }}
              />
            </div>

            <p className="text-xs font-mono text-zinc-400 leading-relaxed">
              Solid Angle: I = E·d², Ω = 2π(1 − cos(θ/2)), Φ = I·Ω, Watts = Φ /
              (lm/W × Optical Eff.)
            </p>
          </div>

          {/* Right Outputs */}
          <div className="lg:col-span-5 grid grid-cols-2 gap-3">
            <MetricTile
              align="center"
              className="col-span-2 border-amber-500/30"
              label="กำลังไฟที่ต้องใช้โดยประมาณ (Estimated Watts)"
              value={
                fcWattsResult.valid
                  ? `${Math.ceil(fcWattsResult.wattsRequired).toLocaleString()} W`
                  : "--"
              }
              valueClassName="text-amber-300 text-2xl sm:text-3xl"
              subtext={
                <span className="text-emerald-300 font-sans">
                  ขนาดโคมมาตรฐานแนะนำ: {fcWattsResult.recommendedTierLabel}
                </span>
              }
            />

            <MetricTile
              align="center"
              label="ฟลักซ์แสง (Lumens)"
              value={
                fcWattsResult.valid
                  ? `${Math.round(fcWattsResult.lumensRequired).toLocaleString()} lm`
                  : "--"
              }
              valueClassName="text-white text-base sm:text-lg"
              subtext={
                fcWattsResult.valid
                  ? `${Math.round(fcWattsResult.candelaRequired).toLocaleString()} cd`
                  : "--"
              }
            />

            <MetricTile
              align="center"
              label="ความกว้างวงแสง (Beam Ø)"
              value={
                fcWattsResult.valid
                  ? `${fcWattsResult.beamDiameterMeters.toFixed(2)} m`
                  : "--"
              }
              valueClassName="text-teal-300 text-base sm:text-lg"
            />
          </div>
        </div>
      </SectionCard>

      {/* Row 3: Standalone Lux -> Foot-Candle Converter */}
      <SectionCard className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-white/[0.08]">
          <div className="flex items-center gap-2">
            <ArrowRightLeft className="w-4 h-4 text-emerald-400" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-zinc-100">
              แปลงค่า Lux → Foot-Candle (FC)
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {hasSyncedExposure && (
              <button
                type="button"
                onClick={() => setConvertLuxInput(syncedLux.toFixed(1))}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-mono font-semibold bg-emerald-400/15 text-emerald-300 border border-emerald-500/30 hover:bg-emerald-400/25 transition-colors"
              >
                <ArrowDownToLine className="w-3.5 h-3.5" aria-hidden="true" />
                <span>ดึงค่าจาก Exposure</span>
              </button>
            )}
            <span className="px-2.5 py-1 rounded-lg bg-zinc-950 border border-white/[0.08] text-xs font-mono text-zinc-300">
              FC = Lux × 0.0929
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
          <NumericField
            wrapperClassName="sm:col-span-6"
            label="ค่าความสว่าง (Lux)"
            accent="emerald"
            unit="lx"
            type="number"
            value={convertLuxInput}
            min="0"
            step="10"
            onChange={(e) => setConvertLuxInput(e.target.value)}
          />

          <MetricTile
            align="center"
            className="sm:col-span-6 border-emerald-500/30"
            label="Foot-Candle (FC)"
            value={
              Number.isFinite(convertedFc) ? `${convertedFc.toFixed(2)} fc` : "--"
            }
            valueClassName="text-emerald-300 text-2xl sm:text-3xl"
          />
        </div>
      </SectionCard>
    </div>
  );
}
