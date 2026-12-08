# Cinema Exposure & Gaffer Suite

A client-side cinematography and studio lighting calculator built with **Next.js 16 (App Router)**, **React 19**, **TypeScript**, and **Tailwind CSS v4**. Designed for cinematographers, gaffers, and lighting technicians to calculate camera exposure, photometric lighting setups, color temperature gels, HMI flicker-free shutter windows, and electrical loads in one unified workspace.

**Live Demo:** https://camera-settings.vercel.app

---

## Features

### 1. Exposure & Shutter (`ExposureSection` + `ExposurePreviewMonitor`)
- **Bidirectional Exposure Calculation (ISO 2720 Flat-Sensor Standard, `C = 250`)**:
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
- **Mired Shift & CTO/CTB Gel Recommender:** Computes `ΔMired = 10⁶ / K_target − 10⁶ / K_source`, recommends LEE Filters CTO/CTB combinations, estimates resulting Kelvin, and calculates light loss in stops.
- **Bi-Color LED Mixing:** Bidirectional Mired-weighted color mixing (`1 / K_mix = w_W / K_W + w_D / K_D`) with visual color temperature swatches.

### 4. Base HMI & Electrical Power Load (`PowerHmiTab`)
- **HMI Flicker-Free Checker:** Evaluates camera FPS and shutter speed against `50Hz` / `60Hz` line frequencies for Magnetic and Electronic ballasts, listing safe shutter angles and speeds (e.g., `172.8°` / `1/50s` at `24fps` on `50Hz`).
- **Base HMI Reference Table:** Quick specs and 1-click load additions for standard cinema HMIs (`575W` through `18kW`), LED, Tungsten, and custom fixtures.
- **Electrical Load & Breaker Sizing:** Calculates total real power (`W`), apparent power (`VA` / `kVA`), effective power factor, running current (`1-Phase` & `3-Phase`), staggered HMI strike current, **80% continuous breaker rule** utilization, and recommended generator `kVA`.

---

## Complete Formulas Reference

All formulas below match the exact implementations in `src/lib/photometry.ts`, `src/lib/color.ts`, `src/lib/power.ts`, and `src/components/ExposurePreviewMonitor.tsx`.

### 1. Exposure, Shutter & Live Preview

#### Calibration Constants
- Incident calibration constant (ISO 2720 flat sensor): $C = 250\ \text{lx}\cdot\text{s}$ (`INCIDENT_CONSTANT_C`)
- Reflected calibration constant: $K = 12.5\ \text{cd}\cdot\text{s/m}^2$ (`REFLECTED_CONSTANT_K`)
- Unit conversions: $1\ \text{fc} = 10.76\ \text{lx}$, $1\ \text{m} = 3.28084\ \text{ft}$

#### Photometric Exposure (`src/lib/photometry.ts`)
- **Forward Mode (`find-light` — from F-Stop $N$, Shutter $t$, ISO $S$):**
  $$\text{Lux} = \frac{N^2}{t} \times \frac{250}{S}, \qquad \text{FC} = \frac{25 \cdot N^2}{t \cdot S}$$
- **Inverse Mode (`find-aperture` — from Lux, Shutter $t$, ISO $S$):**
  $$N = \sqrt{\frac{\text{Lux} \cdot t \cdot S}{250}}, \qquad \text{FC} = \frac{\text{Lux}}{10.76}$$
- **Exposure Value ($\text{EV}$) & Reflected Luminance ($L$, $\text{cd/m}^2$):**
  $$\text{EV} = \log_2\!\left(\frac{N^2}{t}\right), \qquad L = \frac{2^{\text{EV}} \times 12.5}{S}$$
  *(Also displays integer-rounded EV luminance $L_{\text{round}} = \frac{2^{\text{round}(\text{EV})} \times 12.5}{S}$.)*
- **Exposure Status Thresholds:** $\text{EV} < 5.0$ = Under / Low Light, $5.0 \le \text{EV} \le 13.0$ = Optimal Studio Exposure, $\text{EV} > 13.0$ = Over / Harsh Light.

#### Shutter Angle $\leftrightarrow$ Shutter Speed (`src/lib/photometry.ts`)
$$t = \frac{\theta}{360^\circ \times \text{FPS}} \quad \Longleftrightarrow \quad \theta = t \times \text{FPS} \times 360^\circ$$

#### Live Viewfinder & Histogram Simulation (`src/components/ExposurePreviewMonitor.tsx`)
- **Exposure Delta:** $\Delta\text{EV} = \log_2(\text{Scene Lux} / \text{Camera Lux})$
- **Display Brightness:** $\text{Brightness} = \text{clamp}\!\left(1.38^{\text{clamp}(\Delta\text{EV},\,-4.2,\,3.6)},\ 0.16,\ 2.85\right)$
- **Depth-of-Field Background Blur:** $\text{Blur}_{\text{px}} = \text{clamp}\!\left(\frac{4.5}{N} - 0.55,\ 0,\ 3.8\right)$
- **High-ISO Film Grain ($\text{ISO} > 400$):** $\text{Grain} = \text{clamp}\!\left(0.085 \cdot \log_2(\text{ISO}/400),\ 0,\ 0.36\right)$
- **CRI Saturation ($\text{CRI} < 90$):** $\text{Sat}_{\text{CRI}} = \text{clamp}\!\left(0.5 + \frac{\text{CRI} - 40}{50} \cdot 0.5,\ 0.5,\ 1\right)$
- **64-Bin Gaussian Histogram:** Sum of 3 scene peaks (Shadows $0.24$, Midtones $0.50$, Highlights $0.74$) shifted horizontally by $\text{shift} = 0.135 \cdot \Delta\text{EV}$, with edge clipping alerts at $\Delta\text{EV} < -1.8$ (shadows) and $\Delta\text{EV} > 1.5$ (highlights).

---

### 2. Light Distance, Dimmer % & Foot-Candles to Watts (`src/lib/photometry.ts`)

#### Inverse Square Law (Light Distance)
- **Find Illuminance at New Distance ($E_2$):**
  $$E_2 = E_1 \left(\frac{d_1}{d_2}\right)^2$$
- **Find Required Distance for Target Illuminance ($d_2$):**
  $$d_2 = d_1 \sqrt{\frac{E_1}{E_2}}$$
- **Stop & Percentage Delta:**
  $$\Delta\text{Stops} = \log_2\!\left(\frac{E_2}{E_1}\right), \qquad \%\text{ Remaining} = \frac{E_2}{E_1} \times 100\%$$

#### Lux / Foot-Candle $\leftrightarrow$ Dimmer %
- **Illuminance $\to$ Linear Dimmer %:** $\text{Linear \%} = \frac{E_{\text{target}}}{E_{\max}} \times 100\%$
- **Linear Dimmer % $\to$ Illuminance:** $E_{\text{target}} = E_{\max} \times \frac{\text{Linear \%}}{100}$
- **Square-Law Console Curve & Stops** (where $f = \text{Linear \%} / 100$):
  $$\text{Square-Law \%} = \sqrt{f} \times 100\%, \qquad \Delta\text{Stops} = \log_2(f)$$

#### Foot-Candles / Lux $\to$ Fixture Watts (Spherical-Cap Solid Angle)
Given illuminance in Lux ($E_{\text{lx}}$), distance in meters ($d_{\text{m}}$), and half beam angle $\alpha = \frac{\theta}{2}$ (radians):
$$\Omega = 2\pi(1 - \cos\alpha)\ \text{sr}, \qquad I = E_{\text{lx}} \cdot d_{\text{m}}^2\ \text{cd}, \qquad \Phi = I \cdot \Omega\ \text{lm}$$
$$P\ (\text{W}) = \frac{\Phi}{\eta \times \eta_{\text{opt}}}, \qquad \text{Beam Diameter} = 2 d_{\text{m}} \tan\alpha$$

| Lamp Type | Default Efficacy $\eta$ (lm/W) | Default Optical Efficiency $\eta_{\text{opt}}$ |
| --- | --- | --- |
| HMI (5600K) | `90` | `0.45` |
| LED Cinema (COB / Panel) | `110` | `0.60` |
| Tungsten / Halogen (3200K) | `22` | `0.45` |
| Fluorescent / Tube | `75` | `0.55` |

---

### 3. Kelvin, Mired Shift & Bi-Color LED Mixing (`src/lib/color.ts`)

#### Mired Shift & CTO / CTB Gel Selection
$$M = \frac{10^6}{K}, \qquad \Delta M = \frac{10^6}{K_{\text{target}}} - \frac{10^6}{K_{\text{source}}}$$
- Positive $\Delta M$ = Warming (**LEE CTO**: `L204` Full `+159`, `L285` 3/4 `+124`, `L205` 1/2 `+109`, `L206` 1/4 `+64`, `L223` 1/8 `+26` Mired).
- Negative $\Delta M$ = Cooling (**LEE CTB**: `L201` Full `-137`, `L281` 3/4 `-112`, `L202` 1/2 `-78`, `L203` 1/4 `-35`, `L218` 1/8 `-18` Mired).
- **Resulting Kelvin & Stop Loss** (greedy stack of up to 2 LEE Filters layers):
  $$K_{\text{result}} = \frac{10^6}{M_{\text{source}} + \sum \Delta M_{\text{gel}}}, \qquad \text{Stop Loss} = \sum \text{StopLoss}_{\text{gel}}$$

#### Bi-Color LED Mired-Weighted Mixing
- **Forward (from channel intensities $I_W, I_D$ where $w_W = \frac{I_W}{I_W + I_D},\ w_D = \frac{I_D}{I_W + I_D}$):**
  $$M_{\text{mix}} = w_W \cdot \frac{10^6}{K_W} + w_D \cdot \frac{10^6}{K_D}, \qquad K_{\text{mix}} = \frac{10^6}{M_{\text{mix}}}$$
- **Reverse (required channel ratio for target $K$):**
  $$w_W = \frac{M_{\text{target}} - M_D}{M_W - M_D}, \qquad w_D = 1 - w_W$$

#### Kelvin $\to$ Visual RGB Hex (`kelvinToHex`)
Planckian locus approximation (Tanner Helland) with $T = \text{clamp}(K, 1000, 15000) / 100$:
- For $T \le 66$: $R = 255$, $G = 99.4708 \ln(T) - 161.1196$, $B = 0$ if $T \le 19$ else $138.5177 \ln(T - 10) - 305.0448$
- For $T > 66$: $R = 329.6987 (T - 60)^{-0.1332}$, $G = 288.1222 (T - 60)^{-0.0755}$, $B = 255$

---

### 4. Base HMI Flicker-Free & Electrical Power Load (`src/lib/power.ts`)

#### HMI Flicker-Free Safe Shutter
- AC light pulse frequency: $f_{\text{pulse}} = 2 f_{\text{AC}}$ (`100 Hz` for `50Hz`, `120 Hz` for `60Hz`).
- **Magnetic Ballast Safe Windows** ($k = 1, 2, 3, \dots$ while $\theta_{\text{safe}} \le 360^\circ$):
  $$t_{\text{safe}} = \frac{k}{2 f_{\text{AC}}}, \qquad \theta_{\text{safe}} = \frac{k \cdot \text{FPS} \cdot 360^\circ}{2 f_{\text{AC}}}$$
- **Magnetic Pass Condition:** With $c = t \cdot f_{\text{pulse}}$ and $n = \max(1, \text{round}(c))$, safe when $\frac{|c - n|}{n} \le 0.02$ ($\le 2\%$ tolerance).
- **Electronic Ballast:** Safe up to `100fps` in standard square-wave mode; requires High-Speed (`300Hz` / `1000Hz`) mode above `100fps`.

#### Electrical Load, Breaker 80% Rule & Generator Sizing
- **Total Real Power, Apparent Power & Effective Power Factor:**
  $$P_{\text{total}} = \sum (W_i \cdot \text{qty}_i)\ \text{W}, \qquad S_{\text{total}} = \sum \frac{W_i \cdot \text{qty}_i}{\text{PF}_i}\ \text{VA}, \qquad \text{PF}_{\text{eff}} = \frac{P_{\text{total}}}{S_{\text{total}}}$$
- **Running Current (1-Phase & 3-Phase):**
  $$I_{\text{1P}} = \frac{S_{\text{total}}}{V}, \qquad I_{\text{3P}} = \frac{S_{\text{total}}}{\sqrt{3} \cdot V_{\text{LL}}}$$
- **Staggered HMI Strike Current (striking largest single HMI while other loads run):**
  $$I_{\text{strike}} = \frac{S_{\text{total}} + \max_i\!\left(\frac{W_i}{\text{PF}_i}(\text{strike}_i - 1)\right)}{\text{divisor}}$$
- **80% Continuous Breaker Rule & Recommended Generator kVA (20% headroom):**
  $$I_{\text{safe}} = 0.8 \cdot I_{\text{breaker}}, \qquad \%\text{Load} = \frac{I_{\text{run}}}{I_{\text{breaker}}} \times 100\%, \qquad \text{Gen kVA} = \frac{\lceil (S_{\text{total}} / 1000 / 0.8) \times 10 \rceil}{10}$$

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
│   ├── KelvinColorTab.tsx           # Mired shift, LEE Filters gel recommender, and Bi-Color mixing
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
