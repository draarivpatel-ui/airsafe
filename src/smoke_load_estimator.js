(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  root.AirSafeSmokeLoad = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  // Wildfire-smoke filter-loading and replacement estimator.
  //
  // During a prolonged smoke event a filter captures particle mass with every
  // cubic metre of air it cleans. As the filter loads, pressure drop rises and
  // delivered CADR falls, so a room that started the event at 5 or more eACH
  // can silently drift below target over a multi-week smoke season, and a
  // filter that is already part-way through its life when an event begins can
  // cross its replacement threshold within days. This module couples the same
  // well-mixed mass-balance ODE used everywhere else in AirSafe to a filter
  // dust-loading model, step by step across a multi-hour, multi-day, or
  // season-long smoke timeline, and reports exactly when each filter crosses
  // its replacement threshold.
  //
  // All dust holding capacities and degradation curves are planning
  // assumptions, not lab measurements. Real filter life depends on the
  // particle size distribution, humidity, fan curve, and filter media.

  const CFM_TO_M3H = 1.699010796;
  const UG_PER_GRAM = 1e6;
  const HOURS_PER_STEP = 1;
  const DEFAULT_REPLACE_THRESHOLD_FRACTION = 0.8;
  const DEFAULT_TARGET_EACH = 5.0;
  const GOOD_THRESHOLD_PM25 = 9.0;
  const MAX_TIMELINE_HOURS = 2160;
  const MAX_PURIFIER_SEARCH = 60;

  function deepFreeze(value) {
    if (value && typeof value === "object" && !Object.isFrozen(value)) {
      Object.freeze(value);
      for (const key of Object.keys(value)) {
        deepFreeze(value[key]);
      }
    }
    return value;
  }

  function clone(value) {
    return value === undefined ? undefined : JSON.parse(JSON.stringify(value));
  }

  function finiteNumber(value) {
    return typeof value === "number" && Number.isFinite(value);
  }

  function roundTo(value, digits) {
    const factor = Math.pow(10, digits);
    return Math.round((value + Number.EPSILON) * factor) / factor;
  }

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  // Filter presets. Dust holding capacity (DHC) is the mass of captured
  // particles, in grams, at which the filter reaches its replacement
  // threshold. These are smoke-adjusted planning assumptions for each filter
  // class, not measurements of a specific product. Lab DHC ratings (ASHRAE
  // Standard 52.2) are measured with standardized test dust; fine, sticky
  // wildfire smoke particles blind filter media at the surface far faster,
  // and public-health guidance during smoke events advises replacing filters
  // every few weeks instead of the normal multi-month interval. Real DHC
  // varies with media area, pleat depth, humidity, and the particle size
  // distribution. The degradation model is linear: delivered CADR falls in
  // proportion to the fraction of DHC used, which is a simplification of the
  // real pressure-drop curve.
  const FILTER_PRESETS = deepFreeze({
    compact_filter: {
      id: "compact_filter",
      label: "Compact purifier filter (small unit)",
      shortLabel: "Compact",
      dustHoldingCapacityGrams: 15,
      typicalUse: "Small commercial purifier, single compact filter",
      note: "Small media area surface-loads fastest during heavy smoke. Planning assumption for compact units; real capacity varies with media area and particle size."
    },
    merv13_1inch: {
      id: "merv13_1inch",
      label: "MERV-13, 1 inch (Corsi-Rosenthal)",
      shortLabel: "MERV-13 1in",
      dustHoldingCapacityGrams: 30,
      typicalUse: "DIY Corsi-Rosenthal box, single-filter box fan",
      note: "Smoke-adjusted capacity: fine smoke particles blind thin 1 inch media at the surface far faster than ASHRAE 52.2 test dust, and smoke-event guidance advises replacement every few weeks. Four of these make a Corsi-Rosenthal box."
    },
    merv13_4inch: {
      id: "merv13_4inch",
      label: "MERV-13, 4 inch deep media",
      shortLabel: "MERV-13 4in",
      dustHoldingCapacityGrams: 90,
      typicalUse: "HVAC upgrade, deep-media cabinet purifier",
      note: "Deeper pleats hold roughly three times the dust of a 1 inch filter before replacement."
    },
    hepa_h13: {
      id: "hepa_h13",
      label: "True HEPA H13 (commercial)",
      shortLabel: "HEPA H13",
      dustHoldingCapacityGrams: 60,
      typicalUse: "Commercial HEPA purifier",
      note: "Dense HEPA media captures more mass per area but still blinds at the surface during heavy smoke. Planning assumption for a large commercial unit."
    }
  });

  // Filters capture particles across the full size range, not just PM2.5.
  // During wildfire smoke the total suspended particle mass is typically 1.5
  // to 3 times the PM2.5 mass because smoke carries a significant coarse
  // fraction. This multiplier scales the PM2.5 concentration to the total
  // particle mass that actually loads the filter media. Default 2.0 is a
  // planning assumption within the published range.
  const DEFAULT_PARTICLE_MASS_MULTIPLIER = 2.0;

  const FILTER_PRESET_IDS = Object.keys(FILTER_PRESETS);
  const DEFAULT_FILTER_PRESET_ID = "merv13_1inch";

  // Filter state at the start of the modeled window. A filter that has already
  // captured part of its dust holding capacity before the window begins (for
  // example a mid-season filter part-way through a weeks-long smoke season)
  // starts part-way up the degradation curve with proportionally reduced
  // delivered CADR. These fractions are planning assumptions, not measurements.
  const FILTER_STATE_PRESETS = deepFreeze({
    fresh: {
      id: "fresh",
      label: "Fresh filter (0% loaded)",
      initialLoadingFraction: 0
    },
    mid_season: {
      id: "mid_season",
      label: "Mid-season filter (50% loaded)",
      initialLoadingFraction: 0.5
    },
    late_season: {
      id: "late_season",
      label: "Late-season filter (75% loaded)",
      initialLoadingFraction: 0.75
    }
  });

  const FILTER_STATE_IDS = Object.keys(FILTER_STATE_PRESETS);
  const DEFAULT_FILTER_STATE_ID = "fresh";

  // Smoke event timelines. Each entry is a flat array of hourly outdoor PM2.5
  // values in ug/m3. The 24-hour entries mirror the presets in the main
  // engine; the multi-day entries extend the same realistic patterns across a
  // prolonged event; the season-long entries repeat those patterns across
  // weeks with clean breaks, because a real smoke season is a series of waves
  // rather than one continuous plume.
  const baseSmokeLoadScenarios = {
    "plume-surge-24h": {
      id: "plume-surge-24h",
      label: "24h Plume Surge",
      description: "Single-day plume peaking at 220 ug/m3 midday, clears overnight.",
      outdoorPm25ByHour: [15, 12, 10, 8, 8, 10, 15, 25, 45, 80, 130, 180, 220, 210, 180, 140, 100, 70, 50, 35, 25, 20, 18, 15]
    },
    "smoke-siege-72h": {
      id: "smoke-siege-72h",
      label: "72h Smoke Siege",
      description: "Three days of sustained 150 to 250 ug/m3 with no clean break overnight.",
      outdoorPm25ByHour: [120, 130, 140, 150, 155, 160, 170, 180, 190, 200, 210, 220, 225, 230, 235, 240, 245, 250, 245, 240, 235, 230, 220, 210, 200, 195, 190, 185, 180, 175, 170, 165, 160, 155, 150, 145, 140, 135, 130, 125, 120, 115, 110, 105, 100, 95, 90, 85, 80, 75, 70, 65, 60, 55, 50, 45, 40, 38, 35, 32, 30, 28, 25, 22, 20, 18, 15, 12, 10, 8, 8, 10]
    },
    "smoke-wave-7d": {
      id: "smoke-wave-7d",
      label: "7-Day Smoke Wave",
      description: "A full week above 100 ug/m3 with two peaks near 300 ug/m3.",
      outdoorPm25ByHour: [80, 90, 100, 110, 120, 130, 140, 150, 160, 170, 180, 190, 200, 210, 220, 230, 240, 250, 260, 270, 280, 290, 300, 295, 290, 280, 270, 260, 250, 240, 230, 220, 210, 200, 190, 180, 170, 160, 150, 140, 130, 120, 110, 100, 95, 90, 85, 80, 90, 100, 110, 120, 130, 140, 150, 160, 170, 180, 190, 200, 210, 220, 230, 240, 250, 260, 270, 280, 290, 300, 310, 305, 300, 290, 280, 270, 260, 250, 240, 230, 220, 210, 200, 190, 180, 170, 160, 150, 140, 130, 120, 110, 100, 90, 80, 70, 60, 50, 40, 38, 35, 32, 30, 28, 25, 22, 20, 18, 15, 12, 10, 8, 8, 10, 12, 15, 18, 20, 22, 25, 28, 30, 32, 35, 38, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90, 95, 100, 110, 120, 130, 140, 150, 160, 170, 180, 190, 200, 210, 220, 230, 240, 250, 260, 270, 280, 290, 300, 295, 290, 280, 270, 260, 250, 240, 230, 220, 210]
    },
    "extreme-smoke-48h": {
      id: "extreme-smoke-48h",
      label: "48h Extreme Smoke",
      description: "Two days sustained above 350 ug/m3. AQI beyond the EPA 0-500 scale.",
      outdoorPm25ByHour: [
        380, 390, 400, 410, 420, 430, 440, 450, 460, 470, 480, 490,
        500, 495, 485, 470, 450, 430, 410, 395, 380, 370, 360, 355,
        360, 370, 380, 390, 400, 410, 420, 430, 440, 450, 460, 470,
        480, 490, 500, 495, 485, 470, 450, 430, 410, 395, 380, 370
      ]
    }
  };

  // Season-long timelines repeat a 10-day cycle: one 7-day smoke wave (the
  // smoke-wave-7d shape scaled by a per-cycle peak factor) followed by three
  // clean-break days. The pattern is deterministic and easy to audit. These
  // are planning patterns, not forecasts.
  const CLEAN_BREAK_DAY_HOURLY = [15, 12, 10, 8, 8, 10, 12, 15, 18, 20, 22, 20, 18, 15, 12, 10, 8, 8, 10, 12, 15, 18, 20, 15];
  const SEASON_PEAK_FACTORS = [1.0, 0.85, 1.15, 0.75, 1.0, 0.95, 0.7, 1.1, 0.9];

  function buildSmokeSeasonTimeline(cycles) {
    const wave = baseSmokeLoadScenarios["smoke-wave-7d"].outdoorPm25ByHour;
    const hours = [];
    for (let cycle = 0; cycle < cycles; cycle += 1) {
      const factor = SEASON_PEAK_FACTORS[cycle % SEASON_PEAK_FACTORS.length];
      for (const value of wave) {
        hours.push(roundTo(value * factor, 1));
      }
      for (let day = 0; day < 3; day += 1) {
        for (const value of CLEAN_BREAK_DAY_HOURLY) {
          hours.push(value);
        }
      }
    }
    return hours;
  }

  const SMOKE_LOAD_SCENARIOS = deepFreeze(Object.assign(baseSmokeLoadScenarios, {
    "smoke-season-30d": {
      id: "smoke-season-30d",
      label: "30-Day Smoke Season",
      description: "A month of three smoke waves with clean breaks, 720 hours. Planning pattern for a typical bad smoke month.",
      outdoorPm25ByHour: buildSmokeSeasonTimeline(3)
    },
    "smoke-season-90d": {
      id: "smoke-season-90d",
      label: "90-Day Smoke Season",
      description: "A full season of nine smoke waves with clean breaks, 2160 hours. Cumulative seasonal loading planning pattern.",
      outdoorPm25ByHour: buildSmokeSeasonTimeline(9)
    }
  }));

  const SMOKE_LOAD_SCENARIO_IDS = Object.keys(SMOKE_LOAD_SCENARIOS);
  const DEFAULT_SMOKE_LOAD_SCENARIO_ID = "smoke-siege-72h";

  function getSmokeLoadScenarios() {
    return clone(Object.values(SMOKE_LOAD_SCENARIOS));
  }

  function getSmokeLoadScenario(id) {
    const scenario = SMOKE_LOAD_SCENARIOS[id];
    return scenario ? clone(scenario) : null;
  }

  function getFilterPresets() {
    return clone(Object.values(FILTER_PRESETS));
  }

  function getFilterPreset(id) {
    const preset = FILTER_PRESETS[id];
    return preset ? clone(preset) : null;
  }

  function getFilterStates() {
    return clone(Object.values(FILTER_STATE_PRESETS));
  }

  function getFilterState(id) {
    const state = FILTER_STATE_PRESETS[id];
    return state ? clone(state) : null;
  }

  // OWASP-safe CSV cell escaping. Neutralizes formula injection by prefixing
  // a single quote when a cell begins with =, +, -, @, tab, newline, or a
  // full-width Unicode equivalent (U+FF1D, U+FF0B, U+FF0D, U+FF20).
  function csvEscape(value) {
    if (value === null || value === undefined) {
      return "";
    }
    let text = String(value);
    if (/^-?\d+(\.\d+)?$/.test(text) && Number.isFinite(Number(text))) {
      return text;
    }
    if (/^\s*[=+\-@\t\r\n\uFF1D\uFF0B\uFF0D\uFF20]/.test(text)) {
      text = `'${text}`;
    }
    if (/[",\n\r]/.test(text)) {
      text = `"${text.replace(/"/g, '""')}"`;
    }
    return text;
  }

  function csvRows(rows) {
    return rows.map((row) => row.map(csvEscape).join(",")).join("\n") + "\n";
  }

  function validateOptions(options) {
    const errors = [];
    if (!options || typeof options !== "object") {
      return ["Options object is required."];
    }
    if (!Array.isArray(options.outdoorPm25ByHour) || options.outdoorPm25ByHour.length === 0) {
      errors.push("outdoorPm25ByHour must be a non-empty array.");
    } else if (options.outdoorPm25ByHour.length > MAX_TIMELINE_HOURS) {
      errors.push(`outdoorPm25ByHour must not exceed ${MAX_TIMELINE_HOURS} hours.`);
    } else {
      for (let i = 0; i < options.outdoorPm25ByHour.length; i += 1) {
        if (!finiteNumber(options.outdoorPm25ByHour[i]) || options.outdoorPm25ByHour[i] < 0) {
          errors.push(`outdoorPm25ByHour[${i}] must be a non-negative finite number.`);
        }
      }
    }
    if (!finiteNumber(options.roomVolumeFt3) || options.roomVolumeFt3 <= 0) {
      errors.push("roomVolumeFt3 must be a positive finite number.");
    }
    if (!finiteNumber(options.infiltrationAch) || options.infiltrationAch < 0) {
      errors.push("infiltrationAch must be a non-negative finite number.");
    }
    if (!finiteNumber(options.penetrationFactor) || options.penetrationFactor < 0 || options.penetrationFactor > 1) {
      errors.push("penetrationFactor must be between 0 and 1.");
    }
    if (!finiteNumber(options.depositionRatePerHour) || options.depositionRatePerHour < 0) {
      errors.push("depositionRatePerHour must be a non-negative finite number.");
    }
    if (!Array.isArray(options.purifiers) || options.purifiers.length === 0) {
      errors.push("purifiers must be a non-empty array.");
    } else {
      for (let i = 0; i < options.purifiers.length; i += 1) {
        const p = options.purifiers[i];
        if (!p || typeof p !== "object") {
          errors.push(`purifiers[${i}] must be an object.`);
          continue;
        }
        if (!finiteNumber(p.ratedCadrCfm) || p.ratedCadrCfm <= 0) {
          errors.push(`purifiers[${i}].ratedCadrCfm must be a positive finite number.`);
        }
        if (!finiteNumber(p.count) || p.count < 1 || !Number.isInteger(p.count)) {
          errors.push(`purifiers[${i}].count must be a positive integer.`);
        }
        if (!finiteNumber(p.dustHoldingCapacityGrams) || p.dustHoldingCapacityGrams <= 0) {
          errors.push(`purifiers[${i}].dustHoldingCapacityGrams must be a positive finite number.`);
        }
        if (p.initialLoadingFraction !== undefined) {
          if (!finiteNumber(p.initialLoadingFraction) || p.initialLoadingFraction < 0 || p.initialLoadingFraction >= 1) {
            errors.push(`purifiers[${i}].initialLoadingFraction must be at least 0 and less than 1.`);
          }
        }
      }
    }
    if (options.initialIndoorPm25 !== null && options.initialIndoorPm25 !== undefined) {
      if (!finiteNumber(options.initialIndoorPm25) || options.initialIndoorPm25 < 0) {
        errors.push("initialIndoorPm25 must be null or a non-negative finite number.");
      }
    }
    if (options.replaceThresholdFraction !== undefined) {
      if (!finiteNumber(options.replaceThresholdFraction) ||
          options.replaceThresholdFraction <= 0 || options.replaceThresholdFraction > 1) {
        errors.push("replaceThresholdFraction must be in (0, 1].");
      }
    }
    if (options.targetEach !== undefined) {
      if (!finiteNumber(options.targetEach) || options.targetEach <= 0) {
        errors.push("targetEach must be a positive finite number.");
      }
    }
    if (options.particleMassMultiplier !== undefined) {
      if (!finiteNumber(options.particleMassMultiplier) || options.particleMassMultiplier < 1 || options.particleMassMultiplier > 5) {
        errors.push("particleMassMultiplier must be between 1 and 5.");
      }
    }
    return errors;
  }

  // Coupled step integration across the event timeline.
  //
  // Within each one-hour step the outdoor concentration is constant. The
  // indoor concentration follows the same exact closed-form exponential
  // solution used by the main engine, but the filtration loss term now
  // shrinks within the step as filters load. We solve the step with the
  // CADR at the start of the hour (explicit coupling), then update each
  // filter's captured mass using the average indoor concentration over the
  // step and the CADR at the start of the step. This is a first-order
  // explicit coupling: deterministic, stable for the hourly step size, and
  // honest about being a planning approximation rather than an exact
  // solution of the coupled ODE.
  //
  // Mass balance per step:
  //   dC/dt = p * a * C_out - (a + k_dep + eACH_effective) * C
  //   C(t+1) = Css + (C(t) - Css) * exp(-L)
  //   Css = (a * p * C_out) / L
  //   L = a + k_dep + eACH_effective
  //
  // Filter loading per step, per purifier unit:
  //   massCaptureRateUgPerHour = effectiveCadrM3h * C_avg_ugPerM3
  //   cumulativeMassGrams += massCaptureRateUgPerHour * dtHours / UG_PER_GRAM
  //   loadingFraction = cumulativeMassGrams / dustHoldingCapacityGrams
  //   cadrRetention = max(0, 1 - loadingFraction)
  //   effectiveCadrCfm = ratedCadrCfm * cadrRetention
  function simulateFilterLoading(options) {
    const errors = validateOptions(options);
    if (errors.length > 0) {
      throw new Error(`Invalid smoke-load input: ${errors.join(" ")}`);
    }

    const outdoor = options.outdoorPm25ByHour;
    const steps = outdoor.length;
    const volumeFt3 = options.roomVolumeFt3;
    const volumeM3 = volumeFt3 * 0.028316846592;
    const ach = options.infiltrationAch;
    const p = options.penetrationFactor;
    const kDep = options.depositionRatePerHour;
    const replaceThreshold = options.replaceThresholdFraction === undefined
      ? DEFAULT_REPLACE_THRESHOLD_FRACTION
      : options.replaceThresholdFraction;
    const targetEach = options.targetEach === undefined
      ? DEFAULT_TARGET_EACH
      : options.targetEach;
    const particleMassMultiplier = options.particleMassMultiplier === undefined
      ? DEFAULT_PARTICLE_MASS_MULTIPLIER
      : options.particleMassMultiplier;
    const initial = options.initialIndoorPm25 === null || options.initialIndoorPm25 === undefined
      ? outdoor[0] * p
      : options.initialIndoorPm25;

    // Expand purifier groups into individual filter units so each physical
    // filter tracks its own loading. Units of the same group share the same
    // rated CADR and DHC and, in a well-mixed room, see the same
    // concentration, so they load identically. We still track them
    // individually so the replacement schedule can name each physical filter.
    const units = [];
    for (let g = 0; g < options.purifiers.length; g += 1) {
      const group = options.purifiers[g];
      const preset = group.filterPresetId ? FILTER_PRESETS[group.filterPresetId] : null;
      const label = group.label || (preset ? preset.label : `Purifier group ${g + 1}`);
      // A filter that already captured part of its capacity before the window
      // begins starts part-way up the degradation curve.
      const initialLoading = group.initialLoadingFraction === undefined ? 0 : group.initialLoadingFraction;
      for (let u = 0; u < group.count; u += 1) {
        units.push({
          groupIndex: g,
          unitIndex: u,
          label: group.count > 1 ? `${label} #${u + 1}` : label,
          groupLabel: label,
          ratedCadrCfm: group.ratedCadrCfm,
          dustHoldingCapacityGrams: group.dustHoldingCapacityGrams,
          initialLoadingFraction: initialLoading,
          cumulativeMassGrams: initialLoading * group.dustHoldingCapacityGrams,
          loadingFraction: initialLoading,
          effectiveCadrCfm: group.ratedCadrCfm * Math.max(0, 1 - initialLoading),
          replacementHour: null,
          totalSwaps: 0
        });
      }
    }

    const hourly = [];
    const replacementEvents = [];
    let c = initial;
    let peakIndoorPm25 = c;
    let peakHour = 0;
    let minEachDuringEvent = Infinity;
    let minEachHour = 0;

    for (let hour = 0; hour < steps; hour += 1) {
      const cOut = outdoor[hour];

      // Effective CADR at the start of this hour, summed across all units.
      let totalEffectiveCadrCfm = 0;
      for (const unit of units) {
        totalEffectiveCadrCfm += unit.effectiveCadrCfm;
      }
      const effectiveEach = (totalEffectiveCadrCfm * 60) / volumeFt3;
      if (effectiveEach < minEachDuringEvent) {
        minEachDuringEvent = effectiveEach;
        minEachHour = hour;
      }

      // Exact exponential step with the start-of-hour loss rate.
      const lossRate = ach + kDep + effectiveEach;
      const css = lossRate > 0 ? (ach * p * cOut) / lossRate : 0;
      const decay = Math.exp(-lossRate * HOURS_PER_STEP);
      const cNext = css + ((c - css) * decay);
      const cAvg = lossRate > 0
        ? css + ((c - css) * (1 - decay) / (lossRate * HOURS_PER_STEP))
        : c;

      // Update each filter's captured mass using the average indoor
      // concentration over the step, scaled by the total-particle-mass
      // multiplier, and its start-of-hour effective CADR.
      for (const unit of units) {
        const effectiveCadrM3h = unit.effectiveCadrCfm * CFM_TO_M3H;
        const massCaptureUgPerHour = effectiveCadrM3h * cAvg * particleMassMultiplier;
        unit.cumulativeMassGrams += (massCaptureUgPerHour * HOURS_PER_STEP) / UG_PER_GRAM;
        unit.loadingFraction = clamp(unit.cumulativeMassGrams / unit.dustHoldingCapacityGrams, 0, 1);
        const retention = Math.max(0, 1 - unit.loadingFraction);
        unit.effectiveCadrCfm = unit.ratedCadrCfm * retention;

        // Check replacement threshold at the end of the step. When a filter
        // crosses the threshold it is swapped for a fresh one at the top of
        // the next hour: loading resets and CADR returns to rated.
        if (unit.loadingFraction >= replaceThreshold) {
          unit.replacementHour = hour + 1;
          unit.totalSwaps += 1;
          replacementEvents.push({
            hour: hour + 1,
            unitLabel: unit.label,
            groupLabel: unit.groupLabel,
            loadingFraction: roundTo(unit.loadingFraction, 4),
            cumulativeMassGrams: roundTo(unit.cumulativeMassGrams, 2),
            effectiveCadrCfmAtReplace: roundTo(unit.effectiveCadrCfm, 1),
            swapNumber: unit.totalSwaps
          });
          unit.cumulativeMassGrams = 0;
          unit.loadingFraction = 0;
          unit.effectiveCadrCfm = unit.ratedCadrCfm;
        }
      }

      const totalEffectiveAfter = units.reduce((sum, u) => sum + u.effectiveCadrCfm, 0);
      const eachAfter = (totalEffectiveAfter * 60) / volumeFt3;

      hourly.push({
        hour,
        outdoorPm25: roundTo(cOut, 2),
        indoorPm25: roundTo(c, 4),
        indoorNextPm25: roundTo(cNext, 4),
        totalEffectiveCadrCfm: roundTo(totalEffectiveCadrCfm, 1),
        effectiveEach: roundTo(effectiveEach, 3),
        endOfHourEach: roundTo(eachAfter, 3),
        units: units.map((u) => ({
          label: u.label,
          loadingFraction: roundTo(u.loadingFraction, 4),
          effectiveCadrCfm: roundTo(u.effectiveCadrCfm, 1),
          cumulativeMassGrams: roundTo(u.cumulativeMassGrams, 3)
        }))
      });

      if (c > peakIndoorPm25) {
        peakIndoorPm25 = c;
        peakHour = hour;
      }
      c = cNext;
    }

    // Final snapshot at the end of the timeline.
    const finalEffectiveCadr = units.reduce((sum, u) => sum + u.effectiveCadrCfm, 0);
    const finalEach = (finalEffectiveCadr * 60) / volumeFt3;
    if (finalEach < minEachDuringEvent) {
      minEachDuringEvent = finalEach;
      minEachHour = steps;
    }
    if (c > peakIndoorPm25) {
      peakIndoorPm25 = c;
      peakHour = steps;
    }

    // Per-unit summary across the full event.
    const perUnit = units.map((u) => ({
      label: u.label,
      groupLabel: u.groupLabel,
      ratedCadrCfm: u.ratedCadrCfm,
      dustHoldingCapacityGrams: u.dustHoldingCapacityGrams,
      initialLoadingFraction: roundTo(u.initialLoadingFraction, 4),
      finalLoadingFraction: roundTo(u.loadingFraction, 4),
      finalEffectiveCadrCfm: roundTo(u.effectiveCadrCfm, 1),
      totalMassCapturedGrams: roundTo(u.cumulativeMassGrams, 3),
      totalSwaps: u.totalSwaps,
      firstReplacementHour: u.replacementHour
    }));

    // Minimum purifier count (of the first group's rated CADR and DHC) that
    // would keep eACH at or above target for every hour of the event,
    // accounting for degradation and mid-event filter swaps. Deterministic
    // incremental search from 1 upward, capped to stay bounded.
    let minPurifiersForTarget = null;
    if (options.purifiers.length > 0) {
      const first = options.purifiers[0];
      const trialInitialLoading = first.initialLoadingFraction === undefined ? 0 : first.initialLoadingFraction;
      for (let count = 1; count <= MAX_PURIFIER_SEARCH; count += 1) {
        const trialUnits = [];
        for (let u = 0; u < count; u += 1) {
          trialUnits.push({
            ratedCadrCfm: first.ratedCadrCfm,
            dustHoldingCapacityGrams: first.dustHoldingCapacityGrams,
            cumulativeMassGrams: trialInitialLoading * first.dustHoldingCapacityGrams,
            effectiveCadrCfm: first.ratedCadrCfm * Math.max(0, 1 - trialInitialLoading)
          });
        }
        let trialMinEach = Infinity;
        let trialC = initial;
        for (let hour = 0; hour < steps; hour += 1) {
          const totalCadr = trialUnits.reduce((s, u) => s + u.effectiveCadrCfm, 0);
          const each = (totalCadr * 60) / volumeFt3;
          if (each < trialMinEach) {
            trialMinEach = each;
          }
          const lossRate = ach + kDep + each;
          const css = lossRate > 0 ? (ach * p * outdoor[hour]) / lossRate : 0;
          const decay = Math.exp(-lossRate * HOURS_PER_STEP);
          const cNext = css + ((trialC - css) * decay);
          const cAvg = lossRate > 0
            ? css + ((trialC - css) * (1 - decay) / (lossRate * HOURS_PER_STEP))
            : trialC;
          for (const u of trialUnits) {
            const m3h = u.effectiveCadrCfm * CFM_TO_M3H;
            u.cumulativeMassGrams += (m3h * cAvg * particleMassMultiplier * HOURS_PER_STEP) / UG_PER_GRAM;
            const lf = clamp(u.cumulativeMassGrams / u.dustHoldingCapacityGrams, 0, 1);
            u.effectiveCadrCfm = u.ratedCadrCfm * Math.max(0, 1 - lf);
            if (lf >= replaceThreshold) {
              u.cumulativeMassGrams = 0;
              u.effectiveCadrCfm = u.ratedCadrCfm;
            }
          }
          trialC = cNext;
        }
        const finalCadr = trialUnits.reduce((s, u) => s + u.effectiveCadrCfm, 0);
        const finalEachTrial = (finalCadr * 60) / volumeFt3;
        if (finalEachTrial < trialMinEach) {
          trialMinEach = finalEachTrial;
        }
        if (trialMinEach >= targetEach) {
          minPurifiersForTarget = count;
          break;
        }
      }
    }

    const meetsTargetAllHours = minEachDuringEvent >= targetEach;

    return {
      steps,
      stepHours: HOURS_PER_STEP,
      replaceThresholdFraction: replaceThreshold,
      targetEach,
      particleMassMultiplier,
      room: {
        volumeFt3: roundTo(volumeFt3, 1),
        volumeM3: roundTo(volumeM3, 2)
      },
      infiltration: {
        ach: roundTo(ach, 3),
        penetrationFactor: p,
        depositionRatePerHour: kDep
      },
      hourly,
      replacementEvents,
      perUnit,
      summary: {
        peakIndoorPm25: roundTo(peakIndoorPm25, 2),
        peakHour,
        endIndoorPm25: roundTo(c, 2),
        endEffectiveCadrCfm: roundTo(finalEffectiveCadr, 1),
        endEach: roundTo(finalEach, 3),
        minEachDuringEvent: roundTo(minEachDuringEvent, 3),
        minEachHour,
        meetsTargetAllHours,
        totalFilterSwaps: replacementEvents.length,
        unitsRequiringSwap: new Set(replacementEvents.map((e) => e.unitLabel)).size,
        minPurifiersForTarget,
        initialIndoorPm25: roundTo(initial, 2)
      }
    };
  }

  // OWASP-safe CSV export of the full hourly filter-loading timeline.
  function exportSmokeLoadCsv(result) {
    if (!result || !Array.isArray(result.hourly)) {
      throw new Error("A smoke-load result is required for CSV export.");
    }
    const rows = [
      [
        "hour",
        "outdoor_pm25_ug_m3",
        "indoor_pm25_ug_m3",
        "total_effective_cadr_cfm",
        "effective_eACH",
        "end_of_hour_eACH"
      ]
    ];
    const unitLabels = result.hourly.length > 0 && result.hourly[0].units
      ? result.hourly[0].units.map((u) => u.label)
      : [];
    for (const label of unitLabels) {
      rows[0].push(`${label} loading_fraction`);
      rows[0].push(`${label} effective_cadr_cfm`);
      rows[0].push(`${label} cumulative_mass_g`);
    }
    for (const point of result.hourly) {
      const row = [
        point.hour,
        point.outdoorPm25,
        point.indoorPm25,
        point.totalEffectiveCadrCfm,
        point.effectiveEach,
        point.endOfHourEach
      ];
      for (const u of point.units) {
        row.push(u.loadingFraction);
        row.push(u.effectiveCadrCfm);
        row.push(u.cumulativeMassGrams);
      }
      rows.push(row);
    }
    rows.push([]);
    rows.push(["replacement_events"]);
    rows.push(["hour", "unit", "loading_fraction", "cumulative_mass_g", "effective_cadr_cfm_at_replace", "swap_number"]);
    for (const ev of result.replacementEvents) {
      rows.push([ev.hour, ev.unitLabel, ev.loadingFraction, ev.cumulativeMassGrams, ev.effectiveCadrCfmAtReplace, ev.swapNumber]);
    }
    rows.push([]);
    rows.push(["summary"]);
    rows.push(["peak_indoor_pm25", result.summary.peakIndoorPm25]);
    rows.push(["peak_hour", result.summary.peakHour]);
    rows.push(["end_indoor_pm25", result.summary.endIndoorPm25]);
    rows.push(["end_effective_cadr_cfm", result.summary.endEffectiveCadrCfm]);
    rows.push(["end_eACH", result.summary.endEach]);
    rows.push(["min_eACH_during_event", result.summary.minEachDuringEvent]);
    rows.push(["min_eACH_hour", result.summary.minEachHour]);
    rows.push(["meets_target_all_hours", result.summary.meetsTargetAllHours ? "yes" : "no"]);
    rows.push(["total_filter_swaps", result.summary.totalFilterSwaps]);
    rows.push(["min_purifiers_for_target", result.summary.minPurifiersForTarget === null ? "above 60" : result.summary.minPurifiersForTarget]);
    return csvRows(rows);
  }

  // Print-summary content for the beforeprint hook. Plain structured data;
  // the app layer renders it into the print card with createElement calls.
  function smokeLoadPrintContent(result) {
    if (!result || !result.summary) {
      throw new Error("A smoke-load result is required for print content.");
    }
    const s = result.summary;
    const items = [];
    items.push(
      `Room volume ${result.room.volumeFt3} ft3 over ${result.steps} hours. ` +
      `Target ${result.targetEach} eACH. ` +
      `Replacement threshold ${(result.replaceThresholdFraction * 100).toFixed(0)} percent of dust holding capacity.`
    );
    items.push(
      `Peak indoor PM2.5 ${s.peakIndoorPm25} ug/m3 at hour ${s.peakHour}. ` +
      `End of event ${s.endIndoorPm25} ug/m3 at ${s.endEach} eACH.`
    );
    items.push(
      `Lowest eACH during the event: ${s.minEachDuringEvent} at hour ${s.minEachHour}. ` +
      (s.meetsTargetAllHours
        ? `Stays at or above the ${result.targetEach} eACH target for the full event.`
        : `Falls below the ${result.targetEach} eACH target during the event.`)
    );
    if (s.totalFilterSwaps > 0) {
      items.push(
        `${s.totalFilterSwaps} filter swap${s.totalFilterSwaps === 1 ? "" : "s"} needed across ` +
        `${s.unitsRequiringSwap} unit${s.unitsRequiringSwap === 1 ? "" : "s"}. ` +
        replacementScheduleText(result.replacementEvents)
      );
    } else {
      items.push("No filter reaches its replacement threshold during this event.");
    }
    if (s.minPurifiersForTarget !== null) {
      items.push(
        `Minimum ${s.minPurifiersForTarget} purifier${s.minPurifiersForTarget === 1 ? "" : "s"} ` +
        `of the first listed type to hold ${result.targetEach} eACH for the full event with degradation.`
      );
    }
    items.push(
      "Dust holding capacities and the linear CADR degradation curve are planning assumptions, " +
      "not lab measurements. Real filter life varies with particle size, humidity, and fan curve."
    );
    return {
      title: "Smoke Event Filter-Loading and Replacement Estimate",
      items
    };
  }

  function replacementScheduleText(events) {
    if (!events || events.length === 0) {
      return "No replacements needed.";
    }
    const byHour = {};
    for (const ev of events) {
      if (!byHour[ev.hour]) {
        byHour[ev.hour] = [];
      }
      byHour[ev.hour].push(ev.unitLabel);
    }
    const parts = Object.keys(byHour)
      .map(Number)
      .sort((a, b) => a - b)
      .map((hour) => `hour ${hour}: ${byHour[hour].join(", ")}`);
    return `Swap at ${parts.join("; ")}.`;
  }

  return {
    CFM_TO_M3H,
    UG_PER_GRAM,
    HOURS_PER_STEP,
    MAX_TIMELINE_HOURS,
    MAX_PURIFIER_SEARCH,
    DEFAULT_REPLACE_THRESHOLD_FRACTION,
    DEFAULT_TARGET_EACH,
    DEFAULT_PARTICLE_MASS_MULTIPLIER,
    GOOD_THRESHOLD_PM25,
    FILTER_PRESETS,
    FILTER_PRESET_IDS,
    DEFAULT_FILTER_PRESET_ID,
    FILTER_STATE_PRESETS,
    FILTER_STATE_IDS,
    DEFAULT_FILTER_STATE_ID,
    SMOKE_LOAD_SCENARIOS,
    SMOKE_LOAD_SCENARIO_IDS,
    DEFAULT_SMOKE_LOAD_SCENARIO_ID,
    getSmokeLoadScenarios,
    getSmokeLoadScenario,
    getFilterPresets,
    getFilterPreset,
    getFilterStates,
    getFilterState,
    simulateFilterLoading,
    csvEscape,
    exportSmokeLoadCsv,
    smokeLoadPrintContent
  };
});
