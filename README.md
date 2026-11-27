# Cinema Exposure & Gaffer Suite

A client-side cinematography and studio lighting calculator built with **Next.js 16 (App Router)**, **React 19**, **TypeScript**, and **Tailwind CSS v4**. Designed for cinematographers, gaffers, and lighting technicians to calculate camera exposure, photometric lighting setups, color temperature gels, HMI flicker-free shutter windows, and electrical loads in one unified workspace.

**Live Demo:** https://camera-settings.vercel.app

---

## Features

### 1. Exposure & Shutter (`ExposureSection` + `ExposurePreviewMonitor`)
- **Bidirectional Exposure Calculation (ISO 2720 Incident Dome, `C = 320`)**:
  - **Find Light (from F-Stop):** Calculates Illuminance (`Lux` and `Foot-Candles`), Light Value (`EV`), and Reflected Luminance (`cd/m²`).
  - **Find Aperture (from Lux):** Calculates required `F-Stop`, `EV`, `Foot-Candles`, and `Luminance`.
- **Shutter Speed / Shutter Angle Switch:** Toggle seamlessly between fraction shutter speeds (e.g., `1/48`, `1/50`, `1/120`) and cinema shutter angles + FPS (`t = Angle / (360 × FPS)`) with automatic value synchronization.
- **Interactive Viewfinder & Live Histogram:**
  - Real-time 16:9 simulated camera monitor reacting to exposure delta (`ΔEV` vs. adjustable `Scene Lux`), Kelvin lighting tint, F-Stop background depth-of-field blur, high-ISO film grain, CRI color saturation, and **LUT Preview (Rec.709) / Log Flat** toggle.
  - 64-bin live exposure histogram (`SHADOWS ← → HIGHLIGHTS`) with shadow/highlight clipping indicators.
- **EV 0–17 Scene Reference & ND Filter Guide:** Matches computed EV to real-world lighting scenarios and provides quick ND filter recommendations.
- **Shot History & CSV Export:** Stores shot logs in `localStorage` (`clumsyz_v32_logs`) with save, inline rename, delete, clear all, and **UTF-8 BOM CSV export** (Microsoft Excel compatible with formula-injection protection).

### 2. Light Distance, Dimmer % & Foot-Candles to Watts (`LightingDistanceTab`)
- **Inverse Square Law (Light Distance):** Solve for illuminance at a new distance (`E₂ = E₁ × (d₁ / d₂)²`) or required distance for a target illuminance (`d₂ = d₁ × √(E₁ / E₂)`), supporting `Lux`/`FC` and `m`/`ft` with stop-delta readouts.
- **Lux / FC ↔ Dimmer %:** Converts between illuminance and both **Linear %** (physical light output) and **Square-Law %** (console/eye-perceived curve), plus stop delta and key-to-fill ratios.
- **Foot-Candles / Lux → Fixture Watts:** Computes luminous intensity (`cd`), beam diameter, spherical-cap solid angle (`Ω = 2π(1 − cos(θ/2))`), luminous flux (`lm`), estimated electrical watts, and recommended standard fixture tier across HMI, LED, Tungsten, Fluorescent, or custom specs.
- Supports 1-click **Pull from Exposure** sync.

### 3. Kelvin & Color Gel (`KelvinColorTab`)
- **Mired Shift & CTO/CTB Gel Recommender:** Computes `ΔMired = 10⁶ / K_target − 10⁶ / K_source`, recommends Rosco Cinegel CTO/CTB combinations, estimates resulting Kelvin, and calculates light loss in stops.
- **Bi-Color LED Mixing:** Bidirectional Mired-weighted color mixing (`1 / K_mix = w_W / K_W + w_D / K_D`) with visual color temperature swatches.

### 4. Base HMI & Electrical Power Load (`PowerHmiTab`)
- **HMI Flicker-Free Checker:** Evaluates camera FPS and shutter speed against `50Hz` / `60Hz` line frequencies for Magnetic and Electronic ballasts, listing safe shutter angles and speeds (e.g., `172.8°` / `1/50s` at `24fps` on `50Hz`).
- **Base HMI Reference Table:** Quick specs and 1-click load additions for standard cinema HMIs (`575W` through `18kW`), LED, Tungsten, and custom fixtures.
- **Electrical Load & Breaker Sizing:** Calculates total real power (`W`), apparent power (`VA` / `kVA`), effective power factor, running current (`1-Phase` & `3-Phase`), staggered HMI strike current, **80% continuous breaker rule** utilization, and recommended generator `kVA`.

---

## Core Photometric & Electrical Formulas

| Module | Formula |
| --- | --- |
| Incident Illuminance | `Lux = (320 × N²) / (t × ISO)`, `FC = Lux / 10.76` |
| Aperture (Inverse) | `N = √((Lux × t × ISO) / 320)` |
| Light Value (EV) | `EV = log₂(Lux / 2.5)` |
| Reflected Luminance | `L = (N² × 12.5) / (t × ISO)` (`cd/m²`) |
| Shutter Angle | `t = θ / (360 × FPS)` |
| Inverse Square Law | `E₂ = E₁ × (d₁ / d₂)²`, `ΔStops = 2 × log₂(d₁ / d₂)` |
| Solid Angle Photometry | `I = E × d²`, `Ω = 2π(1 − cos(θ / 2))`, `W = (I × Ω) / (η × η_opt)` |
| Mired Shift | `ΔMired = (10⁶ / K_target) − (10⁶ / K_source)` |
| Electrical Current | `I₁P = W / (V × PF)`, `I₃P = W / (√3 × V × PF)` |

---

## Project Structure

```text
src/
├── app/
│   ├── globals.css                  # Tailwind v4 setup and dark zinc theme styles
│   ├── layout.tsx                   # Root layout, fonts (Geist / Geist Mono), and metadata
│   └── page.tsx                     # Root page rendering CalculatorWorkspace
├── components/
│   ├── CalculatorWorkspace.tsx      # 4-tab container with cross-tab Exposure state sync
│   ├── ExposureSection.tsx          # Exposure calculator, presets, shot history, and CSV export
│   ├── ExposurePreviewMonitor.tsx   # Interactive 16:9 SVG viewfinder and live histogram
│   ├── LightingDistanceTab.tsx      # Inverse Square Law, Dimmer %, and FC-to-Watts calculators
│   ├── KelvinColorTab.tsx           # Mired shift, Rosco gel recommender, and Bi-Color mixing
│   └── PowerHmiTab.tsx              # HMI flicker-free checker, HMI specs, and power load sheet
└── lib/
    ├── photometry.ts                # Exposure, shutter, distance, dimmer, and solid-angle math
    ├── color.ts                     # Mired, CTO/CTB gel matching, Bi-Color mixing, Kelvin-to-Hex
    └── power.ts                     # HMI presets, flicker-free evaluation, and electrical load math
```

---

## Tech Stack

- **Framework:** [Next.js 16](https://nextjs.org/) (App Router)
- **UI Library:** [React 19](https://react.dev/)
- **Language:** [TypeScript 5](https://www.typescriptlang.org/) (strict mode)
- **Styling:** [Tailwind CSS v4](https://tailwindcss.com/)
- **Icons:** [Lucide React](https://lucide.dev/)
- **Persistence:** Browser `localStorage` (no backend required)

---

## Getting Started

### Prerequisites
- Node.js 20+ and npm

### Installation & Local Development

```bash
npm install
npm run dev
```

Open http://localhost:3000 in your browser.

### Build & Quality Checks

```bash
# Type check
npx tsc --noEmit

# Lint
npm run lint

# Production build
npm run build
npm start
```

---

## Deployment

This project is configured for automatic deployments on [Vercel](https://vercel.com/) using the **Next.js** framework preset. Pushing to `main` triggers a production build and updates https://camera-settings.vercel.app.
