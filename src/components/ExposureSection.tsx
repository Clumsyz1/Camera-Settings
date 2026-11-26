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

const STORAGE_KEY = "clumsyz_v32_logs";
const EMPTY_LOGS: LogEntry[] = [];
const logListeners = new Set<() => void>();
let cachedRawLogs: string | null = null;
let cachedParsedLogs: LogEntry[] = EMPTY_LOGS;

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
    cachedParsedLogs = Array.isArray(parsed) ? (parsed as LogEntry[]) : EMPTY_LOGS;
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

type ShutterMode = "speed" | "angle";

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
  inputT: string,
  inputAngle: string,
  inputFps: string
): number {
  if (shutterMode === "speed") {
    return parseFraction(inputT);
  }
  const angle = parseFloat(inputAngle);
  const fps = parseFloat(inputFps);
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
  outEV: string;
  outLux: string;
  outFC: string;
  outN: string;
  outLuminance: string;
  lightStatus: "under" | "optimal" | "over";
  statusText: string;
}

function computeExposure(
  isForwardMode: boolean,
  inputN: string,
  inputLux: string,
  t_shutter: number,
  inputS: string
): ExposureResult {
  const emptyResult: ExposureResult = {
    outEV: "--",
    outLux: "--",
    outFC: "--",
    outN: "--",
    outLuminance: "--",
    lightStatus: "optimal",
    statusText: "🟢 ระดับแสงปลอดภัย (Optimal Studio Exposure)",
  };

  const S_iso = parseFloat(inputS);

  if (
    !Number.isFinite(t_shutter) ||
    !Number.isFinite(S_iso) ||
    t_shutter <= 0 ||
    S_iso <= 0
  ) {
    return emptyResult;
  }

  let calculatedN = 0;
  let calculatedLux = 0;
  let calculatedFC = 0;
  let ev_final = 0;

  if (isForwardMode) {
    const n_aperture = parseFloat(inputN);
    if (!Number.isFinite(n_aperture) || n_aperture <= 0) return emptyResult;

    calculatedN = n_aperture;
    const insideLog = Math.pow(n_aperture, 2) / t_shutter;
    ev_final = 3.322 * Math.log10(insideLog);

    calculatedFC = (25 * Math.pow(n_aperture, 2)) / (t_shutter * S_iso);
    calculatedLux = calculatedFC * 10.76;
  } else {
    const luxVal = parseFloat(inputLux);
    if (!Number.isFinite(luxVal) || luxVal <= 0) return emptyResult;

    calculatedLux = luxVal;
    calculatedN = Math.sqrt((luxVal * t_shutter * S_iso) / 269);
    calculatedFC = luxVal / 10.76;

    const insideLog = Math.pow(calculatedN, 2) / t_shutter;
    ev_final = 3.322 * Math.log10(insideLog);
  }

  const K_constant = 12.5;
  const L_luminance = (Math.pow(2, ev_final) * K_constant) / S_iso;

  let lightStatus: "under" | "optimal" | "over" = "optimal";
  let statusText = "🟢 ระดับแสงปลอดภัย (Optimal Studio Exposure)";
  if (ev_final < 5.0) {
    lightStatus = "under";
    statusText = "🔵 สภาพแสงสลัว (Low Light / Under Exposure)";
  } else if (ev_final > 13.0) {
    lightStatus = "over";
    statusText = "🔴 แสงจ้าเกินไป (Harsh Over Exposure)";
  }

  return {
    outEV: ev_final.toFixed(2),
    outLux: calculatedLux.toFixed(2),
    outFC: calculatedFC.toFixed(2),
    outN: calculatedN.toFixed(2),
    outLuminance: L_luminance.toFixed(2),
    lightStatus,
    statusText,
  };
}

export default function ExposureSection() {
  // Mode: true = calculate Illuminance from F-Stop, false = calculate F-Stop from Lux
  const [isForwardMode, setIsForwardMode] = useState<boolean>(true);
  const [shutterMode, setShutterMode] = useState<ShutterMode>("speed");

  // Input parameters
  const [inputN, setInputN] = useState<string>("1.4");
  const [inputLux, setInputLux] = useState<string>("500");
  const [inputT, setInputT] = useState<string>("1/50");
  const [inputAngle, setInputAngle] = useState<string>("180");
  const [inputFps, setInputFps] = useState<string>("25");
  const [inputS, setInputS] = useState<string>("100");
  const [inputCRI, setInputCRI] = useState<string>("96");
  const [inputCCT, setInputCCT] = useState<string>("5600");

  // Derived shutter time and display equivalents
  const resolvedShutterSeconds = useMemo(
    () => resolveShutterSeconds(shutterMode, inputT, inputAngle, inputFps),
    [shutterMode, inputT, inputAngle, inputFps]
  );

  const derivedSpeedLabel = useMemo(
    () => formatShutterSpeed(resolvedShutterSeconds),
    [resolvedShutterSeconds]
  );

  const derivedAngleLabel = useMemo(() => {
    const fps = parseFloat(inputFps);
    if (
      !Number.isFinite(resolvedShutterSeconds) ||
      resolvedShutterSeconds <= 0 ||
      !Number.isFinite(fps) ||
      fps <= 0
    ) {
      return "--";
    }
    const angle = resolvedShutterSeconds * fps * 360;
    return angle <= 360 ? `${formatAngle(angle)}°` : "> 360°";
  }, [resolvedShutterSeconds, inputFps]);

  const handleShutterModeChange = (nextMode: ShutterMode) => {
    if (nextMode === shutterMode) return;
    if (nextMode === "angle") {
      const t = parseFraction(inputT);
      const fps = parseFloat(inputFps);
      if (Number.isFinite(t) && t > 0 && Number.isFinite(fps) && fps > 0) {
        const syncedAngle = t * fps * 360;
        if (syncedAngle > 0 && syncedAngle <= 360) {
          setInputAngle(formatAngle(syncedAngle));
        }
      }
    } else {
      const t = resolveShutterSeconds("angle", inputT, inputAngle, inputFps);
      if (Number.isFinite(t) && t > 0) {
        setInputT(formatShutterSpeed(t));
      }
    }
    setShutterMode(nextMode);
  };

  // Derived photometric outputs
  const { outEV, outLux, outFC, outN, outLuminance, lightStatus, statusText } =
    useMemo(
      () =>
        computeExposure(
          isForwardMode,
          inputN,
          inputLux,
          resolvedShutterSeconds,
          inputS
        ),
      [isForwardMode, inputN, inputLux, resolvedShutterSeconds, inputS]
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
      mode: isForwardMode ? "หาความสว่าง" : "หารูรับแสง",
      n: isForwardMode ? inputN : outN,
      t: shutterMode === "speed" ? inputT : derivedSpeedLabel,
      shutterAngle: shutterMode === "angle" ? inputAngle : undefined,
      fps: shutterMode === "angle" ? inputFps : undefined,
      s: parseFloat(inputS),
      cri: inputCRI || "-",
      kelvin: inputCCT || "-",
      ev: outEV,
      lux: outLux,
      fc: outFC,
      cd: outLuminance,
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
            <span>Exposure Suite Pro</span>
          </div>

          <h1 className="text-3xl sm:text-5xl font-extrabold text-white tracking-tight leading-tight">
            คำนวณแสง รูรับแสง และชัตเตอร์ <br />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-amber-400 via-amber-200 to-amber-400">
              ตามหลักฟิสิกส์การถ่ายทำ
            </span>
          </h1>

          <p className="mt-4 text-base sm:text-lg text-zinc-400 leading-relaxed">
            คำนวณความสว่างแสง LUX, Foot-Candles, ค่าชดเชยแสง EV, รูรับแสง F-Stop และความสว่างพื้นผิว cd/m²
          </p>
        </div>

        {/* แผงเครื่องคำนวณหลักบนหน้าแรก */}
        <div className="p-5 sm:p-10 rounded-[2.5rem] bg-zinc-950/80 border border-zinc-800 shadow-2xl space-y-8">
          
          {/* แถบสวิตช์โหมด */}
          <div className="flex justify-center">
            <div className="w-full max-w-md p-1 sm:p-1.5 rounded-2xl bg-zinc-900 border border-zinc-800 grid grid-cols-1 sm:grid-cols-2 gap-1">
              <button
                onClick={() => setIsForwardMode(true)}
                className={`px-4 sm:px-5 py-2.5 rounded-xl text-xs font-bold transition-all text-center ${
                  isForwardMode
                    ? "bg-amber-400 text-black shadow-md"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                1. หาความสว่าง (กรอก F-Stop)
              </button>
              <button
                onClick={() => setIsForwardMode(false)}
                className={`px-4 sm:px-5 py-2.5 rounded-xl text-xs font-bold transition-all text-center ${
                  !isForwardMode
                    ? "bg-emerald-400 text-black shadow-md"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                2. หารูรับแสง (กรอก LUX)
              </button>
            </div>
          </div>

          {/* กริดแบ่งสองฝั่ง: 1. กรอกข้อมูล & 2. ผลลัพธ์ทางฟิสิกส์ */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            
            {/* ฝั่งซ้าย: กรอกข้อมูล */}
            <div className="lg:col-span-6 p-5 sm:p-7 rounded-3xl bg-zinc-900/60 border border-zinc-800/80 space-y-5">
              <div className="flex items-center gap-2 pb-2 border-b border-zinc-800">
                <Sliders className="w-4 h-4 text-amber-400" />
                <h3 className="text-sm font-mono uppercase font-bold text-zinc-200 tracking-wider">
                  1. เลือกโหมดและกรอกข้อมูล
                </h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {isForwardMode ? (
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-mono text-amber-400 font-bold uppercase tracking-wider mb-1.5">
                      รูรับแสง (F-Stop)
                    </label>
                    <input
                      type="number"
                      value={inputN}
                      step="0.1"
                      onChange={(e) => setInputN(e.target.value)}
                      className="w-full bg-zinc-950 border border-zinc-700/80 focus:border-amber-400 rounded-xl px-4 py-3 text-base font-bold text-white outline-none"
                    />
                  </div>
                ) : (
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-mono text-emerald-400 font-bold uppercase tracking-wider mb-1.5">
                      ความสว่างแสงตกกระทบ (Illuminance) Lux
                    </label>
                    <input
                      type="number"
                      value={inputLux}
                      step="10"
                      onChange={(e) => setInputLux(e.target.value)}
                      className="w-full bg-zinc-950 border border-zinc-700/80 focus:border-emerald-400 rounded-xl px-4 py-3 text-base font-bold text-white outline-none"
                    />
                  </div>
                )}

                {/* Shutter Control Block: Speed Shutter / Shutter Angle Switch */}
                <div className="sm:col-span-2 p-3.5 rounded-2xl bg-zinc-950/60 border border-zinc-800/90 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="text-[11px] font-mono text-zinc-300 font-bold uppercase tracking-wider">
                      {shutterMode === "speed"
                        ? "ความเร็วชัตเตอร์ (Speed Shutter)"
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
                        Speed Shutter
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
                        value={inputT}
                        onChange={(e) => setInputT(e.target.value)}
                        className="w-full bg-zinc-950 border border-zinc-700/80 focus:border-amber-400 rounded-xl px-4 py-3 text-base font-bold text-white outline-none font-mono"
                        placeholder="1/50"
                      />
                      <div className="flex items-center justify-between text-[11px] font-mono text-zinc-500">
                        <span>รองรับเศษส่วน เช่น 1/48, 1/50, 1/120</span>
                        <span className="text-zinc-400">
                          ≈ {derivedAngleLabel} @{inputFps || "--"}fps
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
                            value={inputAngle}
                            min="1"
                            max="360"
                            step="0.1"
                            onChange={(e) => setInputAngle(e.target.value)}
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
                            value={inputFps}
                            min="1"
                            step="1"
                            onChange={(e) => setInputFps(e.target.value)}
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
                      value={inputS}
                      step="50"
                      onChange={(e) => setInputS(e.target.value)}
                      className="w-full bg-zinc-950 border border-zinc-700/80 focus:border-amber-400 rounded-xl px-4 py-3 text-base font-bold text-white outline-none font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-mono text-zinc-400 font-bold uppercase tracking-wider mb-1.5">
                      อุณหภูมิสี (Kelvin CCT)
                    </label>
                    <input
                      type="number"
                      value={inputCCT}
                      step="100"
                      onChange={(e) => setInputCCT(e.target.value)}
                      className="w-full bg-zinc-950 border border-zinc-700/80 focus:border-amber-400 rounded-xl px-4 py-3 text-base font-bold text-white outline-none font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-mono text-zinc-400 font-bold uppercase tracking-wider mb-1.5">
                      ความถูกต้องสี (CRI Ra)
                    </label>
                    <input
                      type="number"
                      value={inputCRI}
                      max="100"
                      step="1"
                      onChange={(e) => setInputCRI(e.target.value)}
                      className="w-full bg-zinc-950 border border-zinc-700/80 focus:border-amber-400 rounded-xl px-4 py-3 text-base font-bold text-white outline-none font-mono"
                    />
                  </div>
                </div>
              </div>

              {/* ปุ่มพรีเซ็ต */}
              <div className="pt-2">
                <span className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest block mb-2">
                  พรีเซ็ตสตูดิโอยอดนิยม:
                </span>
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => {
                      setInputT("1/48");
                      setInputFps("24");
                      setInputAngle("180");
                      setInputS("800");
                      setInputCCT("5600");
                      setInputN("1.8");
                    }}
                    className="text-xs px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 border border-zinc-700"
                  >
                    Apple Log (24p ISO 800)
                  </button>
                  <button
                    onClick={() => {
                      setInputT("1/50");
                      setInputFps("25");
                      setInputAngle("180");
                      setInputS("100");
                      setInputCCT("3200");
                      setInputN("2.8");
                    }}
                    className="text-xs px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 border border-zinc-700"
                  >
                    สตูดิโอ (25p ทังสเตน)
                  </button>
                  <button
                    onClick={() => {
                      setInputT("1/120");
                      setInputFps("60");
                      setInputAngle("180");
                      setInputS("400");
                      setInputCCT("6500");
                      setInputN("2.0");
                    }}
                    className="text-xs px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 border border-zinc-700"
                  >
                    สโลว์โมชั่น (60p 1/120)
                  </button>
                </div>
              </div>

            </div>

            {/* ฝั่งขวา: 2. ผลลัพธ์ทางฟิสิกส์ */}
            <div className="lg:col-span-6 p-5 sm:p-7 rounded-3xl bg-zinc-900/60 border border-zinc-800/80 flex flex-col justify-between space-y-6">
              <div>
                <div className="flex items-center justify-between pb-2 border-b border-zinc-800">
                  <div className="flex items-center gap-2">
                    <Sun className="w-4 h-4 text-amber-400" />
                    <h3 className="text-sm font-mono uppercase font-bold text-zinc-200 tracking-wider">
                      2. ผลลัพธ์ทางฟิสิกส์
                    </h3>
                  </div>
                  <button
                    onClick={saveToHistory}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-black bg-amber-400 hover:bg-amber-300 transition-colors shadow-sm"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>บันทึกค่าแสง (Save Log)</span>
                  </button>
                </div>

                {/* แถบระดับแสง */}
                <div className="mt-5 p-3.5 sm:p-4 rounded-2xl bg-zinc-950 border border-zinc-800">
                  <div className="flex items-center justify-between text-xs font-mono mb-2">
                    <span className="text-zinc-400">การประเมินระดับแสง</span>
                    <span
                      className={`font-bold uppercase text-[11px] sm:text-xs ${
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
                </div>

                {/* 4 กล่องตัวเลข */}
                <div className="grid grid-cols-2 gap-3 mt-4">
                  <div className="p-3 sm:p-4 rounded-2xl bg-zinc-950 border border-zinc-800 text-center">
                    <span className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest block">
                      ค่าชดเชยแสง (EV)
                    </span>
                    <div className="text-xl sm:text-3xl font-black text-amber-400 mt-1 font-mono">
                      {outEV}
                    </div>
                  </div>

                  {isForwardMode ? (
                    <div className="p-3 sm:p-4 rounded-2xl bg-zinc-950 border border-zinc-800 text-center">
                      <span className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest block">
                        ความสว่าง (LUX)
                      </span>
                      <div className="text-xl sm:text-3xl font-black text-emerald-400 mt-1 font-mono">
                        {outLux}
                      </div>
                    </div>
                  ) : (
                    <div className="p-3 sm:p-4 rounded-2xl bg-zinc-950 border border-zinc-800 text-center">
                      <span className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest block">
                        รูรับแสงคำนวณได้ (F-Stop)
                      </span>
                      <div className="text-xl sm:text-3xl font-black text-emerald-400 mt-1 font-mono">
                        ƒ/{outN}
                      </div>
                    </div>
                  )}

                  <div className="p-3 sm:p-4 rounded-2xl bg-zinc-950 border border-zinc-800 text-center">
                    <span className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest block">
                      ความสว่าง (Foot-Candle) FC
                    </span>
                    <div className="text-lg sm:text-2xl font-bold text-white mt-1 font-mono">
                      {outFC}
                    </div>
                  </div>

                  <div className="p-3 sm:p-4 rounded-2xl bg-zinc-950 border border-zinc-800 text-center">
                    <span className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest block">
                      ความสว่างพื้นผิว (cd/m²)
                    </span>
                    <div className="text-lg sm:text-2xl font-bold text-teal-300 mt-1 font-mono">
                      {outLuminance}
                    </div>
                  </div>
                </div>

              </div>

              {/* คำแนะนำ ND Filter */}
              <div className="p-3 sm:p-4 rounded-2xl bg-zinc-950 border border-zinc-800 text-xs font-mono text-zinc-400">
                <div className="flex justify-between items-center mb-2">
                  <span className="text-zinc-300 font-bold uppercase text-xs">คำแนะนำการใช้ ND Filter:</span>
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

          {/* ส่วนที่ 3: ตารางประวัติ */}
          <div className="p-5 sm:p-7 rounded-3xl bg-zinc-900/60 border border-zinc-800/80 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-emerald-400" />
                <h3 className="text-sm font-mono uppercase font-bold text-zinc-200 tracking-wider">
                  3. ประวัติการบันทึกค่าแสง ({historyLogs.length} รายการ)
                </h3>
              </div>

              {historyLogs.length > 0 && (
                <button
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
                ยังไม่มีข้อมูลบันทึกค่าแสง กดปุ่ม &ldquo;บันทึกค่าแสง (Save Log)&rdquo; ด้านบนเพื่อเก็บค่าลงตาราง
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
                      <th className="pb-2.5">LUX</th>
                      <th className="pb-2.5">FC</th>
                      <th className="pb-2.5">L (cd/m²)</th>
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
                                onChange={(e) => setEditNameText(e.target.value)}
                                className="bg-zinc-950 border border-amber-400 rounded px-1.5 py-0.5 text-xs text-white"
                              />
                              <button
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
                              ({log.shutterAngle}°{log.fps ? ` @${log.fps}p` : ""})
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 text-zinc-300">{log.s}</td>
                        <td className="py-2.5 text-emerald-400 font-bold">{log.ev}</td>
                        <td className="py-2.5 text-zinc-300">{log.lux} lx</td>
                        <td className="py-2.5 text-zinc-300">{log.fc} fc</td>
                        <td className="py-2.5 text-teal-300">{log.cd}</td>
                        <td className="py-2.5 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              onClick={() => startRename(log.id, log.name)}
                              className="text-zinc-500 hover:text-zinc-300"
                              title="แก้ไขชื่อรายการ"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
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
