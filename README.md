# AirSafe

AirSafe is a standalone, offline-first wildfire smoke, indoor air quality, respiratory mask, and DIY Corsi-Rosenthal clean-room planner built for Code for Humanity.

It runs as plain HTML, CSS, and JavaScript with zero npm dependencies, zero external fonts, zero external images, zero analytics, and no network service of its own. It can be opened directly as a file or served over local HTTP.

## What it does

- Converts PM2.5 and US AQI in both directions using the revised 2024 US EPA piecewise-linear PM2.5 breakpoints, including the May 2024 Good threshold of 9.0 µg/m³.
- Models a room as a well-mixed indoor volume with infiltration, envelope penetration, particle deposition, indoor source spikes, and any combination of commercial or DIY air cleaners.
- Solves the indoor mass-balance equation exactly with exponential decay rather than iterative Euler steps.
- Reports steady-state PM2.5, equivalent clean-air changes per hour, time to the Good and Moderate thresholds, end-of-run concentration, and percent reduction compared with the same room without filtration.
- Compares five-year commercial HEPA and Corsi-Rosenthal ownership costs per 100 CFM, including replacement filters and electricity.
- Includes a step-by-step Corsi-Rosenthal box shopping, assembly, cardboard shroud, and fan-safety checklist.
- Estimates effective inhaled PM2.5 and equivalent AQI for no mask, cloth, surgical, well-fitted KN95, and fit-tested N95 masks.
- Exports a CSV time series, CSV cost comparison, Markdown action brief, and strictly validated JSON backup.

## Opening the app

Direct file opening works:

1. Open `index.html` in a browser.
2. The service worker and manifest are intentionally skipped on the `file:` protocol because browsers reserve those features for HTTP or HTTPS.

For local HTTP opening, run any simple static server in this folder. One zero-dependency option is:

```sh
python3 -m http.server 8765 --bind 127.0.0.1
```

Then open the local server address shown by Python. When served over HTTP, `sw.js` caches the app for repeat offline visits.

## Testing

```sh
npm test
```

or directly:

```sh
node --test tests/airsafe.test.mjs
```

Syntax checks:

```sh
npm run check
```

The tests use only the built-in Node test runner. There are no dependencies to install.

## Model summary

The well-mixed mass-balance model uses:

```text
eACH = total CADR in CFM * 60 / room volume in ft³
L = infiltration ACH + deposition rate + eACH
Css = (infiltration ACH * penetration factor * outdoor concentration + indoor source rate / room volume) / L
C(t) = Css + (C0 - Css) * exp(-L * t)
```

Timed indoor sources are piecewise constant. The engine resets the concentration at the start and end of the spike and applies the same exact exponential solution to each constant-source segment.

The 5 or more eACH clean-room target is a planning target inspired by public clean-room guidance, not a guarantee of safety. Real buildings are not perfectly mixed, filter performance changes as filters load, and infiltration varies with wind, temperature, open doors, and mechanical ventilation.

## Built-in purifier assumptions

The commercial presets are planning examples, not endorsements:

- Small bedroom HEPA: 120 CFM, 35 W, `$120` upfront, `$35` filter each 12 months.
- Medium living-room HEPA: 240 CFM, 60 W, `$220` upfront, `$60` filter each 12 months.
- Large open-plan HEPA: 380 CFM, 90 W, `$360` upfront, `$90` filter each 12 months.
- School classroom HEPA: 450 CFM, 110 W, `$450` upfront, `$110` filter each 12 months.
- DIY Corsi-Rosenthal box: about 450 CFM on medium or 600 CFM on high, about `$65` upfront, `$40` filter set each 6 months.
- Single-filter MERV-13 box fan: 180 CFM, 55 W, `$30` upfront, `$15` filter each 6 months.

Electricity, runtime, filter interval, and custom purifier assumptions can be changed in the interface or the JSON backup.

## Privacy and offline behavior

AirSafe stores planner state only in the browser's local storage on the same device. It does not send input values, exported files, or usage data anywhere. JSON restore validates the snapshot kind, schema version, supported fields, scenario names, theme values, and model ranges before accepting a file.

## Health and safety honesty

AirSafe is an educational planning tool. It does not measure indoor air, diagnose illness, or replace medical advice, emergency guidance, or a qualified building professional. Mask percentages are approximate population-level planning values; real protection depends on fit, wear time, leakage, and correct use. Corsi-Rosenthal boxes should use a modern UL-listed fused box fan and should be kept stable, dry, clear of fabrics, and consistent with the fan manufacturer's instructions.

## AI disclosure

Built with AI-assisted coding and design tools; all equations, exports, offline behavior, and tests were implemented and verified locally.
