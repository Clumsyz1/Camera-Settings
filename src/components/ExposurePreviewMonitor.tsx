"use client";

import { kelvinToHex } from "@/lib/color";
import { INCIDENT_CONSTANT_C } from "@/lib/photometry";
import { Lock } from "lucide-react";
import { useMemo, useState } from "react";

export interface ExposurePreviewMonitorProps {
  fStop: number;
  shutterSeconds: number;
  shutterLabel: string;
  iso: number;
  cctKelvin: number;
  cri: number;
  requiredLux: number;
}

const SCENE_LUX_PRESETS = [
  { label: "80 lx (สลัว)", value: 80 },
  { label: "320 lx (สตูดิโอ)", value: 320 },
  { label: "1,280 lx (สว่าง)", value: 1280 },
  { label: "5,120 lx (แดดเย็น)", value: 5120 },
] as const;

const HISTOGRAM_BINS = 64;
const HISTOGRAM_WIDTH = 360;
const HISTOGRAM_HEIGHT = 76;

function clamp(val: number, min: number, max: number): number {
  return Math.min(Math.max(val, min), max);
}

// O(1) fixed-bin Gaussian mixture histogram representing shadows (window), midtones (desk/subject), and highlights (lamp)
function buildHistogramPath(deltaEV: number): {
  areaPath: string;
  linePath: string;
  shadowClip: boolean;
  highlightClip: boolean;
} {
  const shift = deltaEV * 0.135;
  const peaks = [
    { center: 0.24 + shift, sigma: 0.085, weight: 0.42 }, // Night window & dark wall
    { center: 0.5 + shift, sigma: 0.105, weight: 0.95 }, // Subject face, cap, desk
    { center: 0.74 + shift, sigma: 0.075, weight: 0.46 }, // Desk lamp & bright spill
  ];

  const values: number[] = new Array<number>(HISTOGRAM_BINS).fill(0);

  for (let i = 0; i < HISTOGRAM_BINS; i++) {
    const x = i / (HISTOGRAM_BINS - 1);
    let y = 0;
    for (const p of peaks) {
      const diff = x - p.center;
      y += p.weight * Math.exp(-(diff * diff) / (2 * p.sigma * p.sigma));
    }
    values[i] = y;
  }

  // Accumulate clipped energy on left/right borders when severely under/overexposed
  const shadowClip = deltaEV < -1.8;
  const highlightClip = deltaEV > 1.5;
  if (shadowClip) {
    const clipBoost = clamp((-deltaEV - 1.5) * 0.35, 0, 0.95);
    values[0] = Math.min(1.15, values[0] + clipBoost);
    values[1] = Math.min(1.0, values[1] + clipBoost * 0.55);
  }
  if (highlightClip) {
    const clipBoost = clamp((deltaEV - 1.3) * 0.38, 0, 0.95);
    values[HISTOGRAM_BINS - 1] = Math.min(
      1.15,
      values[HISTOGRAM_BINS - 1] + clipBoost,
    );
    values[HISTOGRAM_BINS - 2] = Math.min(
      1.0,
      values[HISTOGRAM_BINS - 2] + clipBoost * 0.55,
    );
  }

  const maxVal = Math.max(1, ...values);
  const points = values.map((v, i) => {
    const px = (i / (HISTOGRAM_BINS - 1)) * HISTOGRAM_WIDTH;
    const py = HISTOGRAM_HEIGHT - (v / maxVal) * (HISTOGRAM_HEIGHT - 8);
    return { x: px, y: py };
  });

  // Smooth quadratic polyline
  let linePath = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 1; i < points.length - 1; i++) {
    const midX = (points[i].x + points[i + 1].x) / 2;
    const midY = (points[i].y + points[i + 1].y) / 2;
    linePath += ` Q ${points[i].x.toFixed(1)} ${points[i].y.toFixed(1)} ${midX.toFixed(1)} ${midY.toFixed(1)}`;
  }
  const last = points[points.length - 1];
  linePath += ` L ${last.x.toFixed(1)} ${last.y.toFixed(1)}`;

  const areaPath = `${linePath} L ${HISTOGRAM_WIDTH} ${HISTOGRAM_HEIGHT} L 0 ${HISTOGRAM_HEIGHT} Z`;

  return { areaPath, linePath, shadowClip, highlightClip };
}

export default function ExposurePreviewMonitor({
  fStop,
  shutterSeconds,
  shutterLabel,
  iso,
  cctKelvin,
  cri,
  requiredLux,
}: ExposurePreviewMonitorProps) {
  // Ambient scene illuminance in Lux (user can adjust or lock to 0 EV)
  const [sceneLux, setSceneLux] = useState<number>(320);
  const [lutPreview, setLutPreview] = useState<boolean>(true);

  const validCamera =
    Number.isFinite(fStop) &&
    fStop > 0 &&
    Number.isFinite(shutterSeconds) &&
    shutterSeconds > 0 &&
    Number.isFinite(iso) &&
    iso > 0;

  const cameraTargetLux = useMemo(() => {
    if (Number.isFinite(requiredLux) && requiredLux > 0) return requiredLux;
    if (!validCamera) return 320;
    return (INCIDENT_CONSTANT_C * fStop * fStop) / (shutterSeconds * iso);
  }, [requiredLux, validCamera, fStop, shutterSeconds, iso]);

  // Exposure difference (stops): positive = brighter / overexposed, negative = darker / underexposed
  const deltaEV = useMemo(() => {
    if (!Number.isFinite(cameraTargetLux) || cameraTargetLux <= 0) return 0;
    return Math.log2(sceneLux / cameraTargetLux);
  }, [sceneLux, cameraTargetLux]);

  const safeKelvin =
    Number.isFinite(cctKelvin) && cctKelvin >= 1500 ? cctKelvin : 5600;
  const lampHex = useMemo(() => kelvinToHex(safeKelvin), [safeKelvin]);

  // Visual simulation parameters derived from real photography inputs
  const visualBrightness = useMemo(() => {
    const clampedDelta = clamp(deltaEV, -4.2, 3.6);
    return clamp(Math.pow(1.38, clampedDelta), 0.16, 2.85);
  }, [deltaEV]);

  // Depth of field background blur (f/1.4 => ~3.2px blur, f/8+ => 0px sharp)
  const backgroundBlurPx = useMemo(() => {
    if (!Number.isFinite(fStop) || fStop <= 0) return 0;
    return clamp((1 / fStop) * 4.5 - 0.55, 0, 3.8);
  }, [fStop]);

  // ISO film grain opacity (ISO <= 400 clean, ISO 1600-6400+ visible grain)
  const grainOpacity = useMemo(() => {
    if (!Number.isFinite(iso) || iso <= 400) return 0;
    return clamp(Math.log2(iso / 400) * 0.085, 0, 0.36);
  }, [iso]);

  // CRI color accuracy (CRI < 90 slightly desaturates)
  const criSaturation = useMemo(() => {
    const safeCri = Number.isFinite(cri) ? clamp(cri, 40, 100) : 96;
    return safeCri >= 90 ? 1 : clamp(0.5 + ((safeCri - 40) / 50) * 0.5, 0.5, 1);
  }, [cri]);

  // Highlight bloom intensity on face & lamp when overexposed
  const overexposureBloom = clamp((deltaEV - 0.55) / 2.2, 0, 0.92);
  const lampGlowScale = clamp(1 + deltaEV * 0.12, 0.55, 1.55);

  // LUT Preview (Rec.709 punchy) vs Flat Log profile
  const contrastFactor = lutPreview ? 1.06 : 0.78;
  const saturationFactor = (lutPreview ? 1.05 : 0.64) * criSaturation;

  const histogram = useMemo(() => buildHistogramPath(deltaEV), [deltaEV]);

  // Logarithmic slider conversion: log2(20) ≈ 4.32 to log2(20000) ≈ 14.29
  const sliderLogVal = clamp(Math.log2(Math.max(sceneLux, 20)), 4.32, 14.29);

  const exposureBadge =
    deltaEV > 1.3
      ? {
          text: `+${deltaEV.toFixed(1)} EV OVER`,
          className: "text-red-300 border-red-500/40 bg-red-950/70",
        }
      : deltaEV < -1.3
        ? {
            text: `${deltaEV.toFixed(1)} EV UNDER`,
            className: "text-blue-300 border-blue-500/40 bg-blue-950/70",
          }
        : {
            text: `${deltaEV >= 0 ? "+" : ""}${deltaEV.toFixed(1)} EV OK`,
            className:
              "text-emerald-300 border-emerald-500/40 bg-emerald-950/70",
          };

  return (
    <div className="p-5 sm:p-7 rounded-3xl bg-zinc-900/60 border border-zinc-800/80 space-y-4">
      {/* Top Cinema Viewfinder (16:9) */}
      <div className="relative aspect-[16/9] w-full rounded-2xl overflow-hidden bg-zinc-950 border border-zinc-800 select-none">
        {/* Scene SVG affected by live Exposure, Kelvin, F-Stop DoF, CRI, LUT */}
        <div
          className="w-full h-full transition-[filter] duration-150"
          style={{
            filter: `brightness(${visualBrightness.toFixed(2)}) contrast(${contrastFactor}) saturate(${saturationFactor.toFixed(2)})`,
          }}
        >
          <svg
            viewBox="0 0 640 360"
            className="w-full h-full block"
            aria-label="จำลองสภาพแสงและการเปิดรับแสงของกล้อง"
          >
            <defs>
              {/* Dynamic Kelvin lamp radial glow */}
              <radialGradient id="lampGlowGrad" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#ffffff" stopOpacity="0.98" />
                <stop offset="28%" stopColor={lampHex} stopOpacity="0.88" />
                <stop offset="65%" stopColor={lampHex} stopOpacity="0.32" />
                <stop offset="100%" stopColor={lampHex} stopOpacity="0" />
              </radialGradient>

              {/* Soft ambient wall gradient tinted by Kelvin */}
              <linearGradient id="wallGrad" x1="0%" y1="0%" x2="100%" y2="40%">
                <stop offset="0%" stopColor="#433b5c" />
                <stop offset="55%" stopColor="#5c4f69" />
                <stop offset="100%" stopColor="#7a646b" />
              </linearGradient>

              {/* Lamp face highlight */}
              <radialGradient id="faceHighlightGrad" cx="72%" cy="42%" r="65%">
                <stop
                  offset="0%"
                  stopColor="#ffffff"
                  stopOpacity={clamp(0.42 + overexposureBloom * 0.58, 0.25, 1)}
                />
                <stop
                  offset="48%"
                  stopColor={lampHex}
                  stopOpacity={clamp(
                    0.32 + overexposureBloom * 0.4,
                    0.15,
                    0.85,
                  )}
                />
                <stop offset="100%" stopColor={lampHex} stopOpacity="0" />
              </radialGradient>

              {/* High-ISO film grain filter */}
              <filter id="isoGrainFilter">
                <feTurbulence
                  type="fractalNoise"
                  baseFrequency="0.85"
                  numOctaves="2"
                  stitchTiles="stitch"
                />
                <feColorMatrix type="saturate" values="0" />
              </filter>

              <clipPath id="windowLeftClip">
                <rect x="44" y="40" width="96" height="134" rx="2" />
              </clipPath>
              <clipPath id="windowRightClip">
                <rect x="150" y="40" width="96" height="134" rx="2" />
              </clipPath>
            </defs>

            {/* Studio Back Wall */}
            <rect x="0" y="0" width="640" height="270" fill="url(#wallGrad)" />

            {/* Background Window Layer (Depth-of-Field blur reacts to F-Stop) */}
            <g
              style={{
                filter:
                  backgroundBlurPx > 0.15
                    ? `blur(${backgroundBlurPx.toFixed(1)}px)`
                    : "none",
                transition: "filter 150ms ease",
              }}
            >
              {/* Window Frame */}
              <rect
                x="36"
                y="32"
                width="218"
                height="150"
                rx="4"
                fill="#7f7fa8"
              />
              {/* Left Night Pane */}
              <rect x="44" y="40" width="96" height="134" fill="#152145" />
              {/* Right Night Pane */}
              <rect x="150" y="40" width="96" height="134" fill="#152145" />

              {/* Stars in Left Pane */}
              <g clipPath="url(#windowLeftClip)">
                <circle cx="62" cy="64" r="2.2" fill="#e2e8f0" />
                <circle cx="88" cy="54" r="1.8" fill="#fef08a" />
                <circle cx="118" cy="78" r="2.4" fill="#ffffff" />
                <circle cx="72" cy="108" r="1.6" fill="#93c5fd" />
                <circle cx="102" cy="126" r="2.2" fill="#fde68a" />
                <circle cx="128" cy="144" r="1.8" fill="#e2e8f0" />
                <circle cx="58" cy="148" r="2" fill="#ffffff" />
                <circle cx="94" cy="158" r="1.5" fill="#bfdbfe" />
              </g>

              {/* Stars in Right Pane */}
              <g clipPath="url(#windowRightClip)">
                <circle cx="170" cy="62" r="2" fill="#ffffff" />
                <circle cx="204" cy="58" r="2.4" fill="#fef08a" />
                <circle cx="230" cy="86" r="1.8" fill="#e2e8f0" />
                <circle cx="184" cy="102" r="1.6" fill="#93c5fd" />
                <circle cx="216" cy="118" r="2.2" fill="#ffffff" />
                <circle cx="168" cy="138" r="2" fill="#fde68a" />
                <circle cx="202" cy="152" r="1.7" fill="#e2e8f0" />
                <circle cx="234" cy="144" r="2.2" fill="#ffffff" />
              </g>
            </g>

            {/* Dynamic Desk Lamp Radial Glow (behind subject & lamp head) */}
            <circle
              cx="458"
              cy="132"
              r={148 * lampGlowScale}
              fill="url(#lampGlowGrad)"
            />

            {/* Wooden Desk */}
            <rect x="0" y="254" width="640" height="22" fill="#b48a62" />
            <rect x="0" y="276" width="640" height="84" fill="#7c5a3e" />
            {/* Desk subtle Kelvin light bounce */}
            <ellipse
              cx="450"
              cy="264"
              rx="170"
              ry="18"
              fill={lampHex}
              opacity={clamp(0.22 + overexposureBloom * 0.25, 0.12, 0.55)}
            />

            {/* Potted Plant on Right */}
            <g>
              <path
                d="M542 222 C522 198, 514 176, 534 168 C548 162, 558 182, 554 202 C568 176, 594 172, 596 192 C598 206, 578 214, 566 218 C584 218, 592 234, 576 244 C562 252, 548 242, 544 230 Z"
                fill="#9ee08e"
              />
              <path
                d="M524 214 C508 204, 506 188, 522 186 C534 184, 544 200, 546 218 Z"
                fill="#7bc86f"
              />
              <path d="M532 232 L572 232 L566 266 L538 266 Z" fill="#4b3f52" />
              <rect
                x="528"
                y="226"
                width="48"
                height="8"
                rx="3"
                fill="#605268"
              />
            </g>

            {/* Subject: Creator sitting at desk */}
            <g>
              {/* Shoulders / T-Shirt */}
              <path
                d="M256 262 C258 220, 294 202, 344 202 C394 202, 428 220, 430 262 Z"
                fill="#f1f5f9"
              />

              {/* Neck */}
              <rect
                x="330"
                y="182"
                width="28"
                height="28"
                rx="8"
                fill="#e5b996"
              />

              {/* Ears */}
              <circle cx="298" cy="148" r="10" fill="#e5b996" />
              <circle cx="388" cy="148" r="10" fill="#f7d6b8" />

              {/* Head / Face */}
              <rect
                x="300"
                y="102"
                width="86"
                height="94"
                rx="38"
                fill="#f5cfb0"
              />

              {/* Left ambient shadow side of face */}
              <path
                d="M300 140 C300 112, 318 102, 336 102 L336 196 C314 196, 300 176, 300 140 Z"
                fill="#c29577"
                opacity="0.32"
              />

              {/* Right key-light spill from lamp onto face */}
              <rect
                x="300"
                y="102"
                width="86"
                height="94"
                rx="38"
                fill="url(#faceHighlightGrad)"
              />

              {/* Eyebrows */}
              <path
                d="M316 134 Q324 130 332 134"
                stroke="#6b4e3d"
                strokeWidth="3.5"
                strokeLinecap="round"
                fill="none"
              />
              <path
                d="M352 134 Q360 130 368 134"
                stroke="#6b4e3d"
                strokeWidth="3.5"
                strokeLinecap="round"
                fill="none"
              />

              {/* Eyes */}
              <circle cx="324" cy="148" r="5" fill="#3b82f6" />
              <circle cx="325.5" cy="146.5" r="1.8" fill="#ffffff" />
              <circle cx="360" cy="148" r="5" fill="#3b82f6" />
              <circle cx="361.5" cy="146.5" r="1.8" fill="#ffffff" />

              {/* Smile */}
              <path
                d="M332 170 Q343 177 354 170"
                stroke="#9a6e58"
                strokeWidth="3"
                strokeLinecap="round"
                fill="none"
              />

              {/* Olive Green Cap */}
              <path
                d="M294 120 C294 82, 320 66, 344 66 C370 66, 392 84, 392 120 Z"
                fill="#6d8954"
              />
              {/* Cap Crown Highlight */}
              <ellipse
                cx="358"
                cy="86"
                rx="24"
                ry="12"
                fill="#8fb070"
                opacity="0.45"
              />
              {/* Cap Visor pointing right */}
              <path
                d="M368 110 C398 110, 424 114, 434 123 C420 128, 396 126, 368 122 Z"
                fill="#526a3f"
              />
              <path
                d="M294 118 Q344 108 392 118 L392 124 Q344 116 294 124 Z"
                fill="#4a6139"
              />
            </g>

            {/* Laptop in Front of Subject */}
            <g>
              <polygon
                points="286,192 400,192 408,266 278,266"
                fill="#626f82"
              />
              <polygon
                points="290,196 396,196 403,262 283,262"
                fill="#535f72"
              />
              <circle cx="343" cy="228" r="7" fill="#d8e0eb" />
            </g>

            {/* Desk Lamp Fixture (Articulated Arm & Shade) */}
            <g>
              {/* Base */}
              <path d="M476 266 L516 266 L512 258 L480 258 Z" fill="#27293d" />
              {/* Arm */}
              <polyline
                points="496,258 514,166 472,118"
                fill="none"
                stroke="#27293d"
                strokeWidth="5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {/* Lamp Head */}
              <polygon points="484,102 440,126 476,144" fill="#23253a" />
              {/* Glowing Bulb */}
              <circle cx="458" cy="132" r="9" fill="#ffffff" />
            </g>

            {/* Overexposure white highlight bloom wash */}
            {overexposureBloom > 0.02 && (
              <rect
                x="0"
                y="0"
                width="640"
                height="360"
                fill="#ffffff"
                opacity={overexposureBloom * 0.42}
              />
            )}

            {/* High-ISO film grain overlay */}
            {grainOpacity > 0 && (
              <rect
                x="0"
                y="0"
                width="640"
                height="360"
                filter="url(#isoGrainFilter)"
                opacity={grainOpacity}
                style={{ mixBlendMode: "overlay" }}
              />
            )}
          </svg>
        </div>

        {/* Camera Viewfinder HUD Overlay (always crisp, unaffected by exposure filter) */}
        <div className="absolute inset-0 pointer-events-none p-3 sm:p-4 flex flex-col justify-between">
          {/* 4 Corner Frame Brackets */}
          <div className="absolute top-2.5 left-2.5 w-4 h-4 border-t-2 border-l-2 border-white/75 rounded-tl-sm" />
          <div className="absolute top-2.5 right-2.5 w-4 h-4 border-t-2 border-r-2 border-white/75 rounded-tr-sm" />
          <div className="absolute bottom-2.5 left-2.5 w-4 h-4 border-b-2 border-l-2 border-white/75 rounded-bl-sm" />
          <div className="absolute bottom-2.5 right-2.5 w-4 h-4 border-b-2 border-r-2 border-white/75 rounded-br-sm" />

          {/* Top HUD Row */}
          <div className="flex items-center justify-between">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-black/70 backdrop-blur-sm text-[11px] font-mono font-bold text-white tracking-wider">
              <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
              <span>REC</span>
            </div>

            <div
              className={`px-2.5 py-1 rounded-md backdrop-blur-sm border text-[11px] font-mono font-bold tracking-wider ${exposureBadge.className}`}
            >
              {exposureBadge.text}
            </div>
          </div>

          {/* Bottom HUD Row */}
          <div className="flex items-center justify-between gap-2">
            <div className="px-2.5 py-1 rounded-md bg-black/75 backdrop-blur-sm text-[10px] sm:text-[11px] font-mono font-bold text-zinc-100 tracking-wide truncate">
              ISO {Number.isFinite(iso) ? iso : "--"} · {shutterLabel} · ƒ/
              {Number.isFinite(fStop) ? fStop : "--"} · {Math.round(safeKelvin)}
              K
            </div>

            <button
              type="button"
              onClick={() => setLutPreview(!lutPreview)}
              className={`pointer-events-auto px-2.5 py-1 rounded-md backdrop-blur-sm text-[10px] sm:text-[11px] font-mono font-bold tracking-wider transition-colors border ${
                lutPreview
                  ? "bg-black/75 text-amber-300 border-amber-400/40 hover:bg-black/90"
                  : "bg-zinc-900/80 text-zinc-300 border-zinc-600 hover:text-white"
              }`}
              title="สลับระหว่าง LUT Preview (Rec.709) กับ Flat Log"
            >
              {lutPreview ? "LUT PREVIEW" : "LOG FLAT"}
            </button>
          </div>
        </div>
      </div>

      {/* Bottom Telemetry Panel: 3 Parameter Pills + Live Histogram */}
      <div className="p-3.5 rounded-2xl bg-zinc-950 border border-zinc-800 space-y-3">
        {/* 3 Parameter Cards */}
        <div className="grid grid-cols-3 gap-2">
          <div className="p-2.5 rounded-xl bg-zinc-900/80 border border-zinc-800 flex flex-col justify-between">
            <div className="flex items-center justify-between text-[9px] sm:text-[10px] font-mono text-zinc-400 uppercase">
              <span>SENSOR</span>
              <Lock className="w-3 h-3 text-amber-400" />
            </div>
            <div className="text-sm sm:text-base font-black text-white font-mono mt-0.5 truncate">
              ISO {Number.isFinite(iso) ? iso : "--"}
            </div>
          </div>

          <div className="p-2.5 rounded-xl bg-amber-400 text-black flex flex-col justify-between shadow-sm">
            <span className="text-[9px] sm:text-[10px] font-mono font-bold uppercase opacity-75">
              SHUTTER
            </span>
            <div className="text-sm sm:text-base font-black font-mono mt-0.5 truncate">
              {shutterLabel}
            </div>
          </div>

          <div className="p-2.5 rounded-xl bg-zinc-900/80 border border-zinc-800 flex flex-col justify-between">
            <span className="text-[9px] sm:text-[10px] font-mono text-zinc-400 uppercase">
              APERTURE
            </span>
            <div className="text-sm sm:text-base font-black text-white font-mono mt-0.5 truncate">
              f/{Number.isFinite(fStop) ? fStop : "--"}
            </div>
          </div>
        </div>

        {/* Live Exposure Histogram */}
        <div className="space-y-1.5">
          <div className="relative h-20 w-full rounded-xl bg-zinc-900/60 border border-zinc-800/80 overflow-hidden px-1 pt-1">
            <svg
              viewBox={`0 0 ${HISTOGRAM_WIDTH} ${HISTOGRAM_HEIGHT}`}
              preserveAspectRatio="none"
              className="w-full h-full block"
              aria-label="กราฟ Histogram แสดงการกระจายแสง"
            >
              <defs>
                <linearGradient id="histFill" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#fbbf24" stopOpacity="0.55" />
                  <stop offset="100%" stopColor="#d97706" stopOpacity="0.12" />
                </linearGradient>
              </defs>

              {/* Subtle 25/50/75% guide lines */}
              <line
                x1="90"
                y1="0"
                x2="90"
                y2={HISTOGRAM_HEIGHT}
                stroke="rgba(255,255,255,0.06)"
                strokeDasharray="2 3"
              />
              <line
                x1="180"
                y1="0"
                x2="180"
                y2={HISTOGRAM_HEIGHT}
                stroke="rgba(255,255,255,0.1)"
                strokeDasharray="2 3"
              />
              <line
                x1="270"
                y1="0"
                x2="270"
                y2={HISTOGRAM_HEIGHT}
                stroke="rgba(255,255,255,0.06)"
                strokeDasharray="2 3"
              />

              {/* Shadow / Highlight Clipping Edge Indicators */}
              {histogram.shadowClip && (
                <rect
                  x="0"
                  y="0"
                  width="5"
                  height={HISTOGRAM_HEIGHT}
                  fill="#3b82f6"
                  opacity="0.6"
                />
              )}
              {histogram.highlightClip && (
                <rect
                  x={HISTOGRAM_WIDTH - 5}
                  y="0"
                  width="5"
                  height={HISTOGRAM_HEIGHT}
                  fill="#ef4444"
                  opacity="0.7"
                />
              )}

              {/* Histogram Curve */}
              <path d={histogram.areaPath} fill="url(#histFill)" />
              <path
                d={histogram.linePath}
                fill="none"
                stroke="#fbbf24"
                strokeWidth="2"
              />
              <line
                x1="0"
                y1={HISTOGRAM_HEIGHT - 0.5}
                x2={HISTOGRAM_WIDTH}
                y2={HISTOGRAM_HEIGHT - 0.5}
                stroke="#fbbf24"
                strokeOpacity="0.55"
              />
            </svg>
          </div>

          <div className="flex items-center justify-between text-[10px] font-mono text-zinc-400">
            <span>
              SCENE {Math.round(sceneLux).toLocaleString()} lx · CAM{" "}
              {Number.isFinite(cameraTargetLux)
                ? `${Math.round(cameraTargetLux).toLocaleString()} lx`
                : "--"}
            </span>
            <span className="tracking-wider">SHADOWS ← → HIGHLIGHTS</span>
          </div>
        </div>
      </div>

      {/* Scene Ambient Light Control (to test how camera settings expose a real room) */}
      <div className="p-3.5 rounded-2xl bg-zinc-950 border border-zinc-800 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
          <span className="text-zinc-400">
            แสงจริงในฉากจำลอง (Scene Lux):{" "}
            <strong className="text-amber-300">
              {Math.round(sceneLux).toLocaleString()} lx
            </strong>
          </span>
          <button
            type="button"
            onClick={() => {
              if (Number.isFinite(cameraTargetLux) && cameraTargetLux > 0) {
                setSceneLux(clamp(Math.round(cameraTargetLux), 20, 20000));
              }
            }}
            className="px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 hover:bg-emerald-500/25 font-bold transition-colors"
          >
            ปรับให้พอดี 0 EV
          </button>
        </div>

        <input
          type="range"
          min="4.32"
          max="14.29"
          step="0.05"
          value={sliderLogVal}
          onChange={(e) => setSceneLux(Math.pow(2, parseFloat(e.target.value)))}
          aria-label="ปรับระดับความสว่างของแสงในฉากจำลอง"
          className="w-full accent-amber-400 h-1.5 bg-zinc-800 rounded-lg cursor-pointer"
        />

        <div className="flex flex-wrap gap-1.5">
          {SCENE_LUX_PRESETS.map((preset) => (
            <button
              key={preset.value}
              type="button"
              onClick={() => setSceneLux(preset.value)}
              className={`text-[10px] font-mono px-2 py-1 rounded-md border transition-colors ${
                Math.abs(sceneLux - preset.value) / preset.value < 0.08
                  ? "bg-amber-400/20 text-amber-300 border-amber-400/50 font-bold"
                  : "bg-zinc-900 text-zinc-400 border-zinc-800 hover:text-zinc-200"
              }`}
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
