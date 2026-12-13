"use client";

import ExposurePreviewMonitor from "@/components/ExposurePreviewMonitor";
import { MetricTile } from "@/components/ui/MetricTile";
import { NumericField } from "@/components/ui/NumericField";
import { SectionCard } from "@/components/ui/SectionCard";
import {
  computeExposure,
  formatAngle,
  formatShutterSpeed,
  INCIDENT_CONSTANT_C,
  parseFraction,
  resolveShutterSeconds,
  type CalcMode,
  type ShutterMode,
} from "@/lib/photometry";
import {
  Calculator,
  Check,
  Download,
  Edit2,
  Layers,
  Save,
  Sliders,
  Sun,
  Trash2,
} from "lucide-react";
import React, {
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";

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

export interface ExposureSyncSnapshot {
  lux: number;
  fc: number;
  shutterSeconds: number;
  fps: string;
  cct: string;
}

interface ExposureSectionProps {
  embedded?: boolean;
  snapshotRef?: React.MutableRefObject<ExposureSyncSnapshot>;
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

export default function ExposureSection({
  embedded = false,
  snapshotRef,
}: ExposureSectionProps) {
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
        fpsInput,
      ),
    [shutterMode, shutterSpeedInput, shutterAngleInput, fpsInput],
  );

  const derivedSpeedLabel = useMemo(
    () => formatShutterSpeed(shutterSeconds),
    [shutterSeconds],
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
        fpsInput,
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
    roundedEvInt,
    luxValue,
    footCandlesValue,
    fStopValue,
    luminanceCdM2Value,
    luminanceRoundedEvValue,
    luxNumeric,
    fcNumeric,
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
        isoInput,
      ),
    [calcMode, fStopInput, luxInput, shutterSeconds, isoInput],
  );

  // Publish latest snapshot into parent ref so sibling tabs can pull values on demand
  useEffect(() => {
    if (!snapshotRef) return;
    snapshotRef.current = {
      lux: luxNumeric,
      fc: fcNumeric,
      shutterSeconds,
      fps: fpsInput,
      cct: cctInput,
    };
  }, [snapshotRef, luxNumeric, fcNumeric, shutterSeconds, fpsInput, cctInput]);

  // Saved shot history (synchronized with localStorage)
  const historyLogs = useSyncExternalStore(
    subscribeHistoryLogs,
    getHistoryLogsSnapshot,
    getServerHistoryLogsSnapshot,
  );
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editNameText, setEditNameText] = useState<string>("");
  const [confirmClear, setConfirmClear] = useState<boolean>(false);
  const [justSaved, setJustSaved] = useState<boolean>(false);

  const saveToHistory = () => {
    const now = new Date();
    const defaultName = `ช็อต ${now.toLocaleDateString("th-TH", {
      day: "2-digit",
      month: "2-digit",
      year: "2-digit",
    })} ${now.toLocaleTimeString("th-TH", {
      hour: "2-digit",
      minute: "2-digit",
    })}`;

    const newEntry: LogEntry = {
      id: Date.now(),
      name: defaultName,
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
    setJustSaved(true);
    window.setTimeout(() => setJustSaved(false), 1800);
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
      item.id === id ? { ...item, name: editNameText.trim() || item.name } : item,
    );
    persistHistoryLogs(updated);
    setEditingId(null);
  };

  const clearAllHistory = () => {
    persistHistoryLogs([]);
    setConfirmClear(false);
  };

  const escapeCsvCell = (
    value: string | number | undefined,
    guardFormula = false
  ): string => {
    const raw = value === undefined || value === null ? "" : String(value);
    const safe =
      guardFormula && /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
    if (/[",\r\n]/.test(safe)) {
      return `"${safe.replace(/"/g, '""')}"`;
    }
    return safe;
  };

  const exportHistoryToCsv = () => {
    if (historyLogs.length === 0) return;

    const headers = [
      "Shot Name",
      "Mode",
      "F-Stop",
      "Shutter Speed",
      "Shutter Angle (deg)",
      "FPS",
      "ISO",
      "Kelvin (CCT)",
      "CRI",
      "EV (Light Value)",
      "Lux",
      "Foot-Candle (fc)",
      "Luminance (cd/m2)",
    ];

    const rows = historyLogs.map((log) =>
      [
        escapeCsvCell(log.name, true),
        escapeCsvCell(log.mode, true),
        escapeCsvCell(log.n),
        escapeCsvCell(log.t, true),
        escapeCsvCell(log.shutterAngle ?? ""),
        escapeCsvCell(log.fps ?? ""),
        escapeCsvCell(log.s),
        escapeCsvCell(log.kelvin),
        escapeCsvCell(log.cri),
        escapeCsvCell(log.ev),
        escapeCsvCell(log.lux),
        escapeCsvCell(log.fc),
        escapeCsvCell(log.cd),
      ].join(",")
    );

    // Prepend UTF-8 BOM so Thai characters open cleanly in Microsoft Excel
    const csvContent = `\uFEFF${[headers.join(","), ...rows].join("\r\n")}`;
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);

    const now = new Date();
    const dateStamp = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
    const link = document.createElement("a");
    link.href = url;
    link.download = `exposure-logs-${dateStamp}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const content = (
    <div className="space-y-6">
      {/* Calculation mode toggle */}
      <div className="flex justify-center">
        <div
          role="group"
          aria-label="โหมดการคำนวณ Exposure"
          className="w-full max-w-md p-1 rounded-xl bg-zinc-950 border border-white/[0.08] grid grid-cols-1 sm:grid-cols-2 gap-1"
        >
          <button
            type="button"
            aria-pressed={calcMode === "find-light"}
            onClick={() => setCalcMode("find-light")}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors text-center ${
              calcMode === "find-light"
                ? "bg-amber-400 text-zinc-950 shadow-sm"
                : "text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.04]"
            }`}
          >
            1. หาแสงที่ต้องใช้ (จาก F-Stop)
          </button>
          <button
            type="button"
            aria-pressed={calcMode === "find-aperture"}
            onClick={() => setCalcMode("find-aperture")}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors text-center ${
              calcMode === "find-aperture"
                ? "bg-emerald-400 text-zinc-950 shadow-sm"
                : "text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.04]"
            }`}
          >
            2. หารูรับแสง (จาก Lux)
          </button>
        </div>
      </div>

      {/* 2-column layout: Inputs & Live Preview Monitor */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left column: Inputs */}
        <SectionCard className="lg:col-span-6 space-y-5">
          <div className="flex items-center gap-2 pb-2.5 border-b border-white/[0.08]">
            <Sliders className="w-4 h-4 text-amber-400" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-zinc-100">
              1. เลือกโหมดและกรอกข้อมูล
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {calcMode === "find-light" ? (
              <NumericField
                wrapperClassName="sm:col-span-2"
                label="รูรับแสง (F-Stop)"
                accent="amber"
                unit="ƒ/"
                type="number"
                value={fStopInput}
                step="0.1"
                onChange={(e) => setFStopInput(e.target.value)}
              />
            ) : (
              <NumericField
                wrapperClassName="sm:col-span-2"
                label="แสงตกกระทบ (Illuminance)"
                accent="emerald"
                unit="lx"
                type="number"
                value={luxInput}
                step="10"
                onChange={(e) => setLuxInput(e.target.value)}
              />
            )}

            {/* Shutter Control Block: Shutter Speed / Shutter Angle Switch */}
            <div className="sm:col-span-2 p-4 rounded-xl bg-zinc-950/75 border border-white/[0.08] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-medium text-zinc-300">
                  {shutterMode === "speed"
                    ? "ความเร็วชัตเตอร์ (Shutter Speed)"
                    : "มุมชัตเตอร์ (Shutter Angle)"}
                </span>
                <div
                  role="group"
                  aria-label="สลับโหมดชัตเตอร์"
                  className="inline-flex p-0.5 rounded-lg bg-surface-2 border border-white/[0.08]"
                >
                  <button
                    type="button"
                    aria-pressed={shutterMode === "speed"}
                    onClick={() => handleShutterModeChange("speed")}
                    className={`px-2.5 py-1 rounded-md text-xs font-mono font-semibold transition-colors ${
                      shutterMode === "speed"
                        ? "bg-amber-400 text-zinc-950 shadow-sm"
                        : "text-zinc-400 hover:text-zinc-100"
                    }`}
                  >
                    Speed
                  </button>
                  <button
                    type="button"
                    aria-pressed={shutterMode === "angle"}
                    onClick={() => handleShutterModeChange("angle")}
                    className={`px-2.5 py-1 rounded-md text-xs font-mono font-semibold transition-colors ${
                      shutterMode === "angle"
                        ? "bg-emerald-400 text-zinc-950 shadow-sm"
                        : "text-zinc-400 hover:text-zinc-100"
                    }`}
                  >
                    Angle
                  </button>
                </div>
              </div>

              {shutterMode === "speed" ? (
                <div className="space-y-2">
                  <NumericField
                    label="ค่าความเร็วชัตเตอร์ (รองรับเศษส่วน เช่น 1/48, 1/50)"
                    accent="amber"
                    unit="s"
                    type="text"
                    value={shutterSpeedInput}
                    onChange={(e) => setShutterSpeedInput(e.target.value)}
                    placeholder="1/50"
                  />
                  <div className="flex items-center justify-between text-xs font-mono tabular-nums text-zinc-400">
                    <span>เทียบเท่ามุมชัตเตอร์</span>
                    <span className="text-zinc-200 font-medium">
                      ≈ {derivedAngleLabel} @{fpsInput || "--"}fps
                    </span>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <NumericField
                      label="มุมชัตเตอร์ (Angle)"
                      accent="emerald"
                      unit="°"
                      type="number"
                      value={shutterAngleInput}
                      min="1"
                      max="360"
                      step="0.1"
                      onChange={(e) => setShutterAngleInput(e.target.value)}
                      placeholder="180"
                    />
                    <NumericField
                      label="เฟรมเรต (FPS)"
                      unit="fps"
                      type="number"
                      value={fpsInput}
                      min="1"
                      step="1"
                      onChange={(e) => setFpsInput(e.target.value)}
                      placeholder="25"
                    />
                  </div>

                  <div className="flex items-center justify-between text-xs font-mono tabular-nums text-zinc-400">
                    <span>t = Angle / (360 × FPS)</span>
                    <span className="font-semibold text-emerald-300">
                      = {derivedSpeedLabel}s
                    </span>
                  </div>
                </div>
              )}
            </div>

            <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-3 gap-4">
              <NumericField
                label="ความไวแสง (ISO)"
                type="number"
                value={isoInput}
                step="50"
                onChange={(e) => setIsoInput(e.target.value)}
              />
              <NumericField
                label="อุณหภูมิสี (CCT)"
                unit="K"
                type="number"
                value={cctInput}
                step="100"
                onChange={(e) => setCctInput(e.target.value)}
              />
              <NumericField
                label="ความถูกต้องสี (CRI)"
                unit="Ra"
                type="number"
                value={criInput}
                max="100"
                step="1"
                onChange={(e) => setCriInput(e.target.value)}
              />
            </div>
          </div>
        </SectionCard>

        {/* Right column: Sticky Live Interactive Exposure Preview Monitor */}
        <div className="lg:col-span-6 lg:sticky lg:top-6">
          <ExposurePreviewMonitor
            fStop={
              calcMode === "find-light"
                ? parseFloat(fStopInput)
                : parseFloat(fStopValue)
            }
            shutterSeconds={shutterSeconds}
            shutterLabel={
              shutterMode === "speed"
                ? `${shutterSpeedInput || "--"}s`
                : `${shutterAngleInput || "--"}° (${derivedSpeedLabel}s)`
            }
            iso={parseFloat(isoInput)}
            cctKelvin={parseFloat(cctInput)}
            cri={parseFloat(criInput)}
            requiredLux={luxNumeric}
          />
        </div>
      </div>

      {/* Section 2: Photometric Outputs */}
      <SectionCard className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-white/[0.08]">
          <div className="flex items-center gap-2">
            <Sun className="w-4 h-4 text-amber-400" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-zinc-100">
              2. ผลลัพธ์ทางฟิสิกส์
            </h2>
          </div>
          <button
            type="button"
            onClick={saveToHistory}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold text-zinc-950 bg-amber-400 hover:bg-amber-300 transition-colors shadow-sm"
          >
            {justSaved ? (
              <>
                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                <span>บันทึกแล้ว</span>
              </>
            ) : (
              <>
                <Save className="w-3.5 h-3.5" aria-hidden="true" />
                <span>บันทึกค่าแสง (Save Log)</span>
              </>
            )}
          </button>
        </div>

        {/* Exposure level bar & EV 0-17 scene reference */}
        <div
          role="status"
          aria-live="polite"
          className="p-4 rounded-xl bg-zinc-950/90 border border-white/[0.08] space-y-2.5"
        >
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="text-zinc-400 font-medium">การประเมินระดับแสง</span>
            <span
              className={`font-semibold font-mono uppercase text-right ${
                lightStatus === "optimal"
                  ? "text-emerald-300"
                  : lightStatus === "under"
                    ? "text-sky-300"
                    : "text-red-300"
              }`}
            >
              {statusText}
            </span>
          </div>

          <div
            aria-hidden="true"
            className="grid grid-cols-3 gap-1 h-2 rounded-full overflow-hidden bg-zinc-800"
          >
            <div
              className={`transition-opacity duration-200 bg-sky-500 rounded-l ${
                lightStatus === "under" ? "opacity-100" : "opacity-20"
              }`}
            />
            <div
              className={`transition-opacity duration-200 bg-emerald-500 ${
                lightStatus === "optimal" ? "opacity-100" : "opacity-20"
              }`}
            />
            <div
              className={`transition-opacity duration-200 bg-red-500 rounded-r ${
                lightStatus === "over" ? "opacity-100" : "opacity-20"
              }`}
            />
          </div>

          <div className="flex items-center justify-between gap-2 pt-1.5 text-xs border-t border-white/[0.06]">
            <span className="text-zinc-400 shrink-0">เทียบสภาพแสง:</span>
            <span className="text-zinc-200 text-right truncate font-medium">
              {sceneExample}
            </span>
          </div>
        </div>

        {/* 4 Output Metric Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <MetricTile
            label="ระดับแสง (EV / Light Value)"
            value={evValue}
            valueClassName="text-amber-300"
          />

          {calcMode === "find-light" ? (
            <MetricTile
              label="แสงตกกระทบ (Lux)"
              value={luxValue}
              valueClassName="text-emerald-300"
            />
          ) : (
            <MetricTile
              label="รูรับแสงคำนวณได้ (F-Stop)"
              value={`ƒ/${fStopValue}`}
              valueClassName="text-emerald-300"
            />
          )}

          <MetricTile
            label="แสงตกกระทบ (Foot-Candle)"
            value={footCandlesValue}
            valueClassName="text-zinc-100"
          />

          <MetricTile
            label="แสงสะท้อนวัตถุ (cd/m²)"
            value={luminanceCdM2Value}
            valueClassName="text-teal-300"
            subtext={
              roundedEvInt !== null
                ? `ปัด EV=${roundedEvInt} → ${luminanceRoundedEvValue}`
                : undefined
            }
          />
        </div>
      </SectionCard>

      {/* Section 3: Saved Shot History Table */}
      <SectionCard className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-emerald-400" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-zinc-100">
              3. ประวัติการบันทึกค่าแสง{" "}
              <span className="font-mono tabular-nums text-zinc-400 font-normal">
                ({historyLogs.length} รายการ)
              </span>
            </h2>
          </div>

          {historyLogs.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={exportHistoryToCsv}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-emerald-300 bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 transition-colors"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Export CSV</span>
              </button>

              {confirmClear ? (
                <div className="inline-flex items-center gap-2 rounded-lg border border-red-500/40 bg-red-950/60 px-2.5 py-1.5 text-xs">
                  <span className="text-red-200">ยืนยันล้างทั้งหมด?</span>
                  <button
                    type="button"
                    onClick={clearAllHistory}
                    className="font-semibold text-red-300 hover:text-red-200"
                  >
                    ลบเลย
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClear(false)}
                    className="text-zinc-400 hover:text-zinc-200"
                  >
                    ยกเลิก
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmClear(true)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs text-zinc-400 hover:text-red-300 hover:bg-red-500/10 transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>ล้างประวัติ</span>
                </button>
              )}
            </div>
          )}
        </div>

        {historyLogs.length === 0 ? (
          <div className="py-10 px-4 rounded-xl border border-dashed border-white/[0.1] bg-zinc-950/40 text-center space-y-3">
            <div className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-surface-3 border border-white/[0.08] text-zinc-400">
              <Layers className="w-4 h-4" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <p className="text-sm font-medium text-zinc-200">
                ยังไม่มีประวัติการบันทึกค่าแสง
              </p>
              <p className="text-xs text-zinc-400">
                บันทึกค่าแสงแต่ละช็อตไว้เปรียบเทียบหรือส่งออกเป็น CSV สำหรับทีมกล้องและไฟ
              </p>
            </div>
            <button
              type="button"
              onClick={saveToHistory}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold text-zinc-950 bg-amber-400 hover:bg-amber-300 transition-colors"
            >
              <Save className="w-3.5 h-3.5" aria-hidden="true" />
              <span>บันทึกค่าแสงปัจจุบัน</span>
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-white/[0.08] text-zinc-400 font-medium">
                  <th className="pb-2.5 pr-3">ชื่อรายการ</th>
                  <th className="pb-2.5 pr-3">โหมด</th>
                  <th className="pb-2.5 pr-3">F-Stop</th>
                  <th className="pb-2.5 pr-3">Shutter</th>
                  <th className="pb-2.5 pr-3">ISO</th>
                  <th className="pb-2.5 pr-3">EV</th>
                  <th className="pb-2.5 pr-3">Lux</th>
                  <th className="pb-2.5 pr-3">FC</th>
                  <th className="pb-2.5 pr-3">Luminance (cd/m²)</th>
                  <th className="pb-2.5 text-right">จัดการ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06] font-mono tabular-nums">
                {historyLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-white/[0.03] transition-colors">
                    <td className="py-2.5 pr-3 font-sans text-zinc-200">
                      {editingId === log.id ? (
                        <div className="flex items-center gap-1.5">
                          <input
                            type="text"
                            aria-label="แก้ไขชื่อรายการบันทึกค่าแสง"
                            autoFocus
                            value={editNameText}
                            onChange={(e) => setEditNameText(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") saveRename(log.id);
                              if (e.key === "Escape") setEditingId(null);
                            }}
                            className="bg-zinc-950 border border-amber-400 rounded-md px-2 py-1 text-xs text-white focus:outline-none focus:ring-2 focus:ring-amber-400/30"
                          />
                          <button
                            type="button"
                            onClick={() => saveRename(log.id)}
                            aria-label="บันทึกชื่อใหม่"
                            className="inline-flex items-center justify-center w-7 h-7 rounded-md text-emerald-300 hover:bg-emerald-500/15 transition-colors"
                          >
                            <Check className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      ) : (
                        <span className="font-medium text-white">
                          {log.name}
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 pr-3 font-sans text-zinc-400">{log.mode}</td>
                    <td className="py-2.5 pr-3 text-amber-300">ƒ/{log.n}</td>
                    <td className="py-2.5 pr-3 text-zinc-200">
                      {log.t}s
                      {log.shutterAngle && (
                        <span className="text-zinc-400 ml-1">
                          ({log.shutterAngle}°{log.fps ? ` @${log.fps}p` : ""})
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 pr-3 text-zinc-200">{log.s}</td>
                    <td className="py-2.5 pr-3 text-emerald-300 font-semibold">
                      {log.ev}
                    </td>
                    <td className="py-2.5 pr-3 text-zinc-200">{log.lux} lx</td>
                    <td className="py-2.5 pr-3 text-zinc-200">{log.fc} fc</td>
                    <td className="py-2.5 pr-3 text-teal-300">{log.cd}</td>
                    <td className="py-2.5 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => startRename(log.id, log.name)}
                          aria-label={`แก้ไขชื่อรายการ ${log.name}`}
                          title="แก้ไขชื่อรายการ"
                          className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.06] transition-colors"
                        >
                          <Edit2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteEntry(log.id)}
                          aria-label={`ลบรายการ ${log.name}`}
                          title="ลบรายการ"
                          className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-zinc-400 hover:text-red-300 hover:bg-red-500/10 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </SectionCard>
    </div>
  );

  if (embedded) {
    return content;
  }

  return (
    <section id="calculator-suite" className="py-10 sm:py-16 relative">
      <div className="absolute top-1/3 left-1/4 w-[600px] h-[600px] bg-amber-500/[0.05] rounded-full blur-[180px] pointer-events-none" />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-3xl mx-auto mb-10 sm:mb-14">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-zinc-900 border border-zinc-800 text-amber-400 text-xs font-semibold tracking-wider uppercase mb-4">
            <Calculator className="w-3.5 h-3.5" />
            <span>Exposure Suite Pro • Incident C={INCIDENT_CONSTANT_C}</span>
          </div>
          <h1 className="text-3xl sm:text-5xl font-extrabold text-white tracking-tight leading-tight">
            คำนวณแสง รูรับแสง และชัตเตอร์
          </h1>
        </div>
        <div className="p-5 sm:p-10 rounded-[2.5rem] bg-zinc-950/80 border border-zinc-800 shadow-2xl">
          {content}
        </div>
      </div>
    </section>
  );
}
