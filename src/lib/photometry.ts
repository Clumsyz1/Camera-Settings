export type CalcMode = "find-light" | "find-aperture";
export type ShutterMode = "speed" | "angle";
export type LightStatus = "under" | "optimal" | "over";
export type IlluminanceUnit = "lux" | "fc";
export type DistanceUnit = "m" | "ft";

// ISO 2720 flat-sensor incident calibration constant (textbook p.53): C = 250
// Textbook Foot-Candle constant: C_fc = 25
export const INCIDENT_FC_CONSTANT = 25;
export const LUX_PER_FOOT_CANDLE = 10.76;
export const INCIDENT_CONSTANT_C = 250;
export const FEET_PER_METER = 3.28084;
export const REFLECTED_CONSTANT_K = 12.5;

export const EV_SCENE_EXAMPLES: Record<number, string> = {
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

export function getEvSceneDescription(ev: number): string {
  const roundedEv = Math.round(ev);
  if (roundedEv < 0) return "มืดมาก (ต่ำกว่า EV 0)";
  if (roundedEv > 17) return "แสงจ้าเกินระดับ EV 17 (Extreme brightness)";
  return EV_SCENE_EXAMPLES[roundedEv] ?? "--";
}

export function parseFraction(str: string): number {
  if (!str) return NaN;
  if (str.includes("/")) {
    const parts = str.split("/");
    const denominator = parseFloat(parts[1]);
    if (!denominator) return NaN;
    return parseFloat(parts[0]) / denominator;
  }
  return parseFloat(str);
}

export function formatShutterSpeed(seconds: number): string {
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

export function formatAngle(angle: number): string {
  if (!Number.isFinite(angle) || angle <= 0) return "--";
  const rounded = Math.round(angle * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

export function resolveShutterSeconds(
  shutterMode: ShutterMode,
  shutterSpeedInput: string,
  shutterAngleInput: string,
  fpsInput: string,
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

export interface ExposureResult {
  evValue: string;
  roundedEvInt: number | null;
  luxValue: string;
  footCandlesValue: string;
  fStopValue: string;
  luminanceCdM2Value: string;
  luminanceRoundedEvValue: string;
  luxNumeric: number;
  fcNumeric: number;
  lightStatus: LightStatus;
  statusText: string;
  sceneExample: string;
}

export function computeExposure(
  calcMode: CalcMode,
  fStopInput: string,
  luxInput: string,
  shutterSeconds: number,
  isoInput: string,
): ExposureResult {
  const emptyResult: ExposureResult = {
    evValue: "--",
    roundedEvInt: null,
    luxValue: "--",
    footCandlesValue: "--",
    fStopValue: "--",
    luminanceCdM2Value: "--",
    luminanceRoundedEvValue: "--",
    luxNumeric: NaN,
    fcNumeric: NaN,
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
    // Textbook p.53 ISO 2720 flat sensor formula: E (lx) = (N^2 / t) * (250 / S)
    lux = ((fStop * fStop) / shutterSeconds) * (INCIDENT_CONSTANT_C / iso);
    // Textbook Foot-Candle formula: fc = (25 * N^2) / (t * S)
    footCandles =
      (INCIDENT_FC_CONSTANT * fStop * fStop) / (shutterSeconds * iso);
  } else {
    const parsedLux = parseFloat(luxInput);
    if (!Number.isFinite(parsedLux) || parsedLux <= 0) return emptyResult;

    lux = parsedLux;
    footCandles = lux / LUX_PER_FOOT_CANDLE;
    // Inverse of E = (N^2 / t) * (250 / S) => N = sqrt((E * t * S) / 250)
    fStop = Math.sqrt((lux * shutterSeconds * iso) / INCIDENT_CONSTANT_C);
  }

  // Textbook Camera EV: EV = log2(N^2 / t) (exact equivalent of 3.321928 * log10(N^2 / t))
  const cameraEV = Math.log2((fStop * fStop) / shutterSeconds);
  const evRounded2 = Number(cameraEV.toFixed(2));
  // Luminance: L = (2^EV * K) / S using 2-decimal displayed EV so hand calculation matches
  const luminanceCdM2 = (Math.pow(2, evRounded2) * REFLECTED_CONSTANT_K) / iso;
  // Integer-rounded EV Luminance (for textbook examples that round EV before substituting)
  const roundedEvInt = Math.round(cameraEV);
  const luminanceRoundedEv =
    (Math.pow(2, roundedEvInt) * REFLECTED_CONSTANT_K) / iso;

  // ISO-100 normalized EV used strictly for real-world lighting status & scene comparison
  const lightEV = cameraEV - Math.log2(iso / 100);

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
    evValue: cameraEV.toFixed(2),
    roundedEvInt,
    luxValue: lux.toFixed(2),
    footCandlesValue: footCandles.toFixed(2),
    fStopValue: fStop.toFixed(2),
    luminanceCdM2Value: luminanceCdM2.toFixed(2),
    luminanceRoundedEvValue: luminanceRoundedEv.toFixed(2),
    luxNumeric: lux,
    fcNumeric: footCandles,
    lightStatus,
    statusText,
    sceneExample: getEvSceneDescription(lightEV),
  };
}

// ============================================================================
// 1. Inverse Square Law (Vertical Illuminance: Z = H - Y, T = sqrt(d^2 + Z^2)
//    or T = d / cos(theta), E = (I * d) / T^3 = (I * cos(theta)) / T^2)
// ============================================================================

export type DistanceMeasureMode = "height" | "angle";

export interface LightDistanceResult {
  valid: boolean;
  heightDiffZ: number;
  throwMeters: number;
  angleDegrees: number;
  cosAngle: number;
  illuminanceLux: number;
  illuminanceFC: number;
}

export function computeLightDistance(
  mode: DistanceMeasureMode,
  intensityCandela: number,
  horizontalDistanceMeters: number,
  lampHeightOrAngle: number,
  targetHeightMeters = 0,
): LightDistanceResult {
  const invalid: LightDistanceResult = {
    valid: false,
    heightDiffZ: NaN,
    throwMeters: NaN,
    angleDegrees: NaN,
    cosAngle: NaN,
    illuminanceLux: NaN,
    illuminanceFC: NaN,
  };

  if (
    !Number.isFinite(intensityCandela) ||
    !Number.isFinite(horizontalDistanceMeters) ||
    !Number.isFinite(lampHeightOrAngle) ||
    intensityCandela <= 0 ||
    horizontalDistanceMeters <= 0
  ) {
    return invalid;
  }

  let heightDiffZ = 0;
  let throwMeters = 0;
  let angleDegrees = 0;
  let cosAngle = 0;

  if (mode === "height") {
    if (
      !Number.isFinite(targetHeightMeters) ||
      lampHeightOrAngle < 0 ||
      targetHeightMeters < 0
    ) {
      return invalid;
    }
    heightDiffZ = lampHeightOrAngle - targetHeightMeters;
    throwMeters = Math.sqrt(
      horizontalDistanceMeters * horizontalDistanceMeters +
        heightDiffZ * heightDiffZ,
    );
    cosAngle = horizontalDistanceMeters / throwMeters;
    angleDegrees =
      (Math.atan2(Math.abs(heightDiffZ), horizontalDistanceMeters) * 180) /
      Math.PI;
  } else {
    if (lampHeightOrAngle < 0 || lampHeightOrAngle >= 90) return invalid;
    angleDegrees = lampHeightOrAngle;
    const angleRadians = (angleDegrees * Math.PI) / 180;
    cosAngle = Math.cos(angleRadians);
    if (cosAngle <= 0) return invalid;
    throwMeters = horizontalDistanceMeters / cosAngle;
    heightDiffZ = horizontalDistanceMeters * Math.tan(angleRadians);
  }

  // E = (I * d) / T^3 = (I * cos(theta)) / T^2
  const illuminanceLux =
    (intensityCandela * horizontalDistanceMeters) / Math.pow(throwMeters, 3);

  return {
    valid: true,
    heightDiffZ,
    throwMeters,
    angleDegrees,
    cosAngle,
    illuminanceLux,
    illuminanceFC: illuminanceLux / LUX_PER_FOOT_CANDLE,
  };
}

// ============================================================================
// 2. Lux / Foot-Candle to Dimmer % & Stops
// ============================================================================

export type DimmerCalcMode = "find-percent" | "find-illuminance";

export interface DimmerPercentResult {
  valid: boolean;
  linearPercent: number;
  squareLawPercent: number;
  stopsDelta: number;
  ratioLabel: string;
  targetLux: number;
  targetFC: number;
  isOverMax: boolean;
}

export function computeDimmerPercent(
  mode: DimmerCalcMode,
  maxOutput: number,
  inputValue: number,
  unit: IlluminanceUnit,
): DimmerPercentResult {
  const invalid: DimmerPercentResult = {
    valid: false,
    linearPercent: NaN,
    squareLawPercent: NaN,
    stopsDelta: NaN,
    ratioLabel: "--",
    targetLux: NaN,
    targetFC: NaN,
    isOverMax: false,
  };

  if (
    !Number.isFinite(maxOutput) ||
    !Number.isFinite(inputValue) ||
    maxOutput <= 0 ||
    inputValue <= 0
  ) {
    return invalid;
  }

  const maxLux = unit === "lux" ? maxOutput : maxOutput * LUX_PER_FOOT_CANDLE;
  let targetLux = 0;
  let linearPercent = 0;

  if (mode === "find-percent") {
    targetLux = unit === "lux" ? inputValue : inputValue * LUX_PER_FOOT_CANDLE;
    linearPercent = (targetLux / maxLux) * 100;
  } else {
    linearPercent = inputValue;
    targetLux = maxLux * (linearPercent / 100);
  }

  const fraction = linearPercent / 100;
  const squareLawPercent = Math.sqrt(fraction) * 100;
  const stopsDelta = Math.log2(fraction);
  const isOverMax = linearPercent > 100;

  const ratio =
    fraction >= 1
      ? `${fraction.toFixed(1)}:1`
      : `1:${(1 / fraction).toFixed(1)}`;

  return {
    valid: true,
    linearPercent,
    squareLawPercent,
    stopsDelta,
    ratioLabel: ratio,
    targetLux,
    targetFC: targetLux / LUX_PER_FOOT_CANDLE,
    isOverMax,
  };
}

// ============================================================================
// 3. Foot-Candles / Lux to Fixture Watts (Spherical Cap Solid Angle Photometry)
// ============================================================================

export type LampTypeId = "hmi" | "led" | "tungsten" | "fluorescent" | "custom";

export interface LampTypeSpec {
  id: LampTypeId;
  label: string;
  efficacyLmPerW: number;
  opticalEfficiency: number;
  defaultKelvin: number;
}

export const LAMP_TYPE_SPECS: readonly LampTypeSpec[] = [
  {
    id: "hmi",
    label: "HMI (Daylight 5600K)",
    efficacyLmPerW: 90,
    opticalEfficiency: 0.45,
    defaultKelvin: 5600,
  },
  {
    id: "led",
    label: "LED Cinema (COB / Panel)",
    efficacyLmPerW: 110,
    opticalEfficiency: 0.6,
    defaultKelvin: 5600,
  },
  {
    id: "tungsten",
    label: "Tungsten / Halogen (3200K)",
    efficacyLmPerW: 22,
    opticalEfficiency: 0.45,
    defaultKelvin: 3200,
  },
  {
    id: "fluorescent",
    label: "Fluorescent / Tube",
    efficacyLmPerW: 75,
    opticalEfficiency: 0.55,
    defaultKelvin: 5600,
  },
  {
    id: "custom",
    label: "กำหนดเอง (Custom)",
    efficacyLmPerW: 90,
    opticalEfficiency: 0.5,
    defaultKelvin: 5600,
  },
] as const;

export interface FcToWattsResult {
  valid: boolean;
  wattsRequired: number;
  lumensRequired: number;
  candelaRequired: number;
  solidAngleSr: number;
  beamDiameterMeters: number;
  beamDiameterFeet: number;
  luxValue: number;
  fcValue: number;
  recommendedTierLabel: string;
}

const STANDARD_WATT_TIERS = [
  150, 300, 575, 650, 1000, 1200, 1800, 2500, 4000, 6000, 9000, 12000, 18000,
];

function getRecommendedWattTier(watts: number): string {
  const tier = STANDARD_WATT_TIERS.find((w) => w >= watts);
  if (!tier) return `> 18kW (ใช้หลายโคมรวมกัน ~${Math.ceil(watts / 1000)}kW)`;
  return tier >= 1000 ? `${tier / 1000}kW (${tier}W)` : `${tier}W`;
}

export function computeFcToWatts(
  illuminance: number,
  illuminanceUnit: IlluminanceUnit,
  distance: number,
  distanceUnit: DistanceUnit,
  beamAngleDeg: number,
  efficacyLmPerW: number,
  opticalEfficiency: number,
): FcToWattsResult {
  const invalid: FcToWattsResult = {
    valid: false,
    wattsRequired: NaN,
    lumensRequired: NaN,
    candelaRequired: NaN,
    solidAngleSr: NaN,
    beamDiameterMeters: NaN,
    beamDiameterFeet: NaN,
    luxValue: NaN,
    fcValue: NaN,
    recommendedTierLabel: "--",
  };

  if (
    !Number.isFinite(illuminance) ||
    !Number.isFinite(distance) ||
    !Number.isFinite(beamAngleDeg) ||
    !Number.isFinite(efficacyLmPerW) ||
    !Number.isFinite(opticalEfficiency) ||
    illuminance <= 0 ||
    distance <= 0 ||
    beamAngleDeg <= 0 ||
    beamAngleDeg >= 180 ||
    efficacyLmPerW <= 0 ||
    opticalEfficiency <= 0 ||
    opticalEfficiency > 1
  ) {
    return invalid;
  }

  const luxValue =
    illuminanceUnit === "lux" ? illuminance : illuminance * LUX_PER_FOOT_CANDLE;
  const distanceMeters =
    distanceUnit === "m" ? distance : distance / FEET_PER_METER;
  const halfAngleRad = ((beamAngleDeg / 2) * Math.PI) / 180;

  // Exact spherical cap solid angle: Omega = 2 * pi * (1 - cos(theta / 2))
  const solidAngleSr = 2 * Math.PI * (1 - Math.cos(halfAngleRad));
  const candelaRequired = luxValue * distanceMeters * distanceMeters;
  const lumensRequired = candelaRequired * solidAngleSr;
  const wattsRequired = lumensRequired / (efficacyLmPerW * opticalEfficiency);
  const beamDiameterMeters = 2 * distanceMeters * Math.tan(halfAngleRad);

  return {
    valid: true,
    wattsRequired,
    lumensRequired,
    candelaRequired,
    solidAngleSr,
    beamDiameterMeters,
    beamDiameterFeet: beamDiameterMeters * FEET_PER_METER,
    luxValue,
    fcValue: luxValue / LUX_PER_FOOT_CANDLE,
    recommendedTierLabel: getRecommendedWattTier(wattsRequired),
  };
}
