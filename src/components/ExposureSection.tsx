"use client";

import React, { useState, useMemo, useSyncExternalStore } from "react";
import {
  Calculator,
  Sliders,
  Sun,
  Layers,
  Save,
  Trash2,
  Edit2,
  Check,
} from "lucide-react";

export interface LogEntry {
  id: number;
  name: string;
  mode: string;
  n: string;
  t: string;
  shutterAngle?: string;
  fps?: string;
  s: number;
  cri: string | number;
  kelvin: string | number;
  ev: string;
  lux: string;
  fc: string;
  cd: string;
}

type CalcMode = "find-light" | "find-aperture";
type ShutterMode = "speed" | "angle";
type LightStatus = "under" | "optimal" | "over";

// ISO 2720 photometric calibration constants (matched to 1/50s incident dome chart)
const INCIDENT_CONSTANT_C = 320;
const EV_LUX_BASE = 2.5;
const LUX_PER_FOOT_CANDLE = 10.76;
const REFLECTED_CONSTANT_K = 12.5;

const STORAGE_KEY = "clumsyz_v32_logs";
const EMPTY_LOGS: LogEntry[] = [];
const logListeners = new Set<() => void>();
let cachedRawLogs: string | null = null;
let cachedParsedLogs: LogEntry[] = EMPTY_LOGS;

const EV_SCENE_EXAMPLES: Record<number, string> = {
  0: "แสงประดิษฐ์สลัวมาก (Very dim artificial light)",
  1: "แสงจันทร์เต็มดวง (Bright, full moon)",
  2: "แสงไฟประดิษฐ์ระยะไกล (Distant artificial light)",
  3: "แสงเทียน / กองไฟ (Candlelight / Firelight)",
  4: "ไฟถนนตอนกลางคืน (Street lamps, motorway lighting)",
  5: "หลอดไฟ 15W ระยะ 1m (15W low-energy bulb at 1m)",
  6: "ภายในบ้านที่เปิดไฟสว่าง (Well lit home interior)",
  7: "สวนสนุกกลางคืน / สตูดิโอแสงนุ่ม (Outdoor amusement park)",
  8: "ตู้โชว์ร้านค้า / สตูดิโอมาตรฐาน (Store window display)",
  9: "ป้ายไฟนีออน / สตูดิโอสว่าง (Neon signage)",
  10: "หลังพระอาทิตย์ตก ฟ้าเปิด (Just after sunset, clear evening)",
  11: "ช่วงพระอาทิตย์ตกสว่าง (Bright sunset)",
  12: "ท้องฟ้าครึ้ม / ในร่มกลางวัน (Overcast / Open shade)",
  13: "ฟ้ามีเมฆสว่างไร้เงา (Bright cloudy; shadowless)",
  14: "แดดอ่อนผ่านเมฆ เงานุ่ม (Slightly overcast, soft shadows)",
  15: "แดดจัดกลางแจ้ง เงาแข็ง (Bright sunlight, hard shadows)",
  16: "หิมะหรือหาดทรายกลางแดดจ้า (Sunlit snow, hard shadows)",
  17: "แสงจ้ามากผิดปกติในธรรมชาติ (Rare in nature)",
};

function getEvSceneDescription(ev: number): string {
  const roundedEv = Math.round(ev);
  if (roundedEv < 0) return "มืดมาก (ต่ำกว่า EV 0)";
  if (roundedEv > 17) return "แสงจ้าเกินระดับ EV 17 (Extreme brightness)";
  return EV_SCENE_EXAMPLES[roundedEv] ?? "--";
}

function subscribeHistoryLogs(callback: () => void): () => void {
  logListeners.add(callback);
  if (typeof window !== "undefined") {
    window.addEventListener("storage", callback);
  }
  return () => {
    logListeners.delete(callback);
    if (typeof window !== "undefined") {
      window.removeEventListener("storage", callback);
    }
  };
}

function getHistoryLogsSnapshot(): LogEntry[] {
  if (typeof window === "undefined") return EMPTY_LOGS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === cachedRawLogs) return cachedParsedLogs;
    cachedRawLogs = raw;
    if (!raw) {
      cachedParsedLogs = EMPTY_LOGS;
      return cachedParsedLogs;
    }
    const parsed: unknown = JSON.parse(raw);
    cachedParsedLogs = Array.isArray(parsed)
      ? (parsed as LogEntry[])
      : EMPTY_LOGS;
    return cachedParsedLogs;
  } catch {
    return EMPTY_LOGS;
  }
}

function getServerHistoryLogsSnapshot(): LogEntry[] {
  return EMPTY_LOGS;
}

function persistHistoryLogs(logs: LogEntry[]): void {
  try {
    if (logs.length === 0) {
      window.localStorage.removeItem(STORAGE_KEY);
      cachedRawLogs = null;
      cachedParsedLogs = EMPTY_LOGS;
    } else {
      const serialized = JSON.stringify(logs);
      window.localStorage.setItem(STORAGE_KEY, serialized);
      cachedRawLogs = serialized;
      cachedParsedLogs = logs;
    }
  } catch {
    // Ignore storage quota or privacy-mode errors
  }
  logListeners.forEach((listener) => listener());
}

function parseFraction(str: string): number {
  if (!str) return NaN;
  if (str.includes("/")) {
    const parts = str.split("/");
    const denominator = parseFloat(parts[1]);
    if (!denominator) return NaN;
    return parseFloat(parts[0]) / denominator;
  }
  return parseFloat(str);
}

function formatShutterSpeed(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return "--";
  if (seconds >= 1) {
    return Number.isInteger(seconds)
      ? String(seconds)
      : seconds.toFixed(2).replace(/\.?0+$/, "");
  }
  const denom = 1 / seconds;
  const rounded = Math.round(denom);
  if (Math.abs(denom - rounded) < 0.05) {
    return `1/${rounded}`;
  }
  return `1/${denom.toFixed(1)}`;
}

function formatAngle(angle: number): string {
  if (!Number.isFinite(angle) || angle <= 0) return "--";
  const rounded = Math.round(angle * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

function resolveShutterSeconds(
  shutterMode: ShutterMode,
  shutterSpeedInput: string,
  shutterAngleInput: string,
  fpsInput: string
): number {
  if (shutterMode === "speed") {
    return parseFraction(shutterSpeedInput);
  }
  const angle = parseFloat(shutterAngleInput);
  const fps = parseFloat(fpsInput);
  if (
    !Number.isFinite(angle) ||
    !Number.isFinite(fps) ||
    angle <= 0 ||
    angle > 360 ||
    fps <= 0
  ) {
    return NaN;
  }
  return angle / (360 * fps);
}

interface ExposureResult {
  evValue: string;
  luxValue: string;
  footCandlesValue: string;
  fStopValue: string;
  luminanceCdM2Value: string;
  lightStatus: LightStatus;
  statusText: string;
  sceneExample: string;
}

function computeExposure(
  calcMode: CalcMode,
  fStopInput: string,
  luxInput: string,
  shutterSeconds: number,
  isoInput: string
): ExposureResult {
  const emptyResult: ExposureResult = {
    evValue: "--",
    luxValue: "--",
    footCandlesValue: "--",
    fStopValue: "--",
    luminanceCdM2Value: "--",
    lightStatus: "optimal",
    statusText: "🟢 ระดับแสงปลอดภัย (Optimal Studio Exposure)",
    sceneExample: "--",
  };

  const iso = parseFloat(isoInput);

  if (
    !Number.isFinite(shutterSeconds) ||
    !Number.isFinite(iso) ||
    shutterSeconds <= 0 ||
    iso <= 0
  ) {
    return emptyResult;
  }

  let fStop = 0;
  let lux = 0;
  let footCandles = 0;

  if (calcMode === "find-light") {
    const parsedFStop = parseFloat(fStopInput);
    if (!Number.isFinite(parsedFStop) || parsedFStop <= 0) return emptyResult;

    fStop = parsedFStop;
    lux = (INCIDENT_CONSTANT_C * fStop * fStop) / (shutterSeconds * iso);
    footCandles = lux / LUX_PER_FOOT_CANDLE;
  } else {
    const parsedLux = parseFloat(luxInput);
    if (!Number.isFinite(parsedLux) || parsedLux <= 0) return emptyResult;

    lux = parsedLux;
    fStop = Math.sqrt((lux * shutterSeconds * iso) / INCIDENT_CONSTANT_C);
    footCandles = lux / LUX_PER_FOOT_CANDLE;
  }

  // Light Value (EV) normalized to ISO 100 matching reference incident chart: EV = log2(Lux / 2.5)
  const lightEV = Math.log2(lux / EV_LUX_BASE);

  // Direct reflected luminance (cd/m^2) without double-dividing ISO
  const luminanceCdM2 =
    (fStop * fStop * REFLECTED_CONSTANT_K) / (shutterSeconds * iso);

  let lightStatus: LightStatus = "optimal";
  let statusText = "🟢 ระดับแสงปลอดภัย (Optimal Studio Exposure)";
  if (lightEV < 5.0) {
    lightStatus = "under";
    statusText = "🔵 สภาพแสงสลัว (Low Light / Under Exposure)";
  } else if (lightEV > 13.0) {
    lightStatus = "over";
    statusText = "🔴 แสงจ้าเกินไป (Harsh Over Exposure)";
  }

  return {
    evValue: lightEV.toFixed(2),
    luxValue: lux.toFixed(2),
    footCandlesValue: footCandles.toFixed(2),
    fStopValue: fStop.toFixed(2),
    luminanceCdM2Value: luminanceCdM2.toFixed(2),
    lightStatus,
    statusText,
    sceneExample: getEvSceneDescription(lightEV),
  };
}

export default function ExposureSection() {
  // Mode: "find-light" = calculate illuminance from F-Stop, "find-aperture" = calculate F-Stop from Lux
  const [calcMode, setCalcMode] = useState<CalcMode>("find-light");
  const [shutterMode, setShutterMode] = useState<ShutterMode>("speed");

  // Input parameters
  const [fStopInput, setFStopInput] = useState<string>("1.4");
  const [luxInput, setLuxInput] = useState<string>("320");
  const [shutterSpeedInput, setShutterSpeedInput] = useState<string>("1/50");
  const [shutterAngleInput, setShutterAngleInput] = useState<string>("180");
  const [fpsInput, setFpsInput] = useState<string>("25");
  const [isoInput, setIsoInput] = useState<string>("100");
  const [criInput, setCriInput] = useState<string>("96");
  const [cctInput, setCctInput] = useState<string>("5600");

  // Derived shutter time and display equivalents
  const shutterSeconds = useMemo(
    () =>
      resolveShutterSeconds(
        shutterMode,
        shutterSpeedInput,
        shutterAngleInput,
        fpsInput
      ),
    [shutterMode, shutterSpeedInput, shutterAngleInput, fpsInput]
  );

  const derivedSpeedLabel = useMemo(
    () => formatShutterSpeed(shutterSeconds),
    [shutterSeconds]
  );

  const derivedAngleLabel = useMemo(() => {
    const fps = parseFloat(fpsInput);
    if (
      !Number.isFinite(shutterSeconds) ||
      shutterSeconds <= 0 ||
      !Number.isFinite(fps) ||
      fps <= 0
    ) {
      return "--";
    }
    const angle = shutterSeconds * fps * 360;
    return angle <= 360 ? `${formatAngle(angle)}°` : "> 360°";
  }, [shutterSeconds, fpsInput]);

  const handleShutterModeChange = (nextMode: ShutterMode) => {
    if (nextMode === shutterMode) return;
    if (nextMode === "angle") {
      const parsedSeconds = parseFraction(shutterSpeedInput);
      const fps = parseFloat(fpsInput);
      if (
        Number.isFinite(parsedSeconds) &&
        parsedSeconds > 0 &&
        Number.isFinite(fps) &&
        fps > 0
      ) {
        const syncedAngle = parsedSeconds * fps * 360;
        if (syncedAngle > 0 && syncedAngle <= 360) {
          setShutterAngleInput(formatAngle(syncedAngle));
        }
      }
    } else {
      const resolved = resolveShutterSeconds(
        "angle",
        shutterSpeedInput,
        shutterAngleInput,
        fpsInput
      );
      if (Number.isFinite(resolved) && resolved > 0) {
        setShutterSpeedInput(formatShutterSpeed(resolved));
      }
    }
    setShutterMode(nextMode);
  };

  // Derived photometric outputs
  const {
    evValue,
    luxValue,
    footCandlesValue,
    fStopValue,
    luminanceCdM2Value,
    lightStatus,
    statusText,
    sceneExample,
  } = useMemo(
    () =>
      computeExposure(
        calcMode,
        fStopInput,
        luxInput,
        shutterSeconds,
        isoInput
      ),
    [calcMode, fStopInput, luxInput, shutterSeconds, isoInput]
  );

  // Saved shot history (synchronized with localStorage)
  const historyLogs = useSyncExternalStore(
    subscribeHistoryLogs,
    getHistoryLogsSnapshot,
    getServerHistoryLogsSnapshot
  );
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editNameText, setEditNameText] = useState<string>("");

  const saveToHistory = () => {
    const defaultName = `ช็อต ${new Date().toLocaleDateString("th-TH", {
      day: "2-digit",
      month: "2-digit",
      year: "2-digit",
    })} ${new Date().toLocaleTimeString("th-TH", {
      hour: "2-digit",
      minute: "2-digit",
    })}`;

    const userName = prompt("ตั้งชื่อรายการสำหรับบันทึกค่าแสงนี้", defaultName);
    const logName = (userName && userName.trim()) || defaultName;

    const newEntry: LogEntry = {
      id: Date.now(),
      name: logName,
      mode: calcMode === "find-light" ? "หาแสงที่ต้องใช้" : "หารูรับแสง",
      n: calcMode === "find-light" ? fStopInput : fStopValue,
      t: shutterMode === "speed" ? shutterSpeedInput : derivedSpeedLabel,
      shutterAngle: shutterMode === "angle" ? shutterAngleInput : undefined,
      fps: shutterMode === "angle" ? fpsInput : undefined,
      s: parseFloat(isoInput),
      cri: criInput || "-",
      kelvin: cctInput || "-",
      ev: evValue,
      lux: luxValue,
      fc: footCandlesValue,
      cd: luminanceCdM2Value,
    };

    persistHistoryLogs([newEntry, ...historyLogs]);
  };

  const deleteEntry = (id: number) => {
    persistHistoryLogs(historyLogs.filter((item) => item.id !== id));
  };

  const startRename = (id: number, currentName: string) => {
    setEditingId(id);
    setEditNameText(currentName);
  };

  const saveRename = (id: number) => {
    const updated = historyLogs.map((item) =>
      item.id === id ? { ...item, name: editNameText || item.name } : item
    );
    persistHistoryLogs(updated);
    setEditingId(null);
  };

  const clearAllHistory = () => {
    if (confirm("คุณต้องการล้างข้อมูลบันทึกค่าแสงทั้งหมดจริงหรือไม่?")) {
      persistHistoryLogs([]);
    }
  };

  return (
    <section id="calculator-suite" className="py-10 sm:py-16 relative">
      {/* Background ambient glow */}
      <div className="absolute top-1/3 left-1/4 w-[600px] h-[600px] bg-amber-500/[0.05] rounded-full blur-[180px] pointer-events-none" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Calculator header */}
        <div className="text-center max-w-3xl mx-auto mb-10 sm:mb-14">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-zinc-900 border border-zinc-800 text-amber-400 text-xs font-semibold tracking-wider uppercase mb-4">
            <Calculator className="w-3.5 h-3.5" />
            <span>Exposure Suite Pro • Incident C={INCIDENT_CONSTANT_C}</span>
          </div>

          <h1 className="text-3xl sm:text-5xl font-extrabold text-white tracking-tight leading-tight">
            คำนวณแสง รูรับแสง และชัตเตอร์ <br />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-amber-400 via-amber-200 to-amber-400">
              ตามหลักฟิสิกส์การถ่ายทำ
            </span>
          </h1>

          <p className="mt-4 text-base sm:text-lg text-zinc-400 leading-relaxed">
            คำนวณแสงตกกระทบ (Lux / Foot-Candle), ระดับแสง EV (Light Value),
            รูรับแสง F-Stop และแสงสะท้อนวัตถุ (Luminance cd/m²)
          </p>
        </div>

        {/* Main calculator panel */}
        <div className="p-5 sm:p-10 rounded-[2.5rem] bg-zinc-950/80 border border-zinc-800 shadow-2xl space-y-8">
          {/* Calculation mode toggle */}
          <div className="flex justify-center">
            <div className="w-full max-w-md p-1 sm:p-1.5 rounded-2xl bg-zinc-900 border border-zinc-800 grid grid-cols-1 sm:grid-cols-2 gap-1">
              <button
                type="button"
                onClick={() => setCalcMode("find-light")}
                className={`px-4 sm:px-5 py-2.5 rounded-xl text-xs font-bold transition-all text-center ${
                  calcMode === "find-light"
                    ? "bg-amber-400 text-black shadow-md"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                1. หาแสงที่ต้องใช้ (จาก F-Stop)
              </button>
              <button
                type="button"
                onClick={() => setCalcMode("find-aperture")}
                className={`px-4 sm:px-5 py-2.5 rounded-xl text-xs font-bold transition-all text-center ${
                  calcMode === "find-aperture"
                    ? "bg-emerald-400 text-black shadow-md"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                2. หารูรับแสง (จาก Lux)
              </button>
            </div>
          </div>

          {/* 2-column layout: Inputs & Photometric Outputs */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            {/* Left column: Inputs */}
            <div className="lg:col-span-6 p-5 sm:p-7 rounded-3xl bg-zinc-900/60 border border-zinc-800/80 space-y-5">
              <div className="flex items-center gap-2 pb-2 border-b border-zinc-800">
                <Sliders className="w-4 h-4 text-amber-400" />
                <h2 className="text-sm font-mono uppercase font-bold text-zinc-200 tracking-wider">
                  1. เลือกโหมดและกรอกข้อมูล
                </h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {calcMode === "find-light" ? (
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-mono text-amber-400 font-bold uppercase tracking-wider mb-1.5">
                      รูรับแสง (F-Stop)
                    </label>
                    <input
                      type="number"
                      value={fStopInput}
                      step="0.1"
                      onChange={(e) => setFStopInput(e.target.value)}
                      className="w-full bg-zinc-950 border border-zinc-700/80 focus:border-amber-400 rounded-xl px-4 py-3 text-base font-bold text-white outline-none font-mono"
                    />
                  </div>
                ) : (
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-mono text-emerald-400 font-bold uppercase tracking-wider mb-1.5">
                      แสงตกกระทบ (Illuminance — Lux)
                    </label>
                    <input
                      type="number"
                      value={luxInput}
                      step="10"
                      onChange={(e) => setLuxInput(e.target.value)}
                      className="w-full bg-zinc-950 border border-zinc-700/80 focus:border-emerald-400 rounded-xl px-4 py-3 text-base font-bold text-white outline-none font-mono"
                    />
                  </div>
                )}

                {/* Shutter Control Block: Shutter Speed / Shutter Angle Switch */}
                <div className="sm:col-span-2 p-3.5 rounded-2xl bg-zinc-950/60 border border-zinc-800/90 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="text-[11px] font-mono text-zinc-300 font-bold uppercase tracking-wider">
                      {shutterMode === "speed"
                        ? "ความเร็วชัตเตอร์ (Shutter Speed)"
                        : "มุมชัตเตอร์ (Shutter Angle)"}
                    </label>
                    <div
                      role="group"
                      aria-label="สลับโหมดชัตเตอร์"
                      className="inline-flex p-0.5 rounded-xl bg-zinc-900 border border-zinc-800"
                    >
                      <button
                        type="button"
                        onClick={() => handleShutterModeChange("speed")}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-mono font-bold transition-all ${
                          shutterMode === "speed"
                            ? "bg-amber-400 text-black shadow-sm"
                            : "text-zinc-400 hover:text-white"
                        }`}
                      >
                        Shutter Speed
                      </button>
                      <button
                        type="button"
                        onClick={() => handleShutterModeChange("angle")}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-mono font-bold transition-all ${
                          shutterMode === "angle"
                            ? "bg-emerald-400 text-black shadow-sm"
                            : "text-zinc-400 hover:text-white"
                        }`}
                      >
                        Shutter Angle
                      </button>
                    </div>
                  </div>

                  {shutterMode === "speed" ? (
                    <div className="space-y-2">
                      <input
                        type="text"
                        value={shutterSpeedInput}
                        onChange={(e) => setShutterSpeedInput(e.target.value)}
                        className="w-full bg-zinc-950 border border-zinc-700/80 focus:border-amber-400 rounded-xl px-4 py-3 text-base font-bold text-white outline-none font-mono"
                        placeholder="1/50"
                      />
                      <div className="flex items-center justify-between text-[11px] font-mono text-zinc-500">
                        <span>รองรับเศษส่วน เช่น 1/48, 1/50, 1/120</span>
                        <span className="text-zinc-400">
                          ≈ {derivedAngleLabel} @{fpsInput || "--"}fps
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[10px] font-mono text-emerald-400 font-bold uppercase tracking-wider mb-1">
                            มุมชัตเตอร์ (Angle °)
                          </label>
                          <input
                            type="number"
                            value={shutterAngleInput}
                            min="1"
                            max="360"
                            step="0.1"
                            onChange={(e) =>
                              setShutterAngleInput(e.target.value)
                            }
                            className="w-full bg-zinc-950 border border-zinc-700/80 focus:border-emerald-400 rounded-xl px-3.5 py-2.5 text-base font-bold text-white outline-none font-mono"
                            placeholder="180"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-mono text-zinc-400 font-bold uppercase tracking-wider mb-1">
                            เฟรมเรต (FPS)
                          </label>
                          <input
                            type="number"
                            value={fpsInput}
                            min="1"
                            step="1"
                            onChange={(e) => setFpsInput(e.target.value)}
                            className="w-full bg-zinc-950 border border-zinc-700/80 focus:border-emerald-400 rounded-xl px-3.5 py-2.5 text-base font-bold text-white outline-none font-mono"
                            placeholder="25"
                          />
                        </div>
                      </div>

                      <div className="flex items-center justify-between text-[11px] font-mono text-zinc-500">
                        <span>สูตร: t = Angle / (360 × FPS)</span>
                        <span className="text-xs font-bold text-emerald-400">
                          = {derivedSpeedLabel}s
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-[11px] font-mono text-zinc-400 font-bold uppercase tracking-wider mb-1.5">
                      ความไวแสง (ISO)
                    </label>
                    <input
                      type="number"
                      value={isoInput}
                      step="50"
                      onChange={(e) => setIsoInput(e.target.value)}
                      className="w-full bg-zinc-950 border border-zinc-700/80 focus:border-amber-400 rounded-xl px-4 py-3 text-base font-bold text-white outline-none font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-mono text-zinc-400 font-bold uppercase tracking-wider mb-1.5">
                      อุณหภูมิสี (Kelvin CCT)
                    </label>
                    <input
                      type="number"
                      value={cctInput}
                      step="100"
                      onChange={(e) => setCctInput(e.target.value)}
                      className="w-full bg-zinc-950 border border-zinc-700/80 focus:border-amber-400 rounded-xl px-4 py-3 text-base font-bold text-white outline-none font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-mono text-zinc-400 font-bold uppercase tracking-wider mb-1.5">
                      ความถูกต้องสี (CRI Ra)
                    </label>
                    <input
                      type="number"
                      value={criInput}
                      max="100"
                      step="1"
                      onChange={(e) => setCriInput(e.target.value)}
                      className="w-full bg-zinc-950 border border-zinc-700/80 focus:border-amber-400 rounded-xl px-4 py-3 text-base font-bold text-white outline-none font-mono"
                    />
                  </div>
                </div>
              </div>

              {/* Studio presets */}
              <div className="pt-2">
                <span className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest block mb-2">
                  พรีเซ็ตสตูดิโอยอดนิยม:
                </span>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setShutterSpeedInput("1/48");
                      setFpsInput("24");
                      setShutterAngleInput("180");
                      setIsoInput("800");
                      setCctInput("5600");
                      setFStopInput("1.8");
                    }}
                    className="text-xs px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 border border-zinc-700"
                  >
                    Apple Log (24p ISO 800)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShutterSpeedInput("1/50");
                      setFpsInput("25");
                      setShutterAngleInput("180");
                      setIsoInput("100");
                      setCctInput("3200");
                      setFStopInput("2.8");
                    }}
                    className="text-xs px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 border border-zinc-700"
                  >
                    สตูดิโอ (25p ทังสเตน)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShutterSpeedInput("1/120");
                      setFpsInput("60");
                      setShutterAngleInput("180");
                      setIsoInput("400");
                      setCctInput("6500");
                      setFStopInput("2.0");
                    }}
                    className="text-xs px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 border border-zinc-700"
                  >
                    สโลว์โมชั่น (60p 1/120)
                  </button>
                </div>
              </div>
            </div>

            {/* Right column: Photometric Outputs */}
            <div className="lg:col-span-6 p-5 sm:p-7 rounded-3xl bg-zinc-900/60 border border-zinc-800/80 flex flex-col justify-between space-y-6">
              <div>
                <div className="flex items-center justify-between pb-2 border-b border-zinc-800">
                  <div className="flex items-center gap-2">
                    <Sun className="w-4 h-4 text-amber-400" />
                    <h2 className="text-sm font-mono uppercase font-bold text-zinc-200 tracking-wider">
                      2. ผลลัพธ์ทางฟิสิกส์
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={saveToHistory}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-black bg-amber-400 hover:bg-amber-300 transition-colors shadow-sm"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>บันทึกค่าแสง (Save Log)</span>
                  </button>
                </div>

                {/* Exposure level bar & EV 0-17 scene reference */}
                <div className="mt-5 p-3.5 sm:p-4 rounded-2xl bg-zinc-950 border border-zinc-800 space-y-2.5">
                  <div className="flex items-center justify-between gap-2 text-xs font-mono">
                    <span className="text-zinc-400">การประเมินระดับแสง</span>
                    <span
                      className={`font-bold uppercase text-[11px] sm:text-xs text-right ${
                        lightStatus === "optimal"
                          ? "text-emerald-400"
                          : lightStatus === "under"
                          ? "text-blue-400"
                          : "text-red-400"
                      }`}
                    >
                      {statusText}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-1 h-2 rounded-full overflow-hidden bg-zinc-800">
                    <div
                      className={`transition-opacity duration-300 bg-blue-500 rounded-l ${
                        lightStatus === "under" ? "opacity-100" : "opacity-20"
                      }`}
                    />
                    <div
                      className={`transition-opacity duration-300 bg-emerald-500 ${
                        lightStatus === "optimal" ? "opacity-100" : "opacity-20"
                      }`}
                    />
                    <div
                      className={`transition-opacity duration-300 bg-red-500 rounded-r ${
                        lightStatus === "over" ? "opacity-100" : "opacity-20"
                      }`}
                    />
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1 text-[11px] font-mono border-t border-zinc-900">
                    <span className="text-zinc-500 shrink-0">
                      เทียบสภาพแสง:
                    </span>
                    <span className="text-zinc-200 text-right truncate">
                      {sceneExample}
                    </span>
                  </div>
                </div>

                {/* 4 Output Metric Cards */}
                <div className="grid grid-cols-2 gap-3 mt-4">
                  <div className="p-3 sm:p-4 rounded-2xl bg-zinc-950 border border-zinc-800 text-center">
                    <span className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest block">
                      ระดับแสง (EV / Light Value)
                    </span>
                    <div className="text-xl sm:text-3xl font-black text-amber-400 mt-1 font-mono">
                      {evValue}
                    </div>
                  </div>

                  {calcMode === "find-light" ? (
                    <div className="p-3 sm:p-4 rounded-2xl bg-zinc-950 border border-zinc-800 text-center">
                      <span className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest block">
                        แสงตกกระทบ (Lux)
                      </span>
                      <div className="text-xl sm:text-3xl font-black text-emerald-400 mt-1 font-mono">
                        {luxValue}
                      </div>
                    </div>
                  ) : (
                    <div className="p-3 sm:p-4 rounded-2xl bg-zinc-950 border border-zinc-800 text-center">
                      <span className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest block">
                        รูรับแสงคำนวณได้ (F-Stop)
                      </span>
                      <div className="text-xl sm:text-3xl font-black text-emerald-400 mt-1 font-mono">
                        ƒ/{fStopValue}
                      </div>
                    </div>
                  )}

                  <div className="p-3 sm:p-4 rounded-2xl bg-zinc-950 border border-zinc-800 text-center">
                    <span className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest block">
                      แสงตกกระทบ (Foot-Candle)
                    </span>
                    <div className="text-lg sm:text-2xl font-bold text-white mt-1 font-mono">
                      {footCandlesValue}
                    </div>
                  </div>

                  <div className="p-3 sm:p-4 rounded-2xl bg-zinc-950 border border-zinc-800 text-center">
                    <span className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest block">
                      แสงสะท้อนวัตถุ (Luminance cd/m²)
                    </span>
                    <div className="text-lg sm:text-2xl font-bold text-teal-300 mt-1 font-mono">
                      {luminanceCdM2Value}
                    </div>
                  </div>
                </div>
              </div>

              {/* ND Filter reference guide */}
              <div className="p-3 sm:p-4 rounded-2xl bg-zinc-950 border border-zinc-800 text-xs font-mono text-zinc-400">
                <div className="flex justify-between items-center mb-2">
                  <span className="text-zinc-300 font-bold uppercase text-xs">
                    คำแนะนำการใช้ ND Filter:
                  </span>
                  <span className="text-[10px] text-amber-400">Target 180°</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center text-[10px]">
                  <div className="bg-zinc-900 p-1.5 rounded">
                    <div className="text-zinc-500">ND 0.3 (1 สต็อป)</div>
                    <div className="text-white font-bold">วันมีเมฆครึ้ม</div>
                  </div>
                  <div className="bg-zinc-900 p-1.5 rounded">
                    <div className="text-zinc-500">ND 0.9 (3 สต็อป)</div>
                    <div className="text-white font-bold">ในร่มโปร่ง</div>
                  </div>
                  <div className="bg-zinc-900 p-1.5 rounded">
                    <div className="text-zinc-500">ND 1.8 (6 สต็อป)</div>
                    <div className="text-white font-bold">แดดจ้ากลางแจ้ง</div>
                  </div>
                  <div className="bg-zinc-900 p-1.5 rounded">
                    <div className="text-zinc-500">ND 3.0 (10 สต็อป)</div>
                    <div className="text-white font-bold">แดดจัดริมทะเล</div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Section 3: Saved Shot History Table */}
          <div className="p-5 sm:p-7 rounded-3xl bg-zinc-900/60 border border-zinc-800/80 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-emerald-400" />
                <h2 className="text-sm font-mono uppercase font-bold text-zinc-200 tracking-wider">
                  3. ประวัติการบันทึกค่าแสง ({historyLogs.length} รายการ)
                </h2>
              </div>

              {historyLogs.length > 0 && (
                <button
                  type="button"
                  onClick={clearAllHistory}
                  className="text-xs text-red-400 hover:text-red-300 flex items-center gap-1 font-mono transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>ล้างประวัติ (Clear All)</span>
                </button>
              )}
            </div>

            {historyLogs.length === 0 ? (
              <div className="py-8 text-center text-zinc-500 text-xs font-mono">
                ยังไม่มีข้อมูลบันทึกค่าแสง กดปุ่ม &ldquo;บันทึกค่าแสง (Save
                Log)&rdquo; ด้านบนเพื่อเก็บค่าลงตาราง
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs font-mono">
                  <thead>
                    <tr className="border-b border-zinc-800 text-zinc-400">
                      <th className="pb-2.5">ชื่อรายการ</th>
                      <th className="pb-2.5">โหมด</th>
                      <th className="pb-2.5">F-Stop</th>
                      <th className="pb-2.5">Shutter</th>
                      <th className="pb-2.5">ISO</th>
                      <th className="pb-2.5">EV</th>
                      <th className="pb-2.5">Lux</th>
                      <th className="pb-2.5">FC</th>
                      <th className="pb-2.5">Luminance (cd/m²)</th>
                      <th className="pb-2.5 text-right">จัดการ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800">
                    {historyLogs.map((log) => (
                      <tr key={log.id} className="hover:bg-zinc-800/40">
                        <td className="py-2.5 text-zinc-200">
                          {editingId === log.id ? (
                            <div className="flex items-center gap-1">
                              <input
                                type="text"
                                value={editNameText}
                                onChange={(e) =>
                                  setEditNameText(e.target.value)
                                }
                                className="bg-zinc-950 border border-amber-400 rounded px-1.5 py-0.5 text-xs text-white"
                              />
                              <button
                                type="button"
                                onClick={() => saveRename(log.id)}
                                className="text-emerald-400 p-1"
                              >
                                <Check className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : (
                            <span className="font-semibold text-white">
                              {log.name}
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 text-zinc-400">{log.mode}</td>
                        <td className="py-2.5 text-amber-300">ƒ/{log.n}</td>
                        <td className="py-2.5 text-zinc-300">
                          {log.t}s
                          {log.shutterAngle && (
                            <span className="text-zinc-500 ml-1">
                              ({log.shutterAngle}°
                              {log.fps ? ` @${log.fps}p` : ""})
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 text-zinc-300">{log.s}</td>
                        <td className="py-2.5 text-emerald-400 font-bold">
                          {log.ev}
                        </td>
                        <td className="py-2.5 text-zinc-300">{log.lux} lx</td>
                        <td className="py-2.5 text-zinc-300">{log.fc} fc</td>
                        <td className="py-2.5 text-teal-300">{log.cd}</td>
                        <td className="py-2.5 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => startRename(log.id, log.name)}
                              className="text-zinc-500 hover:text-zinc-300"
                              title="แก้ไขชื่อรายการ"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteEntry(log.id)}
                              className="text-zinc-500 hover:text-red-400"
                              title="ลบรายการ"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
