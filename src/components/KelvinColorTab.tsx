"use client";

import React, { useState, useMemo } from "react";
import { Flame, Palette, ArrowRight, ArrowDownToLine } from "lucide-react";
import { MetricTile } from "@/components/ui/MetricTile";
import { NumericField } from "@/components/ui/NumericField";
import { SectionCard } from "@/components/ui/SectionCard";
import {
  computeKelvinGel,
  computeBiColorMix,
  solveBiColorRatio,
  kelvinToHex,
  GELS_BY_BRAND,
  type GelBrand,
} from "@/lib/color";

export interface KelvinTabSyncProps {
  syncedCct: string;
}

export default function KelvinColorTab({ syncedCct }: KelvinTabSyncProps) {
  // --- 1. Mired Shift & CTO/CTB Gel ---
  const [gelBrand, setGelBrand] = useState<GelBrand>("lee");
  const [sourceKelvin, setSourceKelvin] = useState<string>("5600");
  const [targetKelvin, setTargetKelvin] = useState<string>("3200");

  const brandLabel = gelBrand === "lee" ? "LEE Filters" : "Rosco Cinegel";
  const activeGels = GELS_BY_BRAND[gelBrand];

  const gelResult = useMemo(
    () =>
      computeKelvinGel(
        parseFloat(sourceKelvin),
        parseFloat(targetKelvin),
        gelBrand,
      ),
    [sourceKelvin, targetKelvin, gelBrand],
  );

  // --- 2. Bi-Color LED Mixing ---
  const [biColorMode, setBiColorMode] = useState<"find-kelvin" | "find-ratio">(
    "find-kelvin",
  );
  const [warmK, setWarmK] = useState<string>("3200");
  const [daylightK, setDaylightK] = useState<string>("5600");
  const [warmLevel, setWarmLevel] = useState<string>("50");
  const [daylightLevel, setDaylightLevel] = useState<string>("50");
  const [biTargetK, setBiTargetK] = useState<string>("4300");

  const biColorResult = useMemo(() => {
    if (biColorMode === "find-kelvin") {
      return computeBiColorMix(
        parseFloat(warmK),
        parseFloat(daylightK),
        parseFloat(warmLevel),
        parseFloat(daylightLevel),
      );
    }
    return solveBiColorRatio(
      parseFloat(warmK),
      parseFloat(daylightK),
      parseFloat(biTargetK),
    );
  }, [biColorMode, warmK, daylightK, warmLevel, daylightLevel, biTargetK]);

  const sourceHex = kelvinToHex(parseFloat(sourceKelvin));
  const targetHex = kelvinToHex(parseFloat(targetKelvin));
  const mixedHex = biColorResult.valid
    ? kelvinToHex(biColorResult.mixedKelvin)
    : "#ffffff";

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Card 1: Mired Shift & CTO / CTB Gel */}
        <SectionCard className="lg:col-span-6 space-y-5 flex flex-col justify-between">
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-white/[0.08]">
              <div className="flex items-center gap-2">
                <Flame className="w-4 h-4 text-amber-400" aria-hidden="true" />
                <h2 className="text-sm font-semibold text-zinc-100">
                  สูตร Kelvin — Mired Shift &amp; เจล CTO / CTB
                </h2>
              </div>
              {syncedCct && (
                <button
                  type="button"
                  onClick={() => setTargetKelvin(syncedCct)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-mono tabular-nums font-semibold bg-amber-400/15 text-amber-300 border border-amber-500/30 hover:bg-amber-400/25 transition-colors"
                >
                  <ArrowDownToLine className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>ดึง CCT ({syncedCct}K)</span>
                </button>
              )}
            </div>

            {/* Gel Brand Toggle */}
            <div
              role="group"
              aria-label="เลือกยี่ห้อเจล"
              className="p-1 rounded-xl bg-zinc-950 border border-white/[0.08] grid grid-cols-2 gap-1"
            >
              <button
                type="button"
                aria-pressed={gelBrand === "lee"}
                onClick={() => setGelBrand("lee")}
                className={`py-2 rounded-lg text-xs font-semibold transition-colors ${
                  gelBrand === "lee"
                    ? "bg-amber-400 text-zinc-950 shadow-sm"
                    : "text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.04]"
                }`}
              >
                LEE Filters
              </button>
              <button
                type="button"
                aria-pressed={gelBrand === "rosco"}
                onClick={() => setGelBrand("rosco")}
                className={`py-2 rounded-lg text-xs font-semibold transition-colors ${
                  gelBrand === "rosco"
                    ? "bg-amber-400 text-zinc-950 shadow-sm"
                    : "text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.04]"
                }`}
              >
                Rosco Cinegel
              </button>
            </div>

            {/* Source & Target Kelvin Inputs */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <NumericField
                  label="อุณหภูมิสีไฟต้นทาง (Source)"
                  unit="K"
                  type="number"
                  value={sourceKelvin}
                  step="100"
                  onChange={(e) => setSourceKelvin(e.target.value)}
                  leading={
                    <span
                      aria-hidden="true"
                      className="w-9 h-10 rounded-lg border border-white/15 shrink-0"
                      style={{ backgroundColor: sourceHex }}
                    />
                  }
                />
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { label: "3200K Tungsten", val: "3200" },
                    { label: "5600K HMI", val: "5600" },
                    { label: "6500K Day", val: "6500" },
                  ].map((preset) => (
                    <button
                      key={preset.val}
                      type="button"
                      onClick={() => setSourceKelvin(preset.val)}
                      className="text-xs font-mono tabular-nums px-2.5 py-1 rounded-md bg-zinc-950 border border-white/[0.08] text-zinc-300 hover:text-white hover:border-white/[0.2] transition-colors"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              <NumericField
                label="อุณหภูมิสีเป้าหมาย (Target)"
                accent="amber"
                unit="K"
                type="number"
                value={targetKelvin}
                step="100"
                onChange={(e) => setTargetKelvin(e.target.value)}
                leading={
                  <span
                    aria-hidden="true"
                    className="w-9 h-10 rounded-lg border border-white/15 shrink-0"
                    style={{ backgroundColor: targetHex }}
                  />
                }
              />
            </div>

            {/* Color Transition Strip */}
            <div
              aria-hidden="true"
              className="h-3 rounded-full border border-white/10"
              style={{
                background: `linear-gradient(to right, ${sourceHex}, ${targetHex})`,
              }}
            />

            <p className="text-xs text-zinc-400 leading-relaxed">
              <span className="font-mono text-zinc-300">
                ΔMired = (10⁶ / K_target) − (10⁶ / K_source)
              </span>{" "}
              · ค่า + ใช้ CTO (อุ่นขึ้น), ค่า − ใช้ CTB (เย็นลง)
            </p>
          </div>

          {/* Mired & Gel Outputs */}
          <div className="space-y-3 pt-2">
            <div className="grid grid-cols-3 gap-2.5">
              <MetricTile
                align="center"
                label="Δ Mired"
                value={
                  gelResult.valid
                    ? `${gelResult.miredShift >= 0 ? "+" : ""}${gelResult.miredShift.toFixed(0)}`
                    : "--"
                }
                valueClassName={
                  !gelResult.valid
                    ? "text-zinc-400"
                    : gelResult.direction === "warm"
                      ? "text-amber-300"
                      : gelResult.direction === "cool"
                        ? "text-sky-300"
                        : "text-emerald-300"
                }
                subtext={
                  gelResult.valid
                    ? `${gelResult.sourceMired.toFixed(0)} → ${gelResult.targetMired.toFixed(0)}`
                    : "--"
                }
              />

              <MetricTile
                align="center"
                label="สีหลังใส่เจล"
                value={
                  gelResult.valid && Number.isFinite(gelResult.resultingKelvin)
                    ? `${Math.round(gelResult.resultingKelvin)}K`
                    : "--"
                }
                subtext={
                  gelResult.valid
                    ? `Mired ${gelResult.appliedMiredShift >= 0 ? "+" : ""}${gelResult.appliedMiredShift}`
                    : "--"
                }
              />

              <MetricTile
                align="center"
                label="แสงลดลง"
                value={
                  gelResult.valid
                    ? `-${gelResult.estimatedStopLoss.toFixed(1)}`
                    : "--"
                }
                valueClassName="text-rose-300"
                subtext="Stops"
              />
            </div>

            <div className="p-3.5 rounded-xl bg-zinc-950/90 border border-white/[0.08] flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs text-zinc-400 font-medium">
                เจลที่แนะนำ ({brandLabel}):
              </span>
              {!gelResult.valid ? (
                <span className="text-xs font-mono text-zinc-400">--</span>
              ) : gelResult.recommendedGels.length === 0 ? (
                <span className="text-xs font-semibold text-emerald-300">
                  ไม่ต้องใส่เจล (อุณหภูมิสีใกล้เคียงกันแล้ว)
                </span>
              ) : (
                <div className="flex flex-wrap items-center gap-1.5">
                  {gelResult.recommendedGels.map((g, idx) => (
                    <span
                      key={`${g.code}-${idx}`}
                      className={`px-2.5 py-1 rounded-lg text-xs font-mono font-semibold border ${
                        g.type === "CTO"
                          ? "bg-amber-500/15 text-amber-300 border-amber-500/40"
                          : "bg-sky-500/15 text-sky-300 border-sky-500/40"
                      }`}
                    >
                      {g.name} ({g.code})
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        </SectionCard>

        {/* Card 2: Bi-Color LED Kelvin Mixing */}
        <SectionCard className="lg:col-span-6 space-y-5 flex flex-col justify-between">
          <div className="space-y-5">
            <div className="flex items-center gap-2 pb-2.5 border-b border-white/[0.08]">
              <Palette className="w-4 h-4 text-emerald-400" aria-hidden="true" />
              <h2 className="text-sm font-semibold text-zinc-100">
                ผสมสี Bi-Color LED (Mired-Weighted Mixing)
              </h2>
            </div>

            <div
              role="group"
              aria-label="โหมดผสมสี Bi-Color"
              className="p-1 rounded-xl bg-zinc-950 border border-white/[0.08] grid grid-cols-2 gap-1"
            >
              <button
                type="button"
                aria-pressed={biColorMode === "find-kelvin"}
                onClick={() => setBiColorMode("find-kelvin")}
                className={`py-2 rounded-lg text-xs font-semibold transition-colors ${
                  biColorMode === "find-kelvin"
                    ? "bg-emerald-400 text-zinc-950 shadow-sm"
                    : "text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.04]"
                }`}
              >
                % ไฟ 2 ช่อง → ได้สี Kelvin
              </button>
              <button
                type="button"
                aria-pressed={biColorMode === "find-ratio"}
                onClick={() => setBiColorMode("find-ratio")}
                className={`py-2 rounded-lg text-xs font-semibold transition-colors ${
                  biColorMode === "find-ratio"
                    ? "bg-amber-400 text-zinc-950 shadow-sm"
                    : "text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.04]"
                }`}
              >
                Target Kelvin → สัดส่วน %
              </button>
            </div>

            {/* Channel Kelvin Specs */}
            <div className="grid grid-cols-2 gap-3">
              <NumericField
                label="ช่องไฟอุ่น Warm"
                accent="amber"
                unit="K"
                type="number"
                value={warmK}
                step="100"
                onChange={(e) => setWarmK(e.target.value)}
              />
              <NumericField
                label="ช่องไฟขาว Daylight"
                accent="sky"
                unit="K"
                type="number"
                value={daylightK}
                step="100"
                onChange={(e) => setDaylightK(e.target.value)}
              />
            </div>

            {biColorMode === "find-kelvin" ? (
              <div className="grid grid-cols-2 gap-3">
                <NumericField
                  label="ความแรงช่อง Warm"
                  accent="emerald"
                  unit="%"
                  type="number"
                  value={warmLevel}
                  min="0"
                  max="100"
                  step="5"
                  onChange={(e) => setWarmLevel(e.target.value)}
                />
                <NumericField
                  label="ความแรงช่อง Daylight"
                  accent="emerald"
                  unit="%"
                  type="number"
                  value={daylightLevel}
                  min="0"
                  max="100"
                  step="5"
                  onChange={(e) => setDaylightLevel(e.target.value)}
                />
              </div>
            ) : (
              <NumericField
                label="อุณหภูมิสีที่ต้องการ (Target Kelvin)"
                accent="amber"
                unit="K"
                type="number"
                value={biTargetK}
                step="100"
                onChange={(e) => setBiTargetK(e.target.value)}
              />
            )}

            <p className="text-xs text-zinc-400 leading-relaxed">
              <span className="font-mono text-zinc-300">
                1/K_mix = (w_W / K_W) + (w_D / K_D)
              </span>{" "}
              — แม่นยำกว่าการเฉลี่ย Kelvin ตรงๆ
            </p>
          </div>

          {/* Bi-Color Result */}
          <div className="p-4 rounded-xl bg-zinc-950/90 border border-white/[0.08] space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span
                  aria-hidden="true"
                  className="w-10 h-10 rounded-lg border border-white/20 shrink-0 shadow-inner"
                  style={{ backgroundColor: mixedHex }}
                />
                <div>
                  <span className="text-xs text-zinc-400 block">
                    อุณหภูมิสีผสมจริง (Mixed CCT)
                  </span>
                  <div className="text-2xl font-semibold text-white font-mono tabular-nums">
                    {biColorResult.valid
                      ? `${Math.round(biColorResult.mixedKelvin)} K`
                      : "--"}
                  </div>
                </div>
              </div>
              <div className="text-right font-mono tabular-nums text-xs space-y-0.5">
                <div className="text-amber-300 font-semibold">
                  Warm:{" "}
                  {biColorResult.valid
                    ? `${biColorResult.warmPercent.toFixed(1)}%`
                    : "--"}
                </div>
                <div className="text-sky-300 font-semibold">
                  Day:{" "}
                  {biColorResult.valid
                    ? `${biColorResult.daylightPercent.toFixed(1)}%`
                    : "--"}
                </div>
              </div>
            </div>

            {biColorResult.valid && (
              <div
                aria-hidden="true"
                className="h-2.5 rounded-full overflow-hidden flex bg-zinc-800"
              >
                <div
                  className="bg-amber-400 transition-[width] duration-200"
                  style={{ width: `${biColorResult.warmPercent}%` }}
                />
                <div
                  className="bg-sky-400 transition-[width] duration-200"
                  style={{ width: `${biColorResult.daylightPercent}%` }}
                />
              </div>
            )}
          </div>
        </SectionCard>
      </div>

      {/* Reference Gel Table */}
      <SectionCard className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-zinc-100">
            ตารางอ้างอิงเจลมาตรฐาน ({brandLabel} CTO / CTB)
          </h3>
          <span className="text-xs text-zinc-400 inline-flex items-center gap-1.5">
            <span>CTO อุ่นขึ้น (+)</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            <span>CTB เย็นลง (−)</span>
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-white/[0.08] text-zinc-400 font-medium">
                <th className="pb-2.5 pr-3">เบอร์เจล</th>
                <th className="pb-2.5 pr-3">ชื่อ</th>
                <th className="pb-2.5 pr-3">ประเภท</th>
                <th className="pb-2.5 pr-3">Mired Shift</th>
                <th className="pb-2.5">แสงลดลง (Stop Loss)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06] font-mono tabular-nums">
              {activeGels.map((gel) => (
                <tr key={gel.code} className="hover:bg-white/[0.03] transition-colors">
                  <td className="py-2.5 pr-3 text-zinc-300">{gel.code}</td>
                  <td className="py-2.5 pr-3 font-sans font-semibold text-white">
                    {gel.name}
                  </td>
                  <td className="py-2.5 pr-3">
                    <span
                      className={`px-2 py-0.5 rounded text-xs font-semibold ${
                        gel.type === "CTO"
                          ? "bg-amber-500/15 text-amber-300"
                          : "bg-sky-500/15 text-sky-300"
                      }`}
                    >
                      {gel.type}
                    </span>
                  </td>
                  <td
                    className={`py-2.5 pr-3 font-semibold ${
                      gel.miredShift > 0 ? "text-amber-300" : "text-sky-300"
                    }`}
                  >
                    {gel.miredShift > 0 ? `+${gel.miredShift}` : gel.miredShift}
                  </td>
                  <td className="py-2.5 text-rose-300">-{gel.stopLoss} stops</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </SectionCard>
    </div>
  );
}
