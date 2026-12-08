"use client";

import React, { useState, useMemo } from "react";
import { Flame, Palette, ArrowRight, ArrowDownToLine } from "lucide-react";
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
    "find-kelvin"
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
        parseFloat(daylightLevel)
      );
    }
    return solveBiColorRatio(
      parseFloat(warmK),
      parseFloat(daylightK),
      parseFloat(biTargetK)
    );
  }, [biColorMode, warmK, daylightK, warmLevel, daylightLevel, biTargetK]);

  const sourceHex = kelvinToHex(parseFloat(sourceKelvin));
  const targetHex = kelvinToHex(parseFloat(targetKelvin));
  const mixedHex = biColorResult.valid
    ? kelvinToHex(biColorResult.mixedKelvin)
    : "#ffffff";

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Card 1: Mired Shift & CTO / CTB Gel */}
        <div className="lg:col-span-6 p-5 sm:p-7 rounded-3xl bg-zinc-900/60 border border-zinc-800/80 space-y-5 flex flex-col justify-between">
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-zinc-800">
              <div className="flex items-center gap-2">
                <Flame className="w-4 h-4 text-amber-400" />
                <h2 className="text-sm font-mono uppercase font-bold text-zinc-200 tracking-wider">
                  สูตร Kelvin — Mired Shift & เจล CTO / CTB
                </h2>
              </div>
              {syncedCct && (
                <button
                  type="button"
                  onClick={() => setTargetKelvin(syncedCct)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-mono font-bold bg-amber-400/15 text-amber-300 border border-amber-500/30 hover:bg-amber-400/25 transition-colors"
                >
                  <ArrowDownToLine className="w-3 h-3" />
                  <span>ดึง CCT ({syncedCct}K)</span>
                </button>
              )}
            </div>

            {/* Gel Brand Toggle */}
            <div className="p-1 rounded-xl bg-zinc-950 border border-zinc-800 grid grid-cols-2 gap-1">
              <button
                type="button"
                onClick={() => setGelBrand("lee")}
                className={`py-2 rounded-lg text-xs font-bold transition-all ${
                  gelBrand === "lee"
                    ? "bg-amber-400 text-black"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                LEE Filters
              </button>
              <button
                type="button"
                onClick={() => setGelBrand("rosco")}
                className={`py-2 rounded-lg text-xs font-bold transition-all ${
                  gelBrand === "rosco"
                    ? "bg-amber-400 text-black"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                Rosco Cinegel
              </button>
            </div>

            {/* Source & Target Kelvin Inputs */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="block text-[11px] font-mono text-zinc-400 font-bold uppercase">
                  อุณหภูมิสีไฟต้นทาง (Source K)
                </label>
                <div className="flex items-center gap-2">
                  <span
                    className="w-9 h-10 rounded-xl border border-white/15 shrink-0"
                    style={{ backgroundColor: sourceHex }}
                  />
                  <input
                    type="number"
                    value={sourceKelvin}
                    step="100"
                    onChange={(e) => setSourceKelvin(e.target.value)}
                    className="w-full bg-zinc-950 border border-zinc-700/80 focus:border-amber-400 rounded-xl px-3.5 py-2.5 text-base font-bold text-white outline-none font-mono"
                  />
                </div>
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
                      className="text-[10px] font-mono px-2 py-1 rounded-md bg-zinc-950 border border-zinc-800 text-zinc-400 hover:text-white"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <label className="block text-[11px] font-mono text-amber-400 font-bold uppercase">
                  อุณหภูมิสีเป้าหมาย (Target K)
                </label>
                <div className="flex items-center gap-2">
                  <span
                    className="w-9 h-10 rounded-xl border border-white/15 shrink-0"
                    style={{ backgroundColor: targetHex }}
                  />
                  <input
                    type="number"
                    value={targetKelvin}
                    step="100"
                    onChange={(e) => setTargetKelvin(e.target.value)}
                    className="w-full bg-zinc-950 border border-zinc-700/80 focus:border-amber-400 rounded-xl px-3.5 py-2.5 text-base font-bold text-white outline-none font-mono"
                  />
                </div>
              </div>
            </div>

            {/* Color Transition Strip */}
            <div
              className="h-3 rounded-full border border-white/10"
              style={{
                background: `linear-gradient(to right, ${sourceHex}, ${targetHex})`,
              }}
            />

            <p className="text-[11px] font-mono text-zinc-500">
              สูตร: ΔMired = (10⁶ / K_target) − (10⁶ / K_source) • ค่า + ใช้ CTO
              (อุ่นขึ้น), ค่า − ใช้ CTB (เย็นลง)
            </p>
          </div>

          {/* Mired & Gel Outputs */}
          <div className="space-y-3 pt-2">
            <div className="grid grid-cols-3 gap-2.5">
              <div className="p-3 rounded-2xl bg-zinc-950 border border-zinc-800 text-center">
                <span className="text-[10px] font-mono text-zinc-500 uppercase block">
                  Δ Mired
                </span>
                <div
                  className={`text-lg sm:text-2xl font-black mt-1 font-mono ${
                    !gelResult.valid
                      ? "text-zinc-500"
                      : gelResult.direction === "warm"
                      ? "text-amber-400"
                      : gelResult.direction === "cool"
                      ? "text-sky-400"
                      : "text-emerald-400"
                  }`}
                >
                  {gelResult.valid
                    ? `${gelResult.miredShift >= 0 ? "+" : ""}${gelResult.miredShift.toFixed(0)}`
                    : "--"}
                </div>
                <div className="text-[10px] font-mono text-zinc-500">
                  {gelResult.valid
                    ? `${gelResult.sourceMired.toFixed(0)} → ${gelResult.targetMired.toFixed(0)}`
                    : "--"}
                </div>
              </div>

              <div className="p-3 rounded-2xl bg-zinc-950 border border-zinc-800 text-center">
                <span className="text-[10px] font-mono text-zinc-500 uppercase block">
                  สีหลังใส่เจล
                </span>
                <div className="text-lg sm:text-2xl font-black text-white mt-1 font-mono">
                  {gelResult.valid && Number.isFinite(gelResult.resultingKelvin)
                    ? `${Math.round(gelResult.resultingKelvin)}K`
                    : "--"}
                </div>
                <div className="text-[10px] font-mono text-zinc-500">
                  Mired{" "}
                  {gelResult.valid
                    ? `${gelResult.appliedMiredShift >= 0 ? "+" : ""}${gelResult.appliedMiredShift}`
                    : "--"}
                </div>
              </div>

              <div className="p-3 rounded-2xl bg-zinc-950 border border-zinc-800 text-center">
                <span className="text-[10px] font-mono text-zinc-500 uppercase block">
                  แสงลดลง
                </span>
                <div className="text-lg sm:text-2xl font-black text-rose-400 mt-1 font-mono">
                  {gelResult.valid
                    ? `-${gelResult.estimatedStopLoss.toFixed(1)}`
                    : "--"}
                </div>
                <div className="text-[10px] font-mono text-zinc-500">Stops</div>
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-zinc-950 border border-zinc-800 flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-mono text-zinc-400">
                เจลที่แนะนำ ({brandLabel}):
              </span>
              {!gelResult.valid ? (
                <span className="text-xs font-mono text-zinc-500">--</span>
              ) : gelResult.recommendedGels.length === 0 ? (
                <span className="text-xs font-mono font-bold text-emerald-400">
                  ไม่ต้องใส่เจล (อุณหภูมิสีใกล้เคียงกันแล้ว)
                </span>
              ) : (
                <div className="flex flex-wrap items-center gap-1.5">
                  {gelResult.recommendedGels.map((g, idx) => (
                    <span
                      key={`${g.code}-${idx}`}
                      className={`px-2.5 py-1 rounded-lg text-xs font-mono font-bold border ${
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
        </div>

        {/* Card 2: Bi-Color LED Kelvin Mixing */}
        <div className="lg:col-span-6 p-5 sm:p-7 rounded-3xl bg-zinc-900/60 border border-zinc-800/80 space-y-5 flex flex-col justify-between">
          <div className="space-y-5">
            <div className="flex items-center gap-2 pb-2 border-b border-zinc-800">
              <Palette className="w-4 h-4 text-emerald-400" />
              <h2 className="text-sm font-mono uppercase font-bold text-zinc-200 tracking-wider">
                ผสมสี Bi-Color LED (Mired-Weighted Mixing)
              </h2>
            </div>

            <div className="p-1 rounded-xl bg-zinc-950 border border-zinc-800 grid grid-cols-2 gap-1">
              <button
                type="button"
                onClick={() => setBiColorMode("find-kelvin")}
                className={`py-2 rounded-lg text-xs font-bold transition-all ${
                  biColorMode === "find-kelvin"
                    ? "bg-emerald-400 text-black"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                % ไฟ 2 ช่อง → ได้สี Kelvin
              </button>
              <button
                type="button"
                onClick={() => setBiColorMode("find-ratio")}
                className={`py-2 rounded-lg text-xs font-bold transition-all ${
                  biColorMode === "find-ratio"
                    ? "bg-amber-400 text-black"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                Target Kelvin → สัดส่วน %
              </button>
            </div>

            {/* Channel Kelvin Specs */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[10px] font-mono text-amber-300 font-bold uppercase mb-1">
                  ช่องไฟอุ่น Warm (K)
                </label>
                <input
                  type="number"
                  value={warmK}
                  step="100"
                  onChange={(e) => setWarmK(e.target.value)}
                  className="w-full bg-zinc-950 border border-zinc-700/80 focus:border-amber-400 rounded-xl px-3.5 py-2.5 text-sm font-bold text-white outline-none font-mono"
                />
              </div>
              <div>
                <label className="block text-[10px] font-mono text-sky-300 font-bold uppercase mb-1">
                  ช่องไฟขาว Daylight (K)
                </label>
                <input
                  type="number"
                  value={daylightK}
                  step="100"
                  onChange={(e) => setDaylightK(e.target.value)}
                  className="w-full bg-zinc-950 border border-zinc-700/80 focus:border-sky-400 rounded-xl px-3.5 py-2.5 text-sm font-bold text-white outline-none font-mono"
                />
              </div>
            </div>

            {biColorMode === "find-kelvin" ? (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-mono text-zinc-400 font-bold uppercase mb-1">
                    ความแรงช่อง Warm (%)
                  </label>
                  <input
                    type="number"
                    value={warmLevel}
                    min="0"
                    max="100"
                    step="5"
                    onChange={(e) => setWarmLevel(e.target.value)}
                    className="w-full bg-zinc-950 border border-zinc-700/80 focus:border-emerald-400 rounded-xl px-3.5 py-2.5 text-sm font-bold text-white outline-none font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-mono text-zinc-400 font-bold uppercase mb-1">
                    ความแรงช่อง Daylight (%)
                  </label>
                  <input
                    type="number"
                    value={daylightLevel}
                    min="0"
                    max="100"
                    step="5"
                    onChange={(e) => setDaylightLevel(e.target.value)}
                    className="w-full bg-zinc-950 border border-zinc-700/80 focus:border-emerald-400 rounded-xl px-3.5 py-2.5 text-sm font-bold text-white outline-none font-mono"
                  />
                </div>
              </div>
            ) : (
              <div>
                <label className="block text-[10px] font-mono text-amber-400 font-bold uppercase mb-1">
                  อุณหภูมิสีที่ต้องการ (Target Kelvin)
                </label>
                <input
                  type="number"
                  value={biTargetK}
                  step="100"
                  onChange={(e) => setBiTargetK(e.target.value)}
                  className="w-full bg-zinc-950 border border-zinc-700/80 focus:border-amber-400 rounded-xl px-3.5 py-2.5 text-base font-bold text-white outline-none font-mono"
                />
              </div>
            )}

            <p className="text-[11px] font-mono text-zinc-500">
              สูตร: 1/K_mix = (w_W / K_W) + (w_D / K_D) — แม่นยำกว่าการเฉลี่ย
              Kelvin ตรงๆ
            </p>
          </div>

          {/* Bi-Color Result */}
          <div className="p-4 rounded-2xl bg-zinc-950 border border-zinc-800 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <span
                  className="w-10 h-10 rounded-xl border border-white/20 shrink-0 shadow-inner"
                  style={{ backgroundColor: mixedHex }}
                />
                <div>
                  <span className="text-[10px] font-mono text-zinc-500 uppercase block">
                    อุณหภูมิสีผสมจริง (Mixed CCT)
                  </span>
                  <div className="text-2xl font-black text-white font-mono">
                    {biColorResult.valid
                      ? `${Math.round(biColorResult.mixedKelvin)} K`
                      : "--"}
                  </div>
                </div>
              </div>
              <div className="text-right font-mono text-xs">
                <div className="text-amber-300 font-bold">
                  Warm:{" "}
                  {biColorResult.valid
                    ? `${biColorResult.warmPercent.toFixed(1)}%`
                    : "--"}
                </div>
                <div className="text-sky-300 font-bold">
                  Day:{" "}
                  {biColorResult.valid
                    ? `${biColorResult.daylightPercent.toFixed(1)}%`
                    : "--"}
                </div>
              </div>
            </div>

            {biColorResult.valid && (
              <div className="h-2.5 rounded-full overflow-hidden flex bg-zinc-800">
                <div
                  className="bg-amber-400 transition-all"
                  style={{ width: `${biColorResult.warmPercent}%` }}
                />
                <div
                  className="bg-sky-400 transition-all"
                  style={{ width: `${biColorResult.daylightPercent}%` }}
                />
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Reference Gel Table */}
      <div className="p-5 sm:p-7 rounded-3xl bg-zinc-900/60 border border-zinc-800/80 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-mono uppercase font-bold text-zinc-200 tracking-wider">
            ตารางอ้างอิงเจลมาตรฐาน ({brandLabel} CTO / CTB)
          </h3>
          <span className="text-[11px] font-mono text-zinc-500 flex items-center gap-1">
            <span>CTO อุ่นขึ้น (+)</span>
            <ArrowRight className="w-3 h-3" />
            <span>CTB เย็นลง (−)</span>
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs font-mono">
            <thead>
              <tr className="border-b border-zinc-800 text-zinc-400">
                <th className="pb-2">เบอร์เจล</th>
                <th className="pb-2">ชื่อ</th>
                <th className="pb-2">ประเภท</th>
                <th className="pb-2">Mired Shift</th>
                <th className="pb-2">แสงลดลง (Stop Loss)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/70">
              {activeGels.map((gel) => (
                <tr key={gel.code} className="hover:bg-zinc-800/30">
                  <td className="py-2 text-zinc-300">{gel.code}</td>
                  <td className="py-2 font-bold text-white">{gel.name}</td>
                  <td className="py-2">
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        gel.type === "CTO"
                          ? "bg-amber-500/15 text-amber-300"
                          : "bg-sky-500/15 text-sky-300"
                      }`}
                    >
                      {gel.type}
                    </span>
                  </td>
                  <td
                    className={`py-2 font-bold ${
                      gel.miredShift > 0 ? "text-amber-300" : "text-sky-300"
                    }`}
                  >
                    {gel.miredShift > 0 ? `+${gel.miredShift}` : gel.miredShift}
                  </td>
                  <td className="py-2 text-rose-300">-{gel.stopLoss} stops</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
