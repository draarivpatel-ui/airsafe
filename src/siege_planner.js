(function (root, factory) {
  const isNode = typeof module === "object" && module.exports;
  const api = factory(
    isNode ? require("./air_engine.js") : root.AirSafeEngine,
    isNode ? require("./smoke_load_estimator.js") : root.AirSafeSmokeLoad
  );
  if (isNode) {
    module.exports = api;
  }
  root.AirSafeSiege = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function (engine, smokeLoad) {
  "use strict";

  // Multi-day wildfire siege and filter-swap countdown planner.
  //
  // This module adds no new physics. Both purifier strategies are run through
  // smokeLoad.simulateFilterLoading, the same coupled mass-balance and
  // dust-loading engine the filter-loading estimator uses. The room without a
  // purifier uses the same closed-form hourly step with zero CADR, because the
  // loading engine requires at least one purifier. What is new here is the
  // side-by-side comparison, the hours below the EPA Moderate ceiling, the
  // dose avoided, the episode cost, and the countdown to the next swap.
  //
  // The smoke patterns, filter capacities, and prices are planning
  // assumptions, not forecasts, lab measurements, or vendor quotes.

  const SAFE_LIMIT_PM25 = engine.MODERATE_THRESHOLD_PM25;
  const TARGET_EACH = engine.CLEAN_ROOM_TARGET_EACH;
  // Same cap the main planner puts on its box count.
  const MAX_UNITS = 20;
  const HOURS_PER_DAY = 24;
  // Loading only approaches 100 percent in the linear curve, so a trigger of 1
  // means the filter is never swapped.
  const NEVER_SWAP_FRACTION = 1;
  const MIN_ADDED_SAFE_HOURS = 0.1;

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
    return JSON.parse(JSON.stringify(value));
  }

  function roundTo(value, digits) {
    const factor = Math.pow(10, digits);
    return Math.round((value + Number.EPSILON) * factor) / factor;
  }

  // One repeating day shape: cleaner before dawn, smokiest in early afternoon.
  // It averages 1, so each daily figure below is that day's mean PM2.5.
  const DAY_SHAPE = deepFreeze([
    0.80, 0.78, 0.76, 0.75, 0.77, 0.82, 0.90, 0.98, 1.06, 1.12, 1.18, 1.22,
    1.25, 1.26, 1.25, 1.22, 1.17, 1.12, 1.06, 1.00, 0.95, 0.90, 0.86, 0.82
  ]);

  function hoursFromDailyMeans(dailyMeans) {
    const hours = [];
    for (const mean of dailyMeans) {
      for (const factor of DAY_SHAPE) {
        hours.push(roundTo(mean * factor, 1));
      }
    }
    return hours;
  }

  const HAZE_TEN_DAYS = [55, 65, 80, 95, 85, 70, 60, 50, 75, 90];

  const SIEGE_PRESETS = deepFreeze([
    {
      id: "severe-7d",
      label: "7-Day Severe Smoke Siege",
      description: "A week of dense smoke with no clean day. Daily means from 130 to 255 µg/m³.",
      outdoorPm25ByHour: hoursFromDailyMeans([140, 200, 245, 255, 225, 180, 130])
    },
    {
      id: "intermittent-14d",
      label: "14-Day Intermittent Plume",
      description: "Three smoke plumes with clean breaks between them. Smoky days from 120 to 220 µg/m³.",
      outdoorPm25ByHour: hoursFromDailyMeans([120, 190, 150, 15, 12, 160, 220, 170, 14, 12, 130, 200, 140, 20])
    },
    {
      id: "haze-30d",
      label: "30-Day Seasonal Haze",
      description: "A month of thinner haze that never fully clears. Daily means from 50 to 95 µg/m³.",
      outdoorPm25ByHour: hoursFromDailyMeans([...HAZE_TEN_DAYS, ...HAZE_TEN_DAYS, ...HAZE_TEN_DAYS])
    }
  ]);
  const DEFAULT_PRESET_ID = "severe-7d";

  // Prices and watts come from the planner's own purifier presets, and filter
  // capacity from the filter-loading presets, so there is one source for each.
  // The box uses the 401 CFM the EPA measured in smoke, not the 450 preset.
  function buildKit(id, label, shortLabel, unitNoun, purifierId, cadrCfm, filterPresetId) {
    const purifier = engine.CLEANER_PRESETS[purifierId];
    const filter = smokeLoad.getFilterPreset(filterPresetId);
    return {
      id,
      label,
      shortLabel,
      unitNoun,
      cadrCfm,
      watts: purifier.wattsMedium === undefined ? purifier.watts : purifier.wattsMedium,
      unitPrice: purifier.upfrontCost,
      filterCost: purifier.replacementFilterCost,
      filterPresetId,
      dustHoldingCapacityGrams: filter.dustHoldingCapacityGrams
    };
  }

  const KITS = deepFreeze({
    cr_box: buildKit("cr_box", "DIY Corsi-Rosenthal box", "CR box", "box",
      "corsi_rosenthal", engine.CR_BOX_MEASURED_SMOKE_CFM, "merv13_1inch"),
    hepa: buildKit("hepa", "Commercial HEPA purifier", "HEPA", "unit",
      "commercial_classroom", engine.CLEANER_PRESETS.commercial_classroom.cfm, "hepa_h13")
  });
  const KIT_IDS = deepFreeze(Object.keys(KITS));

  const TRIGGER_OPTIONS = deepFreeze([
    { fraction: 0.8, label: "80% loaded (default)" },
    { fraction: 0.65, label: "65% loaded" },
    { fraction: 0.5, label: "50% loaded (early swap)" }
  ]);
  const DEFAULT_TRIGGER_FRACTION = smokeLoad.DEFAULT_REPLACE_THRESHOLD_FRACTION;
  const EARLY_TRIGGER_FRACTION = 0.5;
  const DEFAULT_FILTER_STATE_ID = "late_season";

  function getSiegePresets() {
    return clone(SIEGE_PRESETS);
  }

  function getSiegePreset(id) {
    const preset = SIEGE_PRESETS.find((item) => item.id === id);
    return preset ? clone(preset) : null;
  }

  // Fewest units that reach 5 eACH with fresh filters, capped like the main
  // planner's box count.
  function unitsForRoom(kitId, volumeFt3) {
    const needed = Math.max(1, Math.ceil((TARGET_EACH * volumeFt3) / (60 * KITS[kitId].cadrCfm)));
    return { count: Math.min(needed, MAX_UNITS), capped: needed > MAX_UNITS };
  }

  // One hour with constant outdoor smoke and constant CADR. The curve only
  // rises or only falls inside the hour, so it crosses the limit at most once.
  function solveHour(startPm25, outdoorPm25, each, room) {
    const loss = room.infiltrationAch + room.depositionRatePerHour + each;
    if (!(loss > 0)) {
      return { endPm25: startPm25, dose: startPm25, safeFraction: startPm25 <= SAFE_LIMIT_PM25 ? 1 : 0 };
    }
    const settled = (room.infiltrationAch * room.penetrationFactor * outdoorPm25) / loss;
    const decay = Math.exp(-loss);
    const endPm25 = settled + (startPm25 - settled) * decay;
    const dose = settled + ((startPm25 - settled) * (1 - decay)) / loss;
    const startsSafe = startPm25 <= SAFE_LIMIT_PM25;
    const endsSafe = endPm25 <= SAFE_LIMIT_PM25;
    let safeFraction = startsSafe ? 1 : 0;
    if (startsSafe !== endsSafe) {
      const crossing = -Math.log((SAFE_LIMIT_PM25 - settled) / (startPm25 - settled)) / loss;
      safeFraction = startsSafe ? crossing : 1 - crossing;
    }
    return { endPm25, dose, safeFraction };
  }

  function summarize(points, room) {
    let safeHours = 0;
    let dose = 0;
    let peakPm25 = 0;
    for (let i = 0; i < points.length - 1; i += 1) {
      const solved = solveHour(points[i].indoorPm25, points[i].outdoorPm25, points[i].each, room);
      safeHours += solved.safeFraction;
      dose += solved.dose;
    }
    for (const point of points) {
      peakPm25 = Math.max(peakPm25, point.indoorPm25);
    }
    return { safeHours, dose, peakPm25 };
  }

  function runWithoutPurifier(outdoor, room) {
    const points = [];
    let indoorPm25 = outdoor[0] * room.penetrationFactor;
    for (let hour = 0; hour <= outdoor.length; hour += 1) {
      const outdoorPm25 = outdoor[Math.min(hour, outdoor.length - 1)];
      points.push({ hour, outdoorPm25, indoorPm25, cadrCfm: 0, each: 0 });
      indoorPm25 = solveHour(indoorPm25, outdoorPm25, 0, room).endPm25;
    }
    return { points, swaps: [], ...summarize(points, room) };
  }

  function runWithPurifier(outdoor, room, kit, count, initialLoadingFraction, triggerFraction) {
    const result = smokeLoad.simulateFilterLoading({
      outdoorPm25ByHour: outdoor,
      roomVolumeFt3: room.volumeFt3,
      infiltrationAch: room.infiltrationAch,
      penetrationFactor: room.penetrationFactor,
      depositionRatePerHour: room.depositionRatePerHour,
      initialIndoorPm25: null,
      replaceThresholdFraction: triggerFraction,
      purifiers: [{
        filterPresetId: kit.filterPresetId,
        label: kit.shortLabel,
        ratedCadrCfm: kit.cadrCfm,
        count,
        dustHoldingCapacityGrams: kit.dustHoldingCapacityGrams,
        initialLoadingFraction
      }]
    });
    const points = result.hourly.map((point) => ({
      hour: point.hour,
      outdoorPm25: point.outdoorPm25,
      indoorPm25: point.indoorPm25,
      cadrCfm: point.totalEffectiveCadrCfm,
      each: point.effectiveEach
    }));
    const last = result.hourly[result.hourly.length - 1];
    points.push({
      hour: result.steps,
      outdoorPm25: last.outdoorPm25,
      indoorPm25: last.indoorNextPm25,
      cadrCfm: result.summary.endEffectiveCadrCfm,
      each: result.summary.endEach
    });
    // Units of one kit see the same air and load together, so events that share
    // an hour are one trip to change every filter set.
    const swaps = [];
    for (const event of result.replacementEvents) {
      let swap = swaps.find((item) => item.hour === event.hour);
      if (!swap) {
        swap = {
          hour: event.hour,
          day: dayOfHour(event.hour),
          filterSets: 0,
          loadingFraction: event.loadingFraction,
          cadrBeforeCfm: 0,
          cadrAfterCfm: points[event.hour].cadrCfm
        };
        swaps.push(swap);
      }
      swap.filterSets += 1;
      swap.cadrBeforeCfm = roundTo(swap.cadrBeforeCfm + event.effectiveCadrCfmAtReplace, 1);
    }
    return { points, swaps, ...summarize(points, room) };
  }

  function dayOfHour(hour) {
    return Math.floor(hour / HOURS_PER_DAY) + 1;
  }

  function finishStrategy(run, baseline, hours, kit, count, electricityRatePerKwh) {
    const filterSets = run.swaps.reduce((sum, swap) => sum + swap.filterSets, 0);
    const filterCost = kit ? filterSets * kit.filterCost : 0;
    const electricityCost = kit ? (kit.watts * count * hours * electricityRatePerKwh) / 1000 : 0;
    const addedSafeHours = run.safeHours - baseline.safeHours;
    const runningCost = filterCost + electricityCost;
    return {
      points: run.points,
      swaps: run.swaps,
      safeHours: roundTo(run.safeHours, 1),
      addedSafeHours: roundTo(addedSafeHours, 1),
      peakPm25: roundTo(run.peakPm25, 1),
      dose: roundTo(run.dose, 1),
      doseAvoidedPercent: baseline.dose > 0 ? roundTo((1 - run.dose / baseline.dose) * 100, 1) : 0,
      filterSets,
      filterCost: roundTo(filterCost, 2),
      electricityCost: roundTo(electricityCost, 2),
      runningCost: roundTo(runningCost, 2),
      costPerAddedSafeHour: kit && addedSafeHours >= MIN_ADDED_SAFE_HOURS
        ? roundTo(runningCost / addedSafeHours, 2)
        : null,
      allInCostPerAddedSafeHour: kit && addedSafeHours >= MIN_ADDED_SAFE_HOURS
        ? roundTo((runningCost + count * kit.unitPrice) / addedSafeHours, 2)
        : null
    };
  }

  function requireNumber(value, min, max, name) {
    if (typeof value !== "number" || !Number.isFinite(value) || value < min || value > max) {
      throw new Error(`${name} must be a number from ${min} to ${max}.`);
    }
  }

  // Runs one smoke episode for the room without a purifier and, for each kit,
  // with filters never swapped and with filters swapped at the trigger.
  function planSiege(options) {
    if (!options || typeof options !== "object" || !options.room || typeof options.room !== "object") {
      throw new Error("A room is required to plan a smoke siege.");
    }
    const preset = SIEGE_PRESETS.find((item) => item.id === (options.presetId || DEFAULT_PRESET_ID));
    if (!preset) {
      throw new Error("Unknown smoke siege preset.");
    }
    const filterState = smokeLoad.getFilterState(options.filterStateId || DEFAULT_FILTER_STATE_ID);
    if (!filterState) {
      throw new Error("Unknown filter state.");
    }
    const triggerFraction = options.triggerFraction === undefined ? DEFAULT_TRIGGER_FRACTION : options.triggerFraction;
    const electricityRatePerKwh = options.electricityRatePerKwh === undefined ? 0 : options.electricityRatePerKwh;
    const room = {
      volumeFt3: options.room.volumeFt3,
      infiltrationAch: options.room.infiltrationAch,
      penetrationFactor: options.room.penetrationFactor,
      depositionRatePerHour: options.room.depositionRatePerHour
    };
    requireNumber(room.volumeFt3, 1, 1e12, "Room volume");
    requireNumber(room.infiltrationAch, 0, 100, "Infiltration");
    requireNumber(room.penetrationFactor, 0, 1, "Penetration factor");
    requireNumber(room.depositionRatePerHour, 0, 100, "Deposition rate");
    requireNumber(triggerFraction, 0.1, 0.95, "Swap trigger");
    requireNumber(electricityRatePerKwh, 0, 1000, "Electricity rate");

    const outdoor = preset.outdoorPm25ByHour.slice();
    const hours = outdoor.length;
    const baseline = runWithoutPurifier(outdoor, room);
    const kits = {};
    for (const kitId of KIT_IDS) {
      const kit = KITS[kitId];
      const { count, capped } = unitsForRoom(kitId, room.volumeFt3);
      const run = (trigger) => finishStrategy(
        runWithPurifier(outdoor, room, kit, count, filterState.initialLoadingFraction, trigger),
        baseline, hours, kit, count, electricityRatePerKwh
      );
      kits[kitId] = {
        kit: clone(kit),
        count,
        capped,
        ratedCadrCfm: count * kit.cadrCfm,
        unitsPrice: count * kit.unitPrice,
        neverSwapped: run(NEVER_SWAP_FRACTION),
        swapPlan: run(triggerFraction),
        earlySwap: run(EARLY_TRIGGER_FRACTION)
      };
    }
    return {
      preset: { id: preset.id, label: preset.label, description: preset.description },
      hours,
      days: hours / HOURS_PER_DAY,
      safeLimitPm25: SAFE_LIMIT_PM25,
      triggerFraction,
      filterState,
      electricityRatePerKwh,
      room,
      noPurifier: finishStrategy(baseline, baseline, hours, null, 0, electricityRatePerKwh),
      kits
    };
  }

  // Hours from the chosen moment to the next swap. Null means no swap is due
  // before the episode ends.
  function countdownAt(strategy, hour) {
    const next = strategy.swaps.find((swap) => swap.hour >= hour);
    return next ? { hoursLeft: next.hour - hour, swap: next } : null;
  }

  // An earlier swap is worth pointing out only when it buys at least one more
  // hour below the limit for the same filter money or less.
  function earlySwapGain(entry) {
    const gain = roundTo(entry.earlySwap.safeHours - entry.swapPlan.safeHours, 1);
    return entry.swapPlan.filterSets > 0 && gain >= 1 && entry.earlySwap.filterCost <= entry.swapPlan.filterCost
      ? gain
      : null;
  }

  function durationText(hours) {
    const days = Math.floor(hours / HOURS_PER_DAY);
    const rest = hours % HOURS_PER_DAY;
    if (days === 0) {
      return `${rest} h`;
    }
    return rest === 0 ? `${days} d` : `${days} d ${rest} h`;
  }

  function unitsText(entry) {
    const plural = entry.kit.unitNoun === "box" ? "boxes" : "units";
    return `${entry.count} ${entry.count === 1 ? entry.kit.unitNoun : plural}`;
  }

  function exportSiegeCsv(plan) {
    if (!plan || !plan.kits) {
      throw new Error("A siege plan is required for CSV export.");
    }
    const { cr_box: cr, hepa } = plan.kits;
    const rows = [[
      "hour", "day", "outdoor_pm25_ug_m3", "no_purifier_pm25_ug_m3",
      "cr_never_swapped_pm25_ug_m3", "cr_never_swapped_cadr_cfm", "cr_swap_plan_pm25_ug_m3", "cr_swap_plan_cadr_cfm",
      "hepa_never_swapped_pm25_ug_m3", "hepa_never_swapped_cadr_cfm", "hepa_swap_plan_pm25_ug_m3", "hepa_swap_plan_cadr_cfm"
    ]];
    for (let hour = 0; hour < plan.hours; hour += 1) {
      const row = [hour, dayOfHour(hour), plan.noPurifier.points[hour].outdoorPm25, roundTo(plan.noPurifier.points[hour].indoorPm25, 2)];
      for (const strategy of [cr.neverSwapped, cr.swapPlan, hepa.neverSwapped, hepa.swapPlan]) {
        row.push(roundTo(strategy.points[hour].indoorPm25, 2), strategy.points[hour].cadrCfm);
      }
      rows.push(row);
    }
    rows.push([]);
    rows.push(["strategy", "units", "safe_hours", "dose_avoided_percent", "swap_hours", "filter_cost_usd", "electricity_cost_usd", "running_cost_per_added_safe_hour_usd", "all_in_cost_per_added_safe_hour_usd"]);
    const summaryRow = (label, count, item) => rows.push([
      label, count, item.safeHours, item.doseAvoidedPercent, item.swaps.map((swap) => swap.hour).join(" ") || "none",
      item.filterCost, item.electricityCost, item.costPerAddedSafeHour === null ? "n/a" : item.costPerAddedSafeHour,
      item.allInCostPerAddedSafeHour === null ? "n/a" : item.allInCostPerAddedSafeHour
    ]);
    summaryRow("No purifier", 0, plan.noPurifier);
    for (const entry of [cr, hepa]) {
      summaryRow(`${entry.kit.label}, never swapped`, entry.count, entry.neverSwapped);
      summaryRow(`${entry.kit.label}, swap plan`, entry.count, entry.swapPlan);
    }
    return rows.map((row) => row.map(smokeLoad.csvEscape).join(",")).join("\n") + "\n";
  }

  function siegePrintContent(plan) {
    if (!plan || !plan.kits) {
      throw new Error("A siege plan is required for print content.");
    }
    const line = (entry) => {
      const item = entry.swapPlan;
      const swaps = item.swaps.length === 0
        ? "no swap due"
        : `swap at ${item.swaps.map((swap) => `day ${swap.day} (hour ${swap.hour})`).join(", ")}`;
      return `${entry.kit.label}, ${unitsText(entry)}: ${swaps}, filters $${item.filterCost}, ` +
        `${item.safeHours} of ${plan.hours} hours at or below ${plan.safeLimitPm25} µg/m³, ${item.doseAvoidedPercent}% of the smoke dose avoided.`;
    };
    return {
      title: `Filter-swap plan: ${plan.preset.label}`,
      items: [
        `${plan.filterState.label} at the start, swapped at ${roundTo(plan.triggerFraction * 100, 0)}% loaded. No purifier: ${plan.noPurifier.safeHours} of ${plan.hours} hours.`,
        line(plan.kits.cr_box),
        line(plan.kits.hepa),
        "Planning estimate for one well-mixed room, not a certified room monitor."
      ]
    };
  }

  return {
    SAFE_LIMIT_PM25,
    TARGET_EACH,
    MAX_UNITS,
    SIEGE_PRESETS,
    DEFAULT_PRESET_ID,
    KITS,
    KIT_IDS,
    TRIGGER_OPTIONS,
    DEFAULT_TRIGGER_FRACTION,
    EARLY_TRIGGER_FRACTION,
    DEFAULT_FILTER_STATE_ID,
    getSiegePresets,
    getSiegePreset,
    unitsForRoom,
    planSiege,
    countdownAt,
    earlySwapGain,
    dayOfHour,
    durationText,
    unitsText,
    exportSiegeCsv,
    siegePrintContent
  };
});
