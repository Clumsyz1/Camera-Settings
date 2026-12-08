export type GelBrand = "lee" | "rosco";

export interface GelSpec {
  code: string;
  name: string;
  type: "CTO" | "CTB";
  miredShift: number;
  stopLoss: number;
}

// Published LEE Filters standard Mired shift and light loss values
export const LEE_GELS: readonly GelSpec[] = [
  { code: "L204", name: "Full CTO", type: "CTO", miredShift: 159, stopLoss: 0.8 },
  { code: "L285", name: "3/4 CTO", type: "CTO", miredShift: 124, stopLoss: 0.6 },
  { code: "L205", name: "1/2 CTO", type: "CTO", miredShift: 109, stopLoss: 0.5 },
  { code: "L206", name: "1/4 CTO", type: "CTO", miredShift: 64, stopLoss: 0.3 },
  { code: "L223", name: "1/8 CTO", type: "CTO", miredShift: 26, stopLoss: 0.1 },
  { code: "L218", name: "1/8 CTB", type: "CTB", miredShift: -18, stopLoss: 0.3 },
  { code: "L203", name: "1/4 CTB", type: "CTB", miredShift: -35, stopLoss: 0.5 },
  { code: "L202", name: "1/2 CTB", type: "CTB", miredShift: -78, stopLoss: 0.9 },
  { code: "L281", name: "3/4 CTB", type: "CTB", miredShift: -112, stopLoss: 1.3 },
  { code: "L201", name: "Full CTB", type: "CTB", miredShift: -137, stopLoss: 1.5 },
] as const;

// Published Rosco Cinegel standard Mired shift and light loss values
export const ROSCO_GELS: readonly GelSpec[] = [
  { code: "#3407", name: "Full CTO", type: "CTO", miredShift: 131, stopLoss: 0.7 },
  { code: "#3411", name: "3/4 CTO", type: "CTO", miredShift: 105, stopLoss: 0.5 },
  { code: "#3408", name: "1/2 CTO", type: "CTO", miredShift: 81, stopLoss: 0.4 },
  { code: "#3409", name: "1/4 CTO", type: "CTO", miredShift: 42, stopLoss: 0.2 },
  { code: "#3410", name: "1/8 CTO", type: "CTO", miredShift: 20, stopLoss: 0.1 },
  { code: "#3216", name: "1/8 CTB", type: "CTB", miredShift: -18, stopLoss: 0.3 },
  { code: "#3208", name: "1/4 CTB", type: "CTB", miredShift: -35, stopLoss: 0.5 },
  { code: "#3204", name: "1/2 CTB", type: "CTB", miredShift: -68, stopLoss: 0.9 },
  { code: "#3203", name: "3/4 CTB", type: "CTB", miredShift: -105, stopLoss: 1.2 },
  { code: "#3202", name: "Full CTB", type: "CTB", miredShift: -131, stopLoss: 1.6 },
] as const;

export const GELS_BY_BRAND: Record<GelBrand, readonly GelSpec[]> = {
  lee: LEE_GELS,
  rosco: ROSCO_GELS,
};

export const STANDARD_GELS: readonly GelSpec[] = LEE_GELS;

export interface KelvinGelResult {
  valid: boolean;
  sourceMired: number;
  targetMired: number;
  miredShift: number;
  direction: "warm" | "cool" | "neutral";
  recommendedGels: GelSpec[];
  appliedMiredShift: number;
  resultingKelvin: number;
  estimatedStopLoss: number;
}

export function kelvinToMired(kelvin: number): number {
  if (!Number.isFinite(kelvin) || kelvin <= 0) return NaN;
  return 1_000_000 / kelvin;
}

export function miredToKelvin(mired: number): number {
  if (!Number.isFinite(mired) || mired <= 0) return NaN;
  return 1_000_000 / mired;
}

export function computeKelvinGel(
  sourceKelvin: number,
  targetKelvin: number,
  brand: GelBrand = "lee",
): KelvinGelResult {
  const invalid: KelvinGelResult = {
    valid: false,
    sourceMired: NaN,
    targetMired: NaN,
    miredShift: NaN,
    direction: "neutral",
    recommendedGels: [],
    appliedMiredShift: 0,
    resultingKelvin: NaN,
    estimatedStopLoss: 0,
  };

  if (
    !Number.isFinite(sourceKelvin) ||
    !Number.isFinite(targetKelvin) ||
    sourceKelvin < 1000 ||
    targetKelvin < 1000 ||
    sourceKelvin > 25000 ||
    targetKelvin > 25000
  ) {
    return invalid;
  }

  const sourceMired = kelvinToMired(sourceKelvin);
  const targetMired = kelvinToMired(targetKelvin);
  const miredShift = targetMired - sourceMired;

  if (Math.abs(miredShift) < 10) {
    return {
      valid: true,
      sourceMired,
      targetMired,
      miredShift,
      direction: "neutral",
      recommendedGels: [],
      appliedMiredShift: 0,
      resultingKelvin: sourceKelvin,
      estimatedStopLoss: 0,
    };
  }

  const isWarming = miredShift > 0;
  const pool = GELS_BY_BRAND[brand].filter((g) =>
    isWarming ? g.type === "CTO" : g.type === "CTB",
  );

  // Greedy gel selection (at most 2 gels, minimizing residual Mired error)
  const chosen: GelSpec[] = [];
  let remaining = miredShift;

  for (let layer = 0; layer < 2; layer++) {
    let bestGel: GelSpec | null = null;
    let bestResidual = Math.abs(remaining);

    for (const gel of pool) {
      const residual = Math.abs(remaining - gel.miredShift);
      if (residual < bestResidual) {
        bestResidual = residual;
        bestGel = gel;
      }
    }

    if (!bestGel) break;
    chosen.push(bestGel);
    remaining -= bestGel.miredShift;
    if (Math.abs(remaining) < 12) break;
  }

  const appliedMiredShift = chosen.reduce((sum, g) => sum + g.miredShift, 0);
  const resultingMired = sourceMired + appliedMiredShift;
  const resultingKelvin =
    resultingMired > 0 ? miredToKelvin(resultingMired) : NaN;
  const estimatedStopLoss = chosen.reduce((sum, g) => sum + g.stopLoss, 0);

  return {
    valid: true,
    sourceMired,
    targetMired,
    miredShift,
    direction: isWarming ? "warm" : "cool",
    recommendedGels: chosen,
    appliedMiredShift,
    resultingKelvin,
    estimatedStopLoss,
  };
}

export interface BiColorMixResult {
  valid: boolean;
  mixedKelvin: number;
  warmPercent: number;
  daylightPercent: number;
}

// Inverse-temperature (Mired-weighted) mixing for Bi-Color LED channels
export function computeBiColorMix(
  warmKelvin: number,
  daylightKelvin: number,
  warmIntensity: number,
  daylightIntensity: number
): BiColorMixResult {
  const invalid: BiColorMixResult = {
    valid: false,
    mixedKelvin: NaN,
    warmPercent: NaN,
    daylightPercent: NaN,
  };

  if (
    !Number.isFinite(warmKelvin) ||
    !Number.isFinite(daylightKelvin) ||
    !Number.isFinite(warmIntensity) ||
    !Number.isFinite(daylightIntensity) ||
    warmKelvin <= 0 ||
    daylightKelvin <= 0 ||
    warmIntensity < 0 ||
    daylightIntensity < 0 ||
    warmIntensity + daylightIntensity <= 0
  ) {
    return invalid;
  }

  const total = warmIntensity + daylightIntensity;
  const wWarm = warmIntensity / total;
  const wDay = daylightIntensity / total;

  const mixedMired =
    wWarm * kelvinToMired(warmKelvin) + wDay * kelvinToMired(daylightKelvin);

  return {
    valid: true,
    mixedKelvin: miredToKelvin(mixedMired),
    warmPercent: wWarm * 100,
    daylightPercent: wDay * 100,
  };
}

// Reverse solve: required Warm % and Daylight % to hit target Kelvin
export function solveBiColorRatio(
  warmKelvin: number,
  daylightKelvin: number,
  targetKelvin: number
): BiColorMixResult {
  const invalid: BiColorMixResult = {
    valid: false,
    mixedKelvin: NaN,
    warmPercent: NaN,
    daylightPercent: NaN,
  };

  if (
    !Number.isFinite(warmKelvin) ||
    !Number.isFinite(daylightKelvin) ||
    !Number.isFinite(targetKelvin) ||
    warmKelvin <= 0 ||
    daylightKelvin <= 0 ||
    targetKelvin <= 0 ||
    warmKelvin === daylightKelvin
  ) {
    return invalid;
  }

  const minK = Math.min(warmKelvin, daylightKelvin);
  const maxK = Math.max(warmKelvin, daylightKelvin);
  const clampedTarget = Math.min(Math.max(targetKelvin, minK), maxK);

  const mWarm = kelvinToMired(warmKelvin);
  const mDay = kelvinToMired(daylightKelvin);
  const mTarget = kelvinToMired(clampedTarget);

  const wWarm = (mTarget - mDay) / (mWarm - mDay);
  const clampedWarm = Math.min(Math.max(wWarm, 0), 1);

  return {
    valid: true,
    mixedKelvin: clampedTarget,
    warmPercent: clampedWarm * 100,
    daylightPercent: (1 - clampedWarm) * 100,
  };
}

// Planckian locus approximation for visual Kelvin swatch preview
export function kelvinToHex(kelvin: number): string {
  if (!Number.isFinite(kelvin)) return "#ffffff";
  const temp = Math.min(Math.max(kelvin, 1000), 15000) / 100;

  let r: number;
  let g: number;
  let b: number;

  if (temp <= 66) {
    r = 255;
    g = 99.4708025861 * Math.log(temp) - 161.1195681661;
    b =
      temp <= 19
        ? 0
        : 138.5177312231 * Math.log(temp - 10) - 305.0447927307;
  } else {
    r = 329.698727446 * Math.pow(temp - 60, -0.1332047592);
    g = 288.1221695283 * Math.pow(temp - 60, -0.0755148492);
    b = 255;
  }

  const toHex = (val: number) =>
    Math.round(Math.min(Math.max(val, 0), 255))
      .toString(16)
      .padStart(2, "0");

  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}
