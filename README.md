# AirSafe

Smoke outside, windows closed. Is that enough? See what the air inside settles at and how many homemade filter boxes you need.

There is wildfire smoke outside. What are the students breathing inside the classroom?

Try it. Open https://aariv.xyz/airsafe/. The first example is a classroom with an outdoor air quality index of 165, which is Unhealthy. With two homemade air cleaners running, the air inside settles at 19, which is Good. Now press Remove under the cleaners. It settles at 119, Unhealthy for Sensitive Groups.

Two boxes are not always enough. Across 27 cases (tight, average, and leaky rooms across nine smoke levels from AQI 50 to 400, reproducible with `node scripts/aqi-sweep.mjs`), two boxes are enough in 18 of 27 cases, and a leaky room in very heavy smoke takes up to 8.

AirSafe calculates this from the numbers you type in. It does not measure your air.

AirSafe helps a teacher or principal on a smoky day. It answers three questions in plain English: is this classroom OK, how many Corsi-Rosenthal boxes should we build, and is outdoor recess OK? It was built for **unihacks**, Clean Air track.

It runs as plain HTML, CSS, and JavaScript with zero npm dependencies, zero external fonts, zero external images, zero analytics, and no network service of its own. It can be opened directly as a file or served over local HTTP.

- [Live Demo](https://aariv.xyz/airsafe/)
- [Public Repo](https://github.com/draarivpatel-ui/airsafe)
- [Demo Video](https://youtu.be/5t6mPHEaz44)

## What it does

- Opens on a classroom with an outdoor AQI of 165 and puts the three answers at the top of the results.
- Reports the peak indoor PM2.5, when the room first reaches the Good range, and when it stays there. Cooking can push a room back out of Good, so the first time alone can mislead.
- Converts PM2.5 and US AQI in both directions using the revised 2024 US EPA piecewise-linear PM2.5 breakpoints, including the May 2024 Good threshold of 9.0 µg/m³.
- Models a room as a well-mixed indoor volume with infiltration, envelope penetration, particle deposition, indoor source spikes, and any combination of commercial or DIY air cleaners.
- Solves the indoor mass-balance equation exactly with exponential decay rather than iterative Euler steps.
- Reports steady-state PM2.5, equivalent clean-air changes per hour, first time to the Good and Moderate thresholds, end-of-run concentration, and percent reduction compared with the same room without filtration.
- Compares five-year commercial HEPA and Corsi-Rosenthal ownership costs per 100 CFM, including replacement filters and electricity.
- Plans a multi-room school fleet rollout for 1 to 60 classrooms with a budget cap. Both fleets are standalone from-scratch purchases sized against the same shared room requirement: the smallest clean-air delivery that reaches 5 air changes per hour and holds the settled room at or below 9.0 µg/m³, computed by inverting the steady-state solver. DIY uses the EPA-measured 401 CFM per box; commercial uses the 450 CFM classroom HEPA preset. Computes upfront cost, year-by-year filter and electricity cost, total 5-year cost, exact dollar savings (labeled "DIY costs more" when negative), cost per 100 CFM using each fleet's actual delivered flow, and how many rooms fit inside the budget. Renders an inline SVG 5-year cumulative cost chart and includes the summary in the print card and CSV export. When either strategy needs more than 20 units per room, the comparison is honestly unavailable and the main room forecast is retained.
- Simulates a full 24-hour smoke event with four realistic presets (Wildfire Plume Surge, Overnight Inversion Trap, Rush-Hour Traffic Corridor, Extreme Smoke Day). Uses exact closed-form exponential step integration of the same mass-balance ODE across 24 hourly steps, comparing outdoor PM2.5, indoor PM2.5 with windows closed only, and indoor PM2.5 with the active filtration plan. Renders a pure-DOM SVG curve chart with EPA Good (9.0) and Unhealthy (55.5) threshold guides, an interactive hour scrubber with keyboard support and an aria-live readout, and three live telemetry cards: peak indoor PM2.5 avoided, 24-hour cumulative exposure avoided in µg·h/m³ and percent, and time to return below 9.0 µg/m³ after the plume subsides (honestly showing "Stays above 9.0" when it does not clear). Exports an OWASP-safe CSV of the full timeline and includes a concise summary in the print card.
- Compares three clean-air options over a 5-year horizon in a deterministic Total Cost of Ownership (TCO) and noise-vs-CADR comparator: Commercial True HEPA (240 CFM, a smaller unit at about $567 over 5 years), DIY Corsi-Rosenthal MERV-13 Box (450 CFM, about $559 over 5 years), and HVAC MERV-13 Upgrade (200 CFM). Because the single commercial HEPA unit in that table is smaller, the fleet rollout planner also gives the fair matched-output comparison: sized for the same clean air in a classroom, DIY costs about $1,118 against $2,173 over five years -- half the price, although the upfront parts alone look like a seventh ($130 against $900). Computes exact upfront cost, replacement filter cadence (normal versus accelerated wildfire-smoke season), electricity draw from watts times hours times kWh rate, exact CADR delivery, cost per 100 CFM, and annual CADR per dollar. Includes four clickable scenario presets (Standard Classroom, Smoke-Season Family Room, Quiet Bedroom Night Mode, Tight Budget Starter), honest acoustic dBA trade-off disclosure beside every figure, pure-DOM SVG cumulative-cost and annual-CADR-per-dollar charts, OWASP-safe CSV export, and a beforeprint summary. All figures are planning assumptions, not vendor quotes or lab measurements.
- Models filter dust loading during smoke events (v11, extended in v13). Couples the same well-mixed mass-balance ODE to a filter dust-loading model across timelines from 24 hours to a full 90-day smoke season. Tracks cumulative particle mass captured by each filter, computes delivered CADR degradation as filters load, reports the lowest eACH during the event, determines the minimum purifier count that holds the 5 eACH target with degradation, and schedules exact filter replacement times when loading crosses the threshold. Includes six smoke timeline presets (24h, 48h, 72h, 7-day, 30-day season, 90-day season), four filter type presets (compact, MERV-13 1 inch, MERV-13 4 inch, True HEPA H13), a filter-state selector (fresh, mid-season, late-season) for filters already part-way through their life, a pure-DOM SVG CADR degradation chart with rated-CADR reference line and replacement markers, OWASP-safe CSV export of the full timeline, and a beforeprint summary. Shipped workflows genuinely cross the replacement threshold (a late-season compact filter during a 7-day wave, the default CR filter late-season over a 30-day season, or the default CR filter mid-season over a 90-day season; with the default MERV-13 1 inch filter no single control change is enough, so a one-click preset button loads the verified 30-day season plus late-season filter combination), while fresh filters at UI defaults honestly report that no swap is needed on every shipped timeline. Dust holding capacities and the linear degradation curve are planning assumptions, not lab measurements.
- Plans filter swaps through a multi-day smoke siege. Three presets (7-Day Severe Smoke Siege, 14-Day Intermittent Plume, 30-Day Seasonal Haze) run through the filter-loading engine for the active room and compare no purifier, a filter that is never swapped, and a scheduled swap plan. One timeline shows indoor PM2.5 above effective CADR, marks each swap hour, and draws the jump back to full CADR. The panel counts down to the next swap and reports safe indoor hours (at or below 35.4 µg/m³), PM2.5 dose avoided, and filter cost. One click compares DIY Corsi-Rosenthal boxes with commercial HEPA units, including swap cadence and cost per added safe hour with and without buying the units. It also says when swapping earlier would keep more safe hours for the same filter cost, and says plainly when no swap is due. Exports a CSV and adds a short print summary.
- Includes a step-by-step Corsi-Rosenthal box shopping, assembly, cardboard shroud, and fan-safety checklist.
- Estimates effective inhaled PM2.5 and equivalent AQI for no mask, cloth, surgical, well-fitted KN95, and fit-tested N95 masks.
- Exports a CSV time series, CSV commercial-versus-DIY cost comparison, CSV multi-room fleet rollout budget, Markdown action brief, and strictly validated JSON backup.
- Copies a zero-backend shareable room plan link that encodes the active planner inputs into a validated URL hash (`#room=...`). Opening the link restores the exact room, outdoor air, purifier fleet, and cost assumptions. Malformed or hostile hashes are dismissed silently at boot.
- Prints an ink-friendly one-page air safety and filter schedule card with the current outdoor AQI (including beyond-scale disclosure above AQI 500), indoor projected PM2.5 and air changes, recommended purifier CADR, a five-year filter replacement schedule with cost breakdown, and an educational boundary notice.

## Opening the app

Direct file opening works:

1. Open `index.html` in a browser.
2. The service worker and manifest are intentionally skipped on the `file:` protocol because browsers reserve those features for HTTP or HTTPS.

For local HTTP opening, run any simple static server in this folder. One zero-dependency option is:

```sh
python3 -m http.server 8765 --bind 127.0.0.1
```

Then open the local server address shown by Python. When served over HTTP, `sw.js` caches the app shell in the versioned `airsafe-v21` cache for repeat offline visits, reading and writing only that named cache.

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

The tests use only the built-in Node test runner. There are no dependencies to install. The suite currently runs 370 tests, all passing, and `npm run check` syntax-checks all 8 JavaScript files (engine, TCO comparator, smoke-load estimator, siege planner, app, service worker, 27-case AQI sweep script, and tests). Run `node scripts/aqi-sweep.mjs` to reproduce the 27-case sweep across 3 room envelopes (tight, average, leaky) and 9 outdoor AQI levels (50 to 400): two boxes are enough in 18 of 27 cases (tight 9/9, average 5/9, leaky 4/9) and leaky rooms at AQI 400 need up to 8 boxes.

## Model summary

The well-mixed mass-balance model uses:

```text
eACH = total CADR in CFM * 60 / room volume in ft³
L = infiltration ACH + deposition rate + eACH
Css = (infiltration ACH * penetration factor * outdoor concentration + indoor source rate / room volume) / L
C(t) = Css + (C0 - Css) * exp(-L * t)
```

Timed indoor sources are piecewise constant. The engine resets the concentration at the start and end of the spike and applies the same exact exponential solution to each constant-source segment.

"Stays Good after" is the start of the last stretch at or below 9.0 µg/m³ that lasts to the end of the modeled window. Between source changes the curve only rises or only falls, so it is solved exactly instead of read off the plotted points.

The box count is the smallest number of boxes that gives the room 5 or more eACH and keeps its settled PM2.5 in the Good range, counting any other purifiers in the plan. It uses 401 CFM per box, the rate EPA measured in smoke, not the higher planning presets below.

### 24-hour smoke event simulator

The 24-hour simulator steps the same well-mixed mass-balance ODE across 24 hourly steps with exact closed-form exponential integration. Within each hour the outdoor concentration is constant, so the indoor concentration follows:

```text
dC_in/dt = p * a * C_out(t) - (a + k_dep + CADR/V) * C_in(t)
C_in(t+1) = Css + (C_in(t) - Css) * exp(-L)
Css = (a * p * C_out) / L
L = a + k_dep + CADR/V
```

where `p` is the penetration factor, `a` is the infiltration rate in air changes per hour, `k_dep` is the deposition rate, and `CADR/V` is the equivalent air changes per hour from the active purifier fleet. This is the same loss rate and steady-state formula used by the main planner. The cumulative inhaled dose integrates the same exponential exactly: `dose = Css * dt + (C0 - Css) * (1 - exp(-L * dt)) / L`.

Three curves are compared: outdoor PM2.5, indoor PM2.5 with windows closed and no purifier, and indoor PM2.5 with the active filtration plan. The four presets are realistic planning scenarios, not measurements of specific events. The Extreme Smoke Day preset sustained above 350 µg/m³ produces outdoor AQI values beyond the EPA 0-500 scale, which are labeled as beyond scale wherever they appear.

The 5 or more eACH target is CDC and NIOSH advice, not a guarantee of safety, and using it for smoke is this app's choice. Real buildings are not perfectly mixed, filter performance changes as filters load, and infiltration varies with wind, temperature, open doors, and mechanical ventilation.

### Smoke event filter-loading estimator (v11)

The filter-loading estimator couples the same well-mixed mass-balance ODE to a filter dust-loading model across a multi-hour or multi-day smoke timeline. Within each one-hour step the outdoor concentration is constant, so the indoor concentration follows the exact closed-form exponential solution with the filtration loss term computed from the CADR at the start of the hour. Each filter's captured mass then updates using the average indoor concentration over the step:

```text
massCaptureRateUgPerHour = effectiveCADR_m3h * C_avg_ugPerM3 * particleMassMultiplier
cumulativeMassGrams += massCaptureRateUgPerHour * dtHours / 1e6
loadingFraction = cumulativeMassGrams / dustHoldingCapacityGrams
cadrRetention = max(0, 1 - loadingFraction)
effectiveCADR = ratedCADR * cadrRetention
```

The particle mass multiplier (default 2.0) accounts for the fact that filters capture particles across the full size range, not just PM2.5. During wildfire smoke the total suspended particle mass is typically 1.5 to 3 times the PM2.5 mass. When a filter crosses the replacement threshold (default 80 percent of dust holding capacity), it is swapped for a fresh one at the top of the next hour and its loading resets.

The minimum purifier count search runs a deterministic incremental trial from 1 upward, re-simulating the full timeline for each count with degradation and mid-event swaps, until the lowest eACH across every hour stays at or above the target.

Dust holding capacities (15 g for compact filters, 30 g for MERV-13 1 inch, 90 g for MERV-13 4 inch, 60 g for True HEPA H13) and the linear CADR degradation curve are smoke-adjusted planning assumptions, not lab measurements. Lab DHC ratings (ASHRAE Standard 52.2) use standardized test dust; fine, sticky wildfire smoke particles blind filter media at the surface far faster, and public-health guidance during smoke events advises replacing filters every few weeks instead of the normal multi-month interval. Real filter life varies with particle size distribution, humidity, fan curve, and media area. A filter can only capture what infiltrates, so a fresh filter in a well-filtered room honestly reports no swap within a short window; replacement scheduling fires for longer horizons (30-day and 90-day smoke seasons) or for filters that are already part-way through their life (the mid-season and late-season filter states).

### Multi-day siege and filter-swap planner (v13)

The siege planner adds no new physics. Both purifier strategies are run by the filter-loading estimator above. "Never swapped" sets the swap trigger to 100 percent, which the linear curve only approaches. The room without a purifier uses the same closed-form hourly step with zero CADR. Inside each hour the indoor curve only rises or only falls, so the moment it crosses 35.4 µg/m³ is solved with a logarithm instead of read off hourly points, and the dose uses the same integral as the 24-hour simulator.

Unit counts are the fewest that reach 5 eACH with fresh filters, up to 20. Boxes use the 401 CFM the EPA measured in smoke, and HEPA units use the 450 CFM classroom preset. Every unit runs 24 hours a day, and all units of one kind load together, so they are swapped together.

Results for the default classroom (6,480 ft³, average leakage) with late-season filters and the 80 percent trigger, for 2 boxes and 2 HEPA units:

| Episode | Safe hours, no purifier | Box, never swapped | Box, swap plan | Box swap | HEPA, swap plan |
| --- | --- | --- | --- | --- | --- |
| 7-day siege, 168 h | 0 | 91.2 | 97.5 | hour 133, `$80` | 114.4, no swap due |
| 14-day plume, 336 h | 118.4 | 289.4 | 304.3 | hour 258, `$80` | 311, no swap due |
| 30-day haze, 720 h | 251.6 | 720 | 720 | hour 379, `$80` | 720, no swap due |

In the 7-day siege, swapping at 50 percent loaded instead of 80 percent costs the same `$80` and keeps 69.9 more safe hours, because the fresh filters are in place before the worst smoke. With fresh filters at the start, no swap is due in any of the three episodes for this room.

The box and HEPA comparison depends on the assumed dust capacity: 30 g for a box's whole set of four filters, the estimator's figure for one purifier, and 60 g per HEPA unit. If each of the four filters held 30 g, a box would go about four times longer between swaps. "Safe" here means at or below 35.4 µg/m³, the top of the EPA Moderate range, applied hour by hour. The EPA defines that range for 24-hour averages, and sensitive people can still react below it. This is a planning estimate for one well-mixed zone, not a certified room monitor.

## Built-in purifier assumptions

The commercial presets are planning examples, not endorsements:

- Small bedroom HEPA: 120 CFM, 35 W, `$120` upfront, `$35` filter each 12 months.
- Medium living-room HEPA: 240 CFM, 60 W, `$220` upfront, `$60` filter each 12 months.
- Large open-plan HEPA: 380 CFM, 90 W, `$360` upfront, `$90` filter each 12 months.
- School classroom HEPA: 450 CFM, 110 W, `$450` upfront, `$110` filter each 12 months.
- DIY Corsi-Rosenthal box: about 450 CFM on medium or 600 CFM on high, about `$65` upfront, `$40` filter set each 6 months.
- Single-filter MERV-13 box fan: 180 CFM, 55 W, `$30` upfront, `$15` filter each 6 months.

Electricity and runtime can be changed in the interface or the JSON backup. Custom purifier assumptions can be changed in the interface. The JSON backup also accepts a validated `filterIntervalMonths` override on any purifier row; built-in purifiers use their preset intervals when that field is omitted.

## Sources and assumptions

| Number in AirSafe | Where it comes from |
| --- | --- |
| PM2.5 and AQI breakpoints | [EPA 2024 AQI fact sheet](https://www.epa.gov/system/files/documents/2024-02/pm-naaqs-air-quality-index-fact-sheet.pdf). |
| 5 or more eACH | [CDC and NIOSH, How Much Ventilation Is Enough?](https://www.cdc.gov/niosh/ventilation/prevention/Aim-for-5.html), which says it will not guarantee safe air. [ASHRAE](https://www.ashrae.org/file%20library/technical%20resources/free%20resources/school-iaq-fact-sheets-final.pdf) does not endorse 5 as a performance target. Its Standard 241 sets clean air per person for infection risk instead, 40 CFM each in a classroom. |
| 401 CFM per Corsi-Rosenthal box in the box count | [EPA smoke tests of DIY air cleaners](https://www.epa.gov/air-research/research-diy-air-cleaners-reduce-wildfire-smoke-indoors): 401 ± 31 for four 1 inch MERV-13 filters with a shroud. |
| 450 and 600 CFM box presets | Planning assumptions, higher than the EPA result. A [UC Davis case study](https://energy.ucdavis.edu/wp-content/uploads/Case-Study_DIY-Portable-Air-Cleaners-083121.pdf) estimated only 165 to 239 for its four-filter build, which it calls conservative. Results depend on the fan, filters, and speed. |
| 180 CFM single-filter fan preset | Planning assumption. The same EPA tests measured 111 with one 1 inch filter, 156 with a shroud, and 248 with a 4 inch filter and shroud. |
| Commercial HEPA CADR, watts, and all prices | Planning assumptions, not measurements of a product. Use the CADR printed on the unit's label. |
| Cloth 25%, surgical 55%, N95 95% | Planning assumptions rounded from Table 2 of the [Kodros et al. GeoHealth paper](https://agupubs.onlinelibrary.wiley.com/doi/10.1029/2021GH000482), with the [AGU press release](https://news.agu.org/press-release/study-shows-n95-respirators-could-offer-robust-protection-from-wildfire-smoke/) as a plain-language summary. For wildfire smoke the paper reports protection factors of 1.4 for natural-fiber masks (about 29% exposure reduction), 1.9 for surgical masks (about 47%), 2.2 for synthetic masks (about 55%), and 16.2 for N95 respirators (about 94%). Surgical 55% in the preset is an AirSafe planning assumption (matching the synthetic-mask factor) and overstates a loose surgical mask when leaks occur. |
| KN95 85% | Assumption. No smoke test of KN95 masks was found. |
| Gas stove, 12,000 µg per hour | Assumption within the range in [Lawrence Berkeley National Laboratory's review](https://www.osti.gov/servlets/purl/1172959), whose gas range and oven tests have a geometric mean of 1,700 and an arithmetic mean of 38,000 µg per hour. Real cooking varies widely. |
| Candle 2,500 and incense 9,000 µg per hour | Assumptions. The same review supports only the order: cooking highest, then incense, then candles. |
| Outdoor recess bands | [Washington State Department of Health guide 334-332](https://doh.wa.gov/sites/default/files/legacy/Documents/Pubs//334-332.pdf), 15 minutes to 1 hour of activity. Other states and districts may differ. |
| Building leakage, penetration, and deposition | Planning assumptions that can be changed in the app. |
| TCO comparator: commercial HEPA 240 CFM, 60 W, $220 upfront, $60 filter per 12 months (6 months in smoke season), 52 dBA | Planning assumptions aligned with the medium living-room HEPA preset above. Noise is a typical A-weighted level at one meter, not a lab measurement. |
| TCO comparator: DIY Corsi-Rosenthal 450 CFM, 75 W, $65 upfront, $40 filter set per 6 months (3 months in smoke season), 62 dBA | Planning assumptions aligned with the CR box preset above. Box fans are louder than commercial units; the dBA figure is a typical planning value, not a measurement. |
| TCO comparator: HVAC MERV-13 upgrade 200 CFM, 0 incremental W, $40 upfront, $20 filter per 3 months (1 month in smoke season), 48 dBA | Planning assumptions. Zero incremental watts because the existing blower already runs for heating and cooling. CADR depends on the actual system airflow. Noise is a typical register-level planning value. |
| Filter-loading DHC: compact 15 g, MERV-13 1 inch 30 g, MERV-13 4 inch 90 g, True HEPA H13 60 g | Smoke-adjusted planning assumptions for dust holding capacity by filter class. Lab ratings (ASHRAE 52.2) use test dust; fine smoke particles surface-load media far faster, and smoke-event guidance advises replacement every few weeks. Real DHC varies with media area, pleat depth, and particle size distribution. |
| Filter-loading filter states: fresh 0%, mid-season 50%, late-season 75% initial loading | Planning assumptions for filters already part-way through their life when the modeled window begins. Pre-loaded filters start with proportionally reduced CADR. |
| Filter-loading timelines: 24h, 48h, 72h, 7-day, 30-day season (720 h), 90-day season (2160 h) | Planning patterns. Season timelines repeat 7-day smoke waves with clean breaks; they are deterministic patterns, not forecasts. |
| Siege timelines: 7, 14, and 30 days | Planning patterns, not forecasts. Each day repeats one shape that averages 1, scaled to a daily mean PM2.5 between 12 and 255 µg/m³. |
| Filter-loading particle mass multiplier 2.0 | Planning assumption within the published 1.5 to 3 times range for total suspended particle mass versus PM2.5 during wildfire smoke, because filters capture all particle sizes, not just PM2.5. |
| Filter-loading linear CADR degradation | Simplification of the real pressure-drop curve. Delivered CADR falls in proportion to the fraction of dust holding capacity used. Real degradation is nonlinear and depends on the fan curve. |

The [Corsi-Rosenthal Foundation](https://corsirosenthalfoundation.org/) has build instructions and background on the boxes.

## Privacy and offline behavior

AirSafe stores planner state only in the browser's local storage on the same device. It does not send input values, exported files, or usage data anywhere. JSON restore validates the snapshot kind, schema version, supported fields, scenario names, theme values, and model ranges before accepting a file.

The shareable room plan link encodes planner inputs directly in the URL hash, so nothing is sent to a server. The hash uses a strict key whitelist, rejects unknown fields and prototype pollution keys, validates every numeric range, and silently dismisses malformed payloads at boot with zero console errors. The link only works on the same deployment it was copied from, since the hash is resolved entirely in the browser.

## Health and safety honesty

AirSafe is an educational planning tool. It does not measure indoor air, diagnose illness, or replace medical advice, emergency guidance, or a qualified building professional. Mask percentages are approximate population-level planning values; real protection depends on fit, wear time, leakage, and correct use. Corsi-Rosenthal boxes should use a modern UL-listed fused box fan and should be kept stable, dry, clear of fabrics, and consistent with the fan manufacturer's instructions.

## AI disclosure

AI coding tools wrote most of the code and tests.
