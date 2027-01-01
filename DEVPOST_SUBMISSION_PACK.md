# AirSafe: Devpost Submission Pack

**Hackathon:** Clean Air Track (unihacks)
**Live Demo:** https://aariv.xyz/airsafe/
**Repository:** https://github.com/draarivpatel-ui/airsafe
**Demo Video:** https://youtu.be/5t6mPHEaz44
**Deadline:** January 25, 2027
**License:** MIT

> **Educational boundary.** AirSafe is an educational planning tool. It does not measure indoor air, diagnose illness, or replace medical advice, emergency guidance, or a qualified building professional. All purifier CADR ratings, prices, filter dust holding capacities, and mask percentages are planning assumptions, not vendor quotes or lab measurements.

There is wildfire smoke outside. What are the students breathing inside the classroom?

Try it. Open https://aariv.xyz/airsafe/. The first example is a classroom with an outdoor air quality index of 165, which is Unhealthy. With two homemade air cleaners running, the air inside settles at 19, which is Good. Now press Remove under the cleaners. It settles at 119, Unhealthy for Sensitive Groups.

Two boxes are not always enough. Across 27 cases (tight, average, and leaky rooms across nine smoke levels from AQI 50 to 400, reproducible with `node scripts/aqi-sweep.mjs`), two boxes are enough in 18 of 27 cases, and a leaky room in very heavy smoke takes up to 8.

AirSafe calculates this from the numbers you type in. It does not measure your air.

## Project Summary

**Title:** AirSafe: Offline Wildfire Smoke Classroom and Clean-Room Planner

**Tagline:** Smoke outside, windows closed. Is that enough? See what the air inside settles at and how many homemade filter boxes you need.

**Short Description (270 characters):**
AirSafe is an offline wildfire smoke planner for classrooms: exact mass-balance PM2.5 modeling, DIY Corsi-Rosenthal sizing, 24-hour smoke and multi-day filter-loading simulation, 5-year cost comparison, and mask estimates. Zero backend, zero tracking, zero dependencies.

## The Problem

Wildfire smoke events are increasing in frequency and severity. Teachers and school administrators need to make fast decisions about classroom safety, but existing tools require internet connectivity, account creation, or expensive air quality monitors. During a smoke event, a teacher needs to know three things immediately: is this classroom OK right now, how many DIY air cleaners do I need, and is outdoor recess safe? During a multi-day event, they also need to know when their filters will load up and stop working. Existing solutions do not answer these questions in plain language, work offline, or respect privacy.

## The Solution

AirSafe is a fully self-contained static web application that runs entirely in the browser with zero backend, zero external dependencies, and full offline support via a service worker. It solves the indoor mass-balance equation exactly with closed-form exponential decay and answers plain-English questions at the top of every result.

### Core Features

1. **Classroom Safety Verdict**: Opens on a classroom with outdoor AQI 165 and immediately reports peak indoor PM2.5, when the room first reaches the Good range (9.0 ug/m3 per revised 2024 EPA breakpoints), and when it stays there. Cooking spikes can push a room back out of Good, so first-time-alone can mislead.

2. **Exact Mass-Balance Engine**: Models a room as a well-mixed indoor volume with infiltration, envelope penetration, particle deposition, indoor source spikes, and any combination of commercial or DIY air cleaners. Solves the ODE exactly with exponential decay rather than iterative Euler steps. Reports steady-state PM2.5, equivalent clean-air changes per hour (eACH), first time to Good and Moderate thresholds, end-of-run concentration, and percent reduction vs no filtration.

3. **Corsi-Rosenthal Box Planner**: Computes the smallest number of DIY boxes needed to achieve 5+ eACH and keep settled PM2.5 in the Good range, using the EPA-measured 401 CFM per box (not higher planning presets). Includes step-by-step shopping, assembly, cardboard shroud, and fan-safety checklist.

4. **24-Hour Smoke Event Simulator (v9)**: Four realistic presets (Wildfire Plume Surge, Overnight Inversion Trap, Rush-Hour Traffic Corridor, Extreme Smoke Day). Exact closed-form exponential step integration across 24 hourly steps comparing outdoor PM2.5, indoor with windows closed only, and indoor with active filtration. Pure-DOM SVG curve chart with EPA Good (9.0) and Unhealthy (55.5) threshold guides, interactive hour scrubber with keyboard support and aria-live readout, three live telemetry cards (peak indoor PM2.5 avoided, 24-hour cumulative exposure avoided in ug*h/m3 and percent, time to return below 9.0 ug/m3). OWASP-safe CSV export and print card summary. Honestly shows "Stays above 9.0" when the room does not clear.

5. **Multi-Room School Fleet Rollout (v8)**: Plans 1 to 60 classrooms with a budget cap. Computes DIY Corsi-Rosenthal vs commercial HEPA upfront cost, year-by-year filter and electricity cost, total 5-year cost, exact dollar savings, and how many rooms fit inside the budget, all derived from the active room's exact CADR and unit counts. Inline SVG 5-year cumulative cost chart. Included in print card and CSV export.

6. **5-Year TCO and Noise-vs-CADR Comparator (v10)**: Compares three clean-air options over 5 years: Commercial True HEPA (240 CFM, a smaller unit at about $567 over 5 years), DIY Corsi-Rosenthal MERV-13 Box (450 CFM, about $559 over 5 years), and HVAC MERV-13 Upgrade (200 CFM). Because the single commercial HEPA unit in that comparator is smaller, the fleet rollout planner gives the fair matched-output comparison: sized for the same clean air in a classroom, DIY costs about $1,118 against $2,173 over five years -- half the price, although the upfront parts alone look like a seventh ($130 against $900). Computes exact upfront cost, replacement filter cadence (normal vs accelerated wildfire-smoke season), electricity draw from watts times hours times kWh rate, exact CADR delivery, cost per 100 CFM, and annual CADR per dollar. Four clickable scenario presets (Standard Classroom, Smoke-Season Family Room, Quiet Bedroom Night Mode, Tight Budget Starter). Honest acoustic dBA trade-off disclosure beside every figure. Pure-DOM SVG cumulative-cost and annual-CADR-per-dollar charts. OWASP-safe CSV export and beforeprint summary.

7. **Smoke Event Filter-Loading and Replacement Estimator (v11, extended in v13)**: Couples the same well-mixed mass-balance ODE to a filter dust-loading model across timelines from 24 hours to a full 90-day smoke season. Tracks cumulative particle mass captured by each filter in grams, computes delivered CADR degradation as filters load (linear degradation model), reports the lowest eACH during the event, determines the minimum purifier count that holds the 5 eACH target with degradation and mid-event swaps, and schedules exact filter replacement times when loading crosses the 80 percent threshold. Six smoke timeline presets (24h Plume Surge, 48h Extreme Smoke, 72h Smoke Siege, 7-Day Smoke Wave, 30-Day Smoke Season at 720 h, 90-Day Smoke Season at 2160 h; season timelines repeat 7-day waves with clean breaks as deterministic planning patterns, not forecasts). Four filter type presets with smoke-adjusted dust holding capacities (compact 15 g, MERV-13 1 inch 30 g, MERV-13 4 inch 90 g, True HEPA H13 60 g; lab ASHRAE 52.2 ratings use test dust, while fine smoke particles surface-load media far faster, and smoke-event guidance advises replacement every few weeks). A filter-state selector (fresh 0%, mid-season 50%, late-season 75% initial loading) models filters already part-way through their life. Shipped workflows genuinely cross the replacement threshold (a late-season compact filter during a 7-day wave, the default CR filter late-season over a 30-day season, the default CR filter mid-season over a 90-day season), while fresh filters at UI defaults honestly report no swap on every shipped timeline. With the default MERV-13 1 inch filter no single control change alone fires a swap, so a one-click preset button (30-Day Season + Late-Season Filter) loads a verified swap-triggering combination and a judge sees a real replacement marker and effective CADR drop in one click. Particle mass multiplier (default 2.0) accounts for total suspended particles versus PM2.5 alone. Pure-DOM SVG CADR degradation chart with rated-CADR reference line and replacement event markers. OWASP-safe CSV export of the full hourly timeline with per-unit loading columns. Beforeprint summary. All dust holding capacities and degradation curves are planning assumptions, not lab measurements.

8. **Multi-Day Wildfire Siege and Filter-Swap Countdown Planner (v13)**: Runs the filter-loading engine over a 7-day severe siege, a 14-day intermittent plume, or a 30-day seasonal haze for the active room, and compares no purifier, a never-swapped filter, and a scheduled swap plan. The timeline stacks indoor PM2.5 over effective CADR, marks each swap hour, and draws the jump back to full CADR. It reports safe indoor hours (at or below 35.4 ug/m3), PM2.5 dose avoided, filter cost, and a countdown to the next swap. One click compares DIY Corsi-Rosenthal boxes with commercial HEPA, including cost per added safe hour with and without the purchase price. In the default 7-day siege with late-season filters, two boxes need a swap at hour 133 (`$80`), and swapping earlier at 50 percent loaded costs the same and keeps 69.9 more safe hours. Fresh filters honestly show no swap due. It is a well-mixed single-zone planning model with an assumed dust-holding curve, not a certified room monitor.

9. **PM2.5 and AQI Converter**: Bidirectional conversion using the revised 2024 US EPA piecewise-linear PM2.5 breakpoints, including the May 2024 Good threshold of 9.0 ug/m3. Beyond-scale disclosure for AQI values above 500.

10. **Mask Effectiveness Estimator**: Estimates effective inhaled PM2.5 and equivalent AQI for no mask, cloth (25%), surgical (55%), well-fitted KN95 (85%), and fit-tested N95 (95%). All percentages are labeled as planning assumptions rounded from Kodros et al. GeoHealth (2021), with honest disclosure that real protection depends on fit, wear time, and leakage.

11. **Zero-Backend Shareable Room Plan Links (v7)**: One-click copy encodes the active planner inputs into a validated `#room=` URL hash. Strict key whitelist, rejects unknown fields and prototype pollution keys, validates every numeric range, silently dismisses malformed payloads at boot with zero console errors. Nothing is sent to a server.

12. **Ink-Friendly Print Card (v7)**: One-page air safety and filter schedule card with current outdoor AQI (including beyond-scale disclosure above AQI 500), indoor projected PM2.5 and air changes, recommended purifier CADR, five-year filter replacement schedule with cost breakdown, smoke event summary, TCO comparison, filter-loading estimate, and educational boundary notice.

13. **Multi-Format Export**: CSV time series, CSV commercial-vs-DIY cost comparison, CSV multi-room fleet rollout budget, CSV 24-hour smoke timeline, CSV 5-year TCO, CSV filter-loading timeline, CSV siege plan, Markdown action brief, and strictly validated JSON backup with schema version checking.

## Judging Criteria Alignment

### Technical Complexity

- **Exact closed-form solution**: The indoor mass-balance ODE is solved analytically with exponential decay, not numerical iteration. Between source changes the curve only rises or only falls, so threshold-crossing times are solved exactly.
- **Coupled filter-loading physics (v11)**: The filter-loading estimator couples the mass-balance ODE to a dust-loading model. Each hour, indoor concentration is solved exactly with the start-of-hour CADR, then each filter's captured mass updates using the average indoor concentration over the step. Delivered CADR degrades linearly with loading fraction. This is a first-order explicit coupling of two physical processes, deterministic and stable at the hourly step size.
- **Revised 2024 EPA breakpoints**: Implements the May 2024 US EPA piecewise-linear PM2.5-to-AQI conversion including the new 9.0 ug/m3 Good threshold.
- **Cumulative dose integration**: The 24-hour simulator integrates inhaled dose exactly: `dose = Css * dt + (C0 - Css) * (1 - exp(-L * dt)) / L`.
- **Minimum purifier search with degradation (v11)**: Deterministic incremental search re-simulates the full timeline for each candidate purifier count, accounting for CADR degradation and mid-event filter swaps, until the lowest eACH across every hour meets the target.
- **Zero external dependencies**: No CDNs, no frameworks, no external fonts, no analytics. Plain HTML, CSS, and classic JavaScript (UMD pattern, zero dependencies).

### Innovation

- **Plain-English answers first**: Opens on a classroom scenario with the three key answers (is it OK, how many boxes, is recess OK) at the top of the results, not buried in charts.
- **Honest beyond-scale disclosure**: Extreme Smoke Day preset sustained above 350 ug/m3 produces outdoor AQI values beyond the EPA 0-500 scale, labeled as beyond scale wherever they appear.
- **DIY vs commercial honesty**: Uses the EPA-measured 401 CFM for Corsi-Rosenthal box counting (not the higher 450/600 CFM planning presets), and discloses that a UC Davis case study estimated only 165 to 239 CFM for its build.
- **5+ eACH target with caveats**: Uses the CDC/NIOSH 5 eACH recommendation while explicitly disclosing that CDC says it will not guarantee safe air and ASHRAE does not endorse 5 as a performance target.
- **Honest filter-loading timescales (v11)**: PM2.5 mass concentrations are small in absolute terms, so measurable CADR degradation typically requires multi-day events or severely under-filtered rooms. The estimator reports honestly when no replacement is needed within the modeled window rather than manufacturing urgency.

### Impact

- **Accessibility**: Free, open-source (MIT), runs on any device with a browser. No installation, no cost, no account required. Works fully offline after first visit.
- **Educational equity**: Schools in low-income areas can build DIY Corsi-Rosenthal boxes at roughly 1/7th the upfront cost of commercial HEPA units ($130 vs $900 per room) and roughly half the 5-year total cost ($1,118 vs $2,173 per room). The fleet rollout planner shows exact 5-year savings. The filter-loading estimator helps schools plan filter replacement schedules during prolonged smoke events.
- **Privacy first**: All state stored in browser localStorage. No data ever leaves the device. Share links encode state in the URL hash with zero server involvement.
- **Real-world relevance**: Directly addresses the increasing frequency of wildfire smoke events affecting schools nationwide, including the often-overlooked problem of filter degradation during multi-day events.

### Execution

- **370 deterministic tests** passing with 0 failures (`npm test`), covering the mass-balance engine, PM2.5/AQI conversion, box counting, 27-case room-leakiness x AQI sweep (`node scripts/aqi-sweep.mjs`: 18 of 27 cases with 2 boxes, up to 8 in a leaky room at AQI 400), 24-hour simulation, TCO comparator, fleet rollout, filter-loading estimator, filter-life horizons and replacement reachability, multi-day siege and swap planning, CSV/JSON export, share-link round-trip with hostile payload fuzzing, print card content, and service worker cache scoping.
- **Static syntax checks** (`npm run check`) validate all 8 JavaScript files.
- **Zero external runtime URLs**: Verified by automated scan. The only URLs are W3C XML namespace identifiers and documentation hyperlinks in the page footer; no external resources are fetched.
- **PWA ready**: Service worker `airsafe-v21` cache with prefix-scoped cleanup, `ignoreSearch` cache reads, synchronous `waitUntil`-guarded cache writes, and `skipWaiting`/`clients.claim` lifecycle.
- **WCAG AA accessible**: 44px minimum touch targets on narrow viewports, semantic HTML, keyboard-operable controls, aria-live regions, light/dark themes, `prefers-reduced-motion` support.

### Presentation

- **Clean editorial design**: Light and dark themes with careful typography and spacing. Plain answers highlighted at the top.
- **Pure-DOM SVG charts**: 24-hour smoke curves, 5-year cumulative cost charts, annual-CADR-per-dollar charts, and CADR degradation curves built exclusively with `createElementNS` and `textContent` (zero innerHTML).
- **Print integration**: One-page ink-friendly filter schedule card via `beforeprint` listener, now including the filter-loading and replacement summary.
- **Professional documentation**: Comprehensive README with full sources and assumptions table, this submission pack, and inline code comments.

## Technology Stack

- Classic JavaScript (UMD pattern, zero dependencies)
- HTML5 with semantic markup
- CSS custom properties for theming
- Service Worker API for offline PWA
- Node.js built-in test runner (node:test)
- Zero runtime dependencies

## Testing

```
Run with:
npm test        # 370 deterministic tests (0 failures)
npm run check   # Syntax check on all 7 JS files
```

Test coverage includes:
- Mass-balance engine: steady-state, exponential decay, threshold crossing times, source spike handling
- PM2.5/AQI bidirectional conversion across all 2024 EPA breakpoints
- Corsi-Rosenthal box counting with 401 CFM EPA-measured rate
- 24-hour smoke event simulation with exact dose integration
- 5-year TCO comparator with filter cadence and electricity costs
- Multi-room fleet rollout with budget constraints
- Filter-loading estimator: coupled ODE integration, CADR degradation, replacement scheduling, minimum purifier search, particle mass multiplier scaling, determinism, input validation
- Siege planner: engine parity, CADR recovery at each swap, safe hours and dose against a fine numerical integration, cost math, countdown, and panel wiring
- CSV export with OWASP formula-injection neutralization
- JSON backup with schema validation
- Share-link hash round-trip with 50+ hostile payload fuzzing
- Print card content accuracy
- Service worker cache scoping and lifecycle

## AI-Assisted Development Disclosure

AI coding tools wrote most of the code and tests.

## Sources and Assumptions

| Number in AirSafe | Where it comes from |
| --- | --- |
| PM2.5 and AQI breakpoints | EPA 2024 AQI fact sheet (epa.gov) |
| 5 or more eACH | CDC and NIOSH ventilation guidance; ASHRAE Standard 241 sets 40 CFM per person for infection risk instead |
| 401 CFM per Corsi-Rosenthal box | EPA smoke tests of DIY air cleaners: 401 +/- 31 for four 1-inch MERV-13 filters with shroud |
| 450 and 600 CFM box presets | Planning assumptions, higher than EPA result; UC Davis case study estimated 165 to 239 CFM |
| Mask percentages (cloth 25%, surgical 55%, N95 95%) | Planning assumptions rounded from Kodros et al. GeoHealth (2021) Table 2 |
| KN95 85% | Assumption; no smoke test of KN95 masks was found |
| Commercial HEPA CADR, watts, prices | Planning assumptions, not measurements of specific products |
| Outdoor recess bands | Washington State Department of Health guide 334-332 |
| Building leakage, penetration, deposition | Planning assumptions changeable in the app |
| Filter-loading DHC (15 g compact / 30 g MERV-13 1 inch / 90 g MERV-13 4 inch / 60 g HEPA H13) | Smoke-adjusted planning assumptions by filter class; lab ASHRAE 52.2 ratings use test dust, while fine smoke particles surface-load media far faster |
| Filter-loading filter states (fresh 0% / mid-season 50% / late-season 75%) | Planning assumptions for filters already part-way through their life when the window begins |
| Filter-loading timelines (24h to 90-day season, 2160 h max) | Deterministic planning patterns; season timelines repeat 7-day waves with clean breaks, not forecasts |
| Siege timelines (7, 14, 30 days) | Deterministic planning patterns, not forecasts; box capacity is 30 g per four-filter set, HEPA 60 g per unit |
| Filter-loading particle mass multiplier (2.0) | Planning assumption within the published 1.5 to 3 times range for total suspended particles versus PM2.5 during wildfire smoke |
| Filter-loading linear CADR degradation | Simplification of the real pressure-drop curve; real degradation is nonlinear and fan-curve dependent |

## Installation and Usage

No installation required. Visit https://aariv.xyz/airsafe/ in any modern browser.

To run locally:
```bash
git clone https://github.com/draarivpatel-ui/airsafe.git
cd airsafe
python3 -m http.server 8765 --bind 127.0.0.1
# Open the local server address shown by Python
```

Direct file opening (opening index.html directly) also works. The service worker and manifest are intentionally skipped on the `file:` protocol.

## Repository Layout

```
index.html              Single-page app, semantic HTML
styles.css              Light + dark themes, @media print card
manifest.webmanifest    PWA manifest
sw.js                   Scoped service worker (airsafe-v21 cache)
icon.svg                App icon
.nojekyll               GitHub Pages static site support
LICENSE                 MIT
README.md               Full documentation with sources
DEVPOST_SUBMISSION_PACK.md  This file
src/
  air_engine.js         Mass-balance engine, AQI conversion, box planner
  tco_comparator.js     5-year TCO and noise-vs-CADR comparator
  smoke_load_estimator.js  Filter-loading and replacement estimator (v11)
  siege_planner.js      Multi-day siege and filter-swap planner (v13)
  app.js                UI wiring, charts, exports, share links
tests/
  airsafe.test.mjs      370 deterministic tests
```

## License

MIT License. See LICENSE file for details.
