import { formatAngle, formatShutterSpeed } from "./photometry";

export type FixtureCategory = "hmi" | "led" | "tungsten";
export type BallastType = "electronic" | "magnetic";
export type PowerPhase = "1p" | "3p";
export type LineFrequencyHz = 50 | 60;

export interface FixturePreset {
  id: string;
  name: string;
  category: FixtureCategory;
  watts: number;
  kelvin: number;
  approxLumens: number;
  powerFactorElectronic: number;
  powerFactorMagnetic: number;
  strikeMultiplier: number;
}

export const FIXTURE_PRESETS: readonly FixturePreset[] = [
  // Base HMI Cinema Fixtures (5600K Daylight)
  {
    id: "hmi-575",
    name: "HMI 575W",
    category: "hmi",
    watts: 575,
    kelvin: 5600,
    approxLumens: 49_000,
    powerFactorElectronic: 0.95,
    powerFactorMagnetic: 0.85,
    strikeMultiplier: 1.35,
  },
  {
    id: "hmi-1200",
    name: "HMI 1.2kW",
    category: "hmi",
    watts: 1200,
    kelvin: 5600,
    approxLumens: 110_000,
    powerFactorElectronic: 0.95,
    powerFactorMagnetic: 0.85,
    strikeMultiplier: 1.35,
  },
  {
    id: "hmi-1800",
    name: "HMI 1.8kW (M18)",
    category: "hmi",
    watts: 1800,
    kelvin: 5600,
    approxLumens: 165_000,
    powerFactorElectronic: 0.98,
    powerFactorMagnetic: 0.85,
    strikeMultiplier: 1.35,
  },
  {
    id: "hmi-2500",
    name: "HMI 2.5kW",
    category: "hmi",
    watts: 2500,
    kelvin: 5600,
    approxLumens: 240_000,
    powerFactorElectronic: 0.98,
    powerFactorMagnetic: 0.85,
    strikeMultiplier: 1.35,
  },
  {
    id: "hmi-4000",
    name: "HMI 4kW (M40)",
    category: "hmi",
    watts: 4000,
    kelvin: 5600,
    approxLumens: 380_000,
    powerFactorElectronic: 0.98,
    powerFactorMagnetic: 0.85,
    strikeMultiplier: 1.4,
  },
  {
    id: "hmi-6000",
    name: "HMI 6kW",
    category: "hmi",
    watts: 6000,
    kelvin: 5600,
    approxLumens: 570_000,
    powerFactorElectronic: 0.98,
    powerFactorMagnetic: 0.85,
    strikeMultiplier: 1.4,
  },
  {
    id: "hmi-9000",
    name: "HMI 9kW (M90)",
    category: "hmi",
    watts: 9000,
    kelvin: 5600,
    approxLumens: 850_000,
    powerFactorElectronic: 0.98,
    powerFactorMagnetic: 0.85,
    strikeMultiplier: 1.4,
  },
  {
    id: "hmi-12000",
    name: "HMI 12kW",
    category: "hmi",
    watts: 12000,
    kelvin: 5600,
    approxLumens: 1_100_000,
    powerFactorElectronic: 0.98,
    powerFactorMagnetic: 0.85,
    strikeMultiplier: 1.45,
  },
  {
    id: "hmi-18000",
    name: "HMI 18kW (Arrimax)",
    category: "hmi",
    watts: 18000,
    kelvin: 5600,
    approxLumens: 1_650_000,
    powerFactorElectronic: 0.98,
    powerFactorMagnetic: 0.85,
    strikeMultiplier: 1.45,
  },
  // LED Cinema Fixtures
  {
    id: "led-skypanel",
    name: "LED Panel 450W (S60)",
    category: "led",
    watts: 450,
    kelvin: 5600,
    approxLumens: 45_000,
    powerFactorElectronic: 0.96,
    powerFactorMagnetic: 0.96,
    strikeMultiplier: 1.0,
  },
  {
    id: "led-600d",
    name: "LED COB 720W (600d)",
    category: "led",
    watts: 720,
    kelvin: 5600,
    approxLumens: 72_000,
    powerFactorElectronic: 0.97,
    powerFactorMagnetic: 0.97,
    strikeMultiplier: 1.0,
  },
  {
    id: "led-1200d",
    name: "LED COB 1440W (1200d)",
    category: "led",
    watts: 1440,
    kelvin: 5600,
    approxLumens: 145_000,
    powerFactorElectronic: 0.97,
    powerFactorMagnetic: 0.97,
    strikeMultiplier: 1.0,
  },
  // Tungsten Fixtures (PF = 1.0 resistive)
  {
    id: "tungsten-1k",
    name: "Tungsten 1kW",
    category: "tungsten",
    watts: 1000,
    kelvin: 3200,
    approxLumens: 22_000,
    powerFactorElectronic: 1.0,
    powerFactorMagnetic: 1.0,
    strikeMultiplier: 1.0,
  },
  {
    id: "tungsten-2k",
    name: "Tungsten 2kW",
    category: "tungsten",
    watts: 2000,
    kelvin: 3200,
    approxLumens: 46_000,
    powerFactorElectronic: 1.0,
    powerFactorMagnetic: 1.0,
    strikeMultiplier: 1.0,
  },
  {
    id: "tungsten-5k",
    name: "Tungsten 5kW",
    category: "tungsten",
    watts: 5000,
    kelvin: 3200,
    approxLumens: 120_000,
    powerFactorElectronic: 1.0,
    powerFactorMagnetic: 1.0,
    strikeMultiplier: 1.0,
  },
] as const;

export interface SafeShutterOption {
  halfCycles: number;
  angleDeg: number;
  angleLabel: string;
  speedLabel: string;
}

export interface HmiFlickerEvaluation {
  valid: boolean;
  status: "safe" | "caution" | "flicker-risk";
  summary: string;
  pulseFrequencyHz: number;
  currentAngleDeg: number;
  safeOptions: SafeShutterOption[];
  nearestSafeOption: SafeShutterOption | null;
}

export function evaluateHmiFlicker(
  fps: number,
  shutterSeconds: number,
  lineFreqHz: LineFrequencyHz,
  ballast: BallastType
): HmiFlickerEvaluation {
  const pulseFrequencyHz = lineFreqHz * 2;

  if (
    !Number.isFinite(fps) ||
    !Number.isFinite(shutterSeconds) ||
    fps <= 0 ||
    shutterSeconds <= 0
  ) {
    return {
      valid: false,
      status: "caution",
      summary: "กรุณากรอกค่า FPS และ Shutter ให้ถูกต้อง",
      pulseFrequencyHz,
      currentAngleDeg: NaN,
      safeOptions: [],
      nearestSafeOption: null,
    };
  }

  const currentAngleDeg = shutterSeconds * fps * 360;

  // All integer half-cycle windows where safe angle <= 360 deg
  const safeOptions: SafeShutterOption[] = [];
  for (let k = 1; k <= 24; k++) {
    const tSafe = k / pulseFrequencyHz;
    const angleDeg = tSafe * fps * 360;
    if (angleDeg > 360.05) break;
    const clampedAngle = Math.min(angleDeg, 360);
    safeOptions.push({
      halfCycles: k,
      angleDeg: clampedAngle,
      angleLabel: `${formatAngle(clampedAngle)}°`,
      speedLabel: `${formatShutterSpeed(tSafe)}s`,
    });
  }

  let nearestSafeOption: SafeShutterOption | null = null;
  let minDiff = Infinity;
  for (const opt of safeOptions) {
    const diff = Math.abs(opt.angleDeg - currentAngleDeg);
    if (diff < minDiff) {
      minDiff = diff;
      nearestSafeOption = opt;
    }
  }

  if (ballast === "electronic") {
    if (fps <= 100) {
      return {
        valid: true,
        status: "safe",
        summary:
          "ปลอดภัย (Electronic Flicker-Free Ballast — รองรับ Square-Wave ไม่กระพริบถึง ~100fps)",
        pulseFrequencyHz,
        currentAngleDeg,
        safeOptions,
        nearestSafeOption,
      };
    }
    return {
      valid: true,
      status: "caution",
      summary:
        "เฟรมเรตสูง (>100fps) — ต้องเปิดโหมด High-Speed 300Hz / 1000Hz บน Electronic Ballast",
      pulseFrequencyHz,
      currentAngleDeg,
      safeOptions,
      nearestSafeOption,
    };
  }

  // Magnetic ballast: check if shutterSeconds is an integer multiple of 1 / (2 * lineFreqHz)
  const cycles = shutterSeconds * pulseFrequencyHz;
  const nearestInt = Math.max(1, Math.round(cycles));
  const relativeError = Math.abs(cycles - nearestInt) / nearestInt;

  if (relativeError <= 0.02) {
    return {
      valid: true,
      status: "safe",
      summary: `ปลอดภัย (ตรงรอบไฟ ${lineFreqHz}Hz พอดี ${nearestInt} ครึ่งคลื่น — ไม่กระพริบ)`,
      pulseFrequencyHz,
      currentAngleDeg,
      safeOptions,
      nearestSafeOption,
    };
  }

  const suggestion = nearestSafeOption
    ? `แนะนำปรับเป็น ${nearestSafeOption.angleLabel} (${nearestSafeOption.speedLabel})`
    : `ควรใช้ความเร็วชัตเตอร์เป็นพหุคูณของ 1/${pulseFrequencyHz}s`;

  return {
    valid: true,
    status: "flicker-risk",
    summary: `เสี่ยงไฟกระพริบ! (Magnetic Ballast ${lineFreqHz}Hz) — ${suggestion}`,
    pulseFrequencyHz,
    currentAngleDeg,
    safeOptions,
    nearestSafeOption,
  };
}

export interface LoadLineItem {
  id: string;
  name: string;
  category: FixtureCategory;
  watts: number;
  qty: number;
  powerFactor: number;
  strikeMultiplier: number;
}

export interface ElectricalLoadSummary {
  totalWatts: number;
  totalVA: number;
  totalKVA: number;
  effectivePowerFactor: number;
  runningAmps: number;
  staggeredStrikeAmps: number;
  recommendedGeneratorKVA: number;
  safeBreakerAmps: number;
  breakerUtilizationPercent: number;
  breakerStatus: "safe" | "warning" | "overload";
}

export function computeElectricalLoad(
  items: readonly LoadLineItem[],
  phase: PowerPhase,
  voltage: number,
  breakerAmps: number
): ElectricalLoadSummary {
  const validVoltage = Number.isFinite(voltage) && voltage > 0 ? voltage : 220;
  const validBreaker =
    Number.isFinite(breakerAmps) && breakerAmps > 0 ? breakerAmps : 16;

  let totalWatts = 0;
  let totalVA = 0;
  let maxSingleStrikeExtraVA = 0;

  for (const item of items) {
    if (item.qty <= 0 || item.watts <= 0) continue;
    const pf =
      Number.isFinite(item.powerFactor) &&
      item.powerFactor > 0 &&
      item.powerFactor <= 1
        ? item.powerFactor
        : 1;
    const lineWatts = item.watts * item.qty;
    const lineVA = lineWatts / pf;
    totalWatts += lineWatts;
    totalVA += lineVA;

    if (item.strikeMultiplier > 1) {
      const singleUnitVA = item.watts / pf;
      const extraStrikeVA = singleUnitVA * (item.strikeMultiplier - 1);
      if (extraStrikeVA > maxSingleStrikeExtraVA) {
        maxSingleStrikeExtraVA = extraStrikeVA;
      }
    }
  }

  const divisor = phase === "3p" ? Math.sqrt(3) * validVoltage : validVoltage;
  const runningAmps = totalVA / divisor;
  const staggeredStrikeAmps = (totalVA + maxSingleStrikeExtraVA) / divisor;
  const totalKVA = totalVA / 1000;
  const effectivePowerFactor = totalVA > 0 ? totalWatts / totalVA : 1;
  const safeBreakerAmps = validBreaker * 0.8;
  const breakerUtilizationPercent = (runningAmps / validBreaker) * 100;

  let breakerStatus: "safe" | "warning" | "overload" = "safe";
  if (runningAmps > validBreaker) {
    breakerStatus = "overload";
  } else if (runningAmps > safeBreakerAmps) {
    breakerStatus = "warning";
  }

  // Generator sizing with 20% headroom (80% continuous rating)
  const recommendedGeneratorKVA =
    totalKVA > 0 ? Math.ceil((totalKVA / 0.8) * 10) / 10 : 0;

  return {
    totalWatts,
    totalVA,
    totalKVA,
    effectivePowerFactor,
    runningAmps,
    staggeredStrikeAmps,
    recommendedGeneratorKVA,
    safeBreakerAmps,
    breakerUtilizationPercent,
    breakerStatus,
  };
}
