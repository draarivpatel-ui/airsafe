(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  root.AirSafeEngine = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const SCHEMA_VERSION = 1;
  const SNAPSHOT_KIND = "airsafe-snapshot";
  const FT3_PER_M3 = 35.31466672148859;
  const M3_PER_FT3 = 0.028316846592;
  const M3H_PER_CFM = 1.69901079552;
  const CFM_PER_M3H = 1 / M3H_PER_CFM;
  const GOOD_THRESHOLD_PM25 = 9.0;
  const MODERATE_THRESHOLD_PM25 = 35.4;
  const CLEAN_ROOM_TARGET_EACH = 5;
  // The EPA AQI scale is defined from 0 through 500. Higher values are extrapolated
  // for planning only and are labeled as beyond the scale wherever they are shown.
  const EPA_AQI_SCALE_MAX = 500;
  // EPA measured 401 CFM in smoke for a four-filter box with a shroud. Box counts use
  // this lower figure, not the 450 and 600 CFM planning presets below.
  const CR_BOX_MEASURED_SMOKE_CFM = 401;
  const MAX_RECOMMENDED_BOXES = 20;
  const DEFAULT_SCENARIO_ID = "school-cr-classroom";

  const PM25_AQI_BREAKPOINTS = deepFreeze([
    {
      cLow: 0.0,
      cHigh: 9.0,
      aqiLow: 0,
      aqiHigh: 50,
      category: "Good",
      colorToken: "good",
      color: "#00e400",
      healthGuidance: "Air quality is satisfactory and poses little or no risk.",
      sensitiveGuidance: "People with asthma, children, and older adults can usually continue normal outdoor activity."
    },
    {
      cLow: 9.1,
      cHigh: 35.4,
      aqiLow: 51,
      aqiHigh: 100,
      category: "Moderate",
      colorToken: "moderate",
      color: "#ffff00",
      healthGuidance: "Air quality is acceptable, though unusually sensitive people should consider reducing prolonged or heavy exertion.",
      sensitiveGuidance: "People with asthma, children, and older adults should watch for coughing, wheeze, or shortness of breath."
    },
    {
      cLow: 35.5,
      cHigh: 55.4,
      aqiLow: 101,
      aqiHigh: 150,
      category: "Unhealthy for Sensitive Groups",
      colorToken: "usg",
      color: "#ff7e00",
      healthGuidance: "Sensitive groups should reduce prolonged or heavy outdoor exertion.",
      sensitiveGuidance: "People with asthma, children, and older adults should move activity indoors and use clean air when possible."
    },
    {
      cLow: 55.5,
      cHigh: 125.4,
      aqiLow: 151,
      aqiHigh: 200,
      category: "Unhealthy",
      colorToken: "unhealthy",
      color: "#ff0000",
      healthGuidance: "Everyone may begin to experience health effects; sensitive groups may experience more serious effects.",
      sensitiveGuidance: "People with asthma, children, and older adults should avoid outdoor exertion and remain in a cleaner indoor room."
    },
    {
      cLow: 125.5,
      cHigh: 225.4,
      aqiLow: 201,
      aqiHigh: 300,
      category: "Very Unhealthy",
      colorToken: "very-unhealthy",
      color: "#8f3f97",
      healthGuidance: "Health alert: the risk of health effects is increased for everyone.",
      sensitiveGuidance: "People with asthma, children, and older adults should stay indoors with filtration and avoid all outdoor exertion."
    },
    {
      cLow: 225.5,
      cHigh: 325.4,
      aqiLow: 301,
      aqiHigh: 500,
      category: "Hazardous",
      colorToken: "hazardous",
      color: "#7e0023",
      healthGuidance: "Emergency conditions: everyone is more likely to be affected.",
      sensitiveGuidance: "People with asthma, children, and older adults should remain in a filtered clean room and seek medical advice for symptoms."
    }
  ]);

  const ENVELOPE_PRESETS = deepFreeze({
    tight: { id: "tight", label: "Tight newer envelope", ach: 0.25 },
    average: { id: "average", label: "Average envelope", ach: 0.5 },
    leaky: { id: "leaky", label: "Leaky older envelope", ach: 1.1 }
  });

  const CLEANER_PRESETS = deepFreeze({
    commercial_small: {
      id: "commercial_small",
      label: "Commercial HEPA, small bedroom",
      kind: "commercial",
      cfm: 120,
      watts: 35,
      upfrontCost: 120,
      replacementFilterCost: 35,
      filterIntervalMonths: 12,
      description: "Compact commercial HEPA purifier for a bedroom."
    },
    commercial_medium: {
      id: "commercial_medium",
      label: "Commercial HEPA, medium living room",
      kind: "commercial",
      cfm: 240,
      watts: 60,
      upfrontCost: 220,
      replacementFilterCost: 60,
      filterIntervalMonths: 12,
      description: "Commercial HEPA purifier for a living room or large bedroom."
    },
    commercial_large: {
      id: "commercial_large",
      label: "Commercial HEPA, large open plan",
      kind: "commercial",
      cfm: 380,
      watts: 90,
      upfrontCost: 360,
      replacementFilterCost: 90,
      filterIntervalMonths: 12,
      description: "High capacity commercial HEPA purifier for open plan spaces."
    },
    commercial_classroom: {
      id: "commercial_classroom",
      label: "Commercial HEPA, school classroom",
      kind: "commercial",
      cfm: 450,
      watts: 110,
      upfrontCost: 450,
      replacementFilterCost: 110,
      filterIntervalMonths: 12,
      description: "Classroom-sized commercial HEPA purifier."
    },
    corsi_rosenthal: {
      id: "corsi_rosenthal",
      label: "DIY Corsi-Rosenthal box",
      kind: "diy",
      cfmMedium: 450,
      cfmHigh: 600,
      wattsMedium: 75,
      wattsHigh: 95,
      upfrontCost: 65,
      replacementFilterCost: 40,
      filterIntervalMonths: 6,
      description: "Four 20 by 20 inch MERV-13 filters plus a 20 inch box fan."
    },
    single_filter_fan: {
      id: "single_filter_fan",
      label: "Single-filter box fan, MERV-13",
      kind: "diy",
      cfm: 180,
      watts: 55,
      upfrontCost: 30,
      replacementFilterCost: 15,
      filterIntervalMonths: 6,
      description: "One MERV-13 furnace filter attached to a modern fused box fan."
    },
    custom: {
      id: "custom",
      label: "Custom purifier",
      kind: "custom",
      cfm: 150,
      watts: 50,
      upfrontCost: 100,
      replacementFilterCost: 40,
      filterIntervalMonths: 12,
      description: "User-entered purifier performance and cost."
    }
  });

  const SOURCE_PRESETS = deepFreeze({
    none: { id: "none", label: "No indoor source", rateUgPerHour: 0 },
    gas_stove: { id: "gas_stove", label: "Gas stove cooking spike", rateUgPerHour: 12000 },
    candle: { id: "candle", label: "Burning candle spike", rateUgPerHour: 2500 },
    incense: { id: "incense", label: "Burning incense spike", rateUgPerHour: 9000 },
    custom: { id: "custom", label: "Custom indoor source", rateUgPerHour: 0 }
  });

  const MASK_TYPES = deepFreeze([
    { id: "none", label: "No mask", reduction: 0, note: "No reduction in inhaled particle exposure." },
    { id: "cloth", label: "Cloth mask", reduction: 0.25, note: "Highly variable fit and fabric; use only when nothing better is available." },
    { id: "surgical", label: "Surgical mask", reduction: 0.55, note: "Better material filtration, but side leakage remains common." },
    { id: "kn95", label: "Well-fitted KN95", reduction: 0.85, note: "A close facial seal matters more than the label alone." },
    { id: "n95", label: "Fit-tested N95", reduction: 0.95, note: "Best protection in this list when fit-tested and worn consistently." }
  ]);

  const STARTER_SCENARIOS = deepFreeze([
    {
      id: "school-cr-classroom",
      title: "Public School Classroom",
      subtitle: "AQI 165, two DIY Corsi-Rosenthal boxes",
      audience: "Schools",
      input: {
        units: "imperial",
        room: { length: 24, width: 30, height: 9 },
        outdoorMode: "aqi",
        outdoorAqi: 165,
        outdoorPm25: 0,
        envelope: "average",
        penetrationFactor: 0.85,
        depositionRatePerHour: 0.25,
        initialIndoorPm25: 80,
        cleaners: [{ type: "corsi_rosenthal", count: 2, speed: "medium" }],
        indoorSource: { type: "none", startMinute: 0, durationMinutes: 0, continuous: false },
        durationMinutes: 180,
        hoursPerDay: 7,
        electricityRatePerKwh: 0.14
      }
    },
    {
      id: "wildfire-bedroom-hepa",
      title: "Wildfire Smoke Emergency",
      subtitle: "AQI 220, bedroom plus medium HEPA",
      audience: "Families",
      input: {
        units: "imperial",
        room: { length: 12, width: 10, height: 8 },
        outdoorMode: "aqi",
        outdoorAqi: 220,
        outdoorPm25: 0,
        envelope: "average",
        penetrationFactor: 0.8,
        depositionRatePerHour: 0.25,
        initialIndoorPm25: 80,
        cleaners: [{ type: "commercial_medium", count: 1 }],
        indoorSource: { type: "none", startMinute: 0, durationMinutes: 0, continuous: false },
        durationMinutes: 180,
        hoursPerDay: 12,
        electricityRatePerKwh: 0.16
      }
    },
    {
      id: "leaky-apartment-warning",
      title: "Leaky 1940s Apartment Warning",
      subtitle: "AQI 185 with no filtration",
      audience: "Renters",
      input: {
        units: "imperial",
        room: { length: 16, width: 14, height: 8 },
        outdoorMode: "aqi",
        outdoorAqi: 185,
        outdoorPm25: 0,
        envelope: "leaky",
        penetrationFactor: 0.9,
        depositionRatePerHour: 0.25,
        initialIndoorPm25: null,
        cleaners: [],
        indoorSource: { type: "none", startMinute: 0, durationMinutes: 0, continuous: false },
        durationMinutes: 180,
        hoursPerDay: 12,
        electricityRatePerKwh: 0.16
      }
    },
    {
      id: "woodsmoke-stove-spike",
      title: "Winter Woodsmoke Inversion",
      subtitle: "Woodsmoke outdoors plus a gas stove cooking spike",
      audience: "Families",
      input: {
        units: "imperial",
        room: { length: 15, width: 12, height: 8 },
        outdoorMode: "aqi",
        outdoorAqi: 132,
        outdoorPm25: 0,
        envelope: "tight",
        penetrationFactor: 0.75,
        depositionRatePerHour: 0.25,
        initialIndoorPm25: 24,
        cleaners: [{ type: "single_filter_fan", count: 1 }],
        indoorSource: { type: "gas_stove", startMinute: 20, durationMinutes: 40, continuous: false },
        durationMinutes: 180,
        hoursPerDay: 10,
        electricityRatePerKwh: 0.16
      }
    },
    {
      id: "asthma-clean-room-target",
      title: "Asthma Clean-Room Target",
      subtitle: "Verify at least 5 equivalent clean-air changes per hour",
      audience: "Sensitive groups",
      input: {
        units: "imperial",
        room: { length: 14, width: 12, height: 8 },
        outdoorMode: "aqi",
        outdoorAqi: 160,
        outdoorPm25: 0,
        envelope: "tight",
        penetrationFactor: 0.7,
        depositionRatePerHour: 0.25,
        initialIndoorPm25: 55,
        cleaners: [{ type: "commercial_medium", count: 1 }],
        indoorSource: { type: "none", startMinute: 0, durationMinutes: 0, continuous: false },
        durationMinutes: 180,
        hoursPerDay: 16,
        electricityRatePerKwh: 0.16
      }
    }
  ]);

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

  function asNumber(value) {
    if (value === null || value === undefined || value === "") {
      return NaN;
    }
    return Number(value);
  }

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function roundTo(value, digits) {
    const factor = Math.pow(10, digits);
    return Math.round((value + Number.EPSILON) * factor) / factor;
  }

  function truncatePm25(value) {
    if (!finiteNumber(value) || value < 0) {
      throw new Error("PM2.5 concentration must be a finite number at or above zero.");
    }
    return Math.floor(value * 10 + 1e-9) / 10;
  }

  function breakpointForConcentration(truncatedConcentration) {
    for (const bp of PM25_AQI_BREAKPOINTS) {
      if (truncatedConcentration <= bp.cHigh) {
        return bp;
      }
    }
    return PM25_AQI_BREAKPOINTS[PM25_AQI_BREAKPOINTS.length - 1];
  }

  function breakpointForAqi(aqi) {
    for (const bp of PM25_AQI_BREAKPOINTS) {
      if (aqi <= bp.aqiHigh) {
        return bp;
      }
    }
    return PM25_AQI_BREAKPOINTS[PM25_AQI_BREAKPOINTS.length - 1];
  }

  function interpolateAqi(concentration, bp) {
    const slope = (bp.aqiHigh - bp.aqiLow) / (bp.cHigh - bp.cLow);
    return ((concentration - bp.cLow) * slope) + bp.aqiLow;
  }

  function pm25ToAqi(concentration) {
    const truncated = truncatePm25(concentration);
    const bp = breakpointForConcentration(truncated);
    const exact = interpolateAqi(truncated, bp);
    const rounded = Math.round(exact);
    return {
      aqi: rounded,
      aqiExact: exact,
      beyondEpaScale: rounded > EPA_AQI_SCALE_MAX,
      concentrationInput: concentration,
      concentrationTruncated: truncated,
      category: bp.category,
      colorToken: bp.colorToken,
      color: bp.color,
      healthGuidance: bp.healthGuidance,
      sensitiveGuidance: bp.sensitiveGuidance,
      breakpoint: clone(bp)
    };
  }

  function aqiToPm25(aqi) {
    if (!finiteNumber(aqi) || aqi < 0) {
      throw new Error("AQI must be a finite number at or above zero.");
    }
    const bp = breakpointForAqi(aqi);
    const slope = (bp.aqiHigh - bp.aqiLow) / (bp.cHigh - bp.cLow);
    const concentration = bp.cLow + ((aqi - bp.aqiLow) / slope);
    return {
      pm25: concentration,
      aqiInput: aqi,
      category: bp.category,
      colorToken: bp.colorToken,
      color: bp.color,
      healthGuidance: bp.healthGuidance,
      sensitiveGuidance: bp.sensitiveGuidance,
      breakpoint: clone(bp)
    };
  }

  // Inline disclosure appended wherever an AQI above the EPA 0-500 scale is shown.
  function aqiScaleNote(aqi) {
    return finiteNumber(aqi) && aqi > EPA_AQI_SCALE_MAX ? " (beyond the EPA 0-500 scale)" : "";
  }

  function cfmToM3h(cfm) {
    return cfm * M3H_PER_CFM;
  }

  function m3hToCfm(m3h) {
    return m3h * CFM_PER_M3H;
  }

  function feetToMeters(feet) {
    return feet * 0.3048;
  }

  function metersToFeet(meters) {
    return meters / 0.3048;
  }

  function cleanerPresetIds() {
    return Object.keys(CLEANER_PRESETS);
  }

  function getCleanerPreset(type) {
    return CLEANER_PRESETS[type] || null;
  }

  function normalizeCleaner(input) {
    const source = typeof input === "string" ? { type: input } : (input && typeof input === "object" ? input : {});
    const type = source.type || source.id || "commercial_medium";
    const preset = CLEANER_PRESETS[type];
    if (!preset) {
      throw new Error(`Unknown purifier type: ${type}`);
    }
    const countRaw = source.count === undefined ? 1 : asNumber(source.count);
    const count = Math.floor(countRaw);
    if (!Number.isFinite(countRaw) || count !== countRaw || count < 1 || count > 20) {
      throw new Error("Purifier count must be a whole number from 1 through 20.");
    }
    let cfm;
    let watts;
    let upfrontCost;
    let replacementFilterCost;
    let filterIntervalMonths;
    let speed = "medium";
    const presetFilterInterval = source.filterIntervalMonths === undefined
      ? preset.filterIntervalMonths
      : asNumber(source.filterIntervalMonths);
    if (type === "custom") {
      cfm = finiteNumber(asNumber(source.cfm)) ? asNumber(source.cfm) : m3hToCfm(asNumber(source.m3h));
      watts = asNumber(source.watts);
      upfrontCost = asNumber(source.upfrontCost);
      replacementFilterCost = asNumber(source.replacementFilterCost);
      filterIntervalMonths = asNumber(source.filterIntervalMonths);
    } else if (type === "corsi_rosenthal") {
      if (source.speed !== undefined && source.speed !== null && source.speed !== "" && source.speed !== "medium" && source.speed !== "high") {
        throw new Error("Corsi-Rosenthal fan speed must be medium or high.");
      }
      speed = source.speed === "high" ? "high" : "medium";
      cfm = speed === "high" ? preset.cfmHigh : preset.cfmMedium;
      watts = speed === "high" ? preset.wattsHigh : preset.wattsMedium;
      upfrontCost = preset.upfrontCost;
      replacementFilterCost = preset.replacementFilterCost;
      filterIntervalMonths = presetFilterInterval;
    } else {
      speed = "standard";
      cfm = preset.cfm;
      watts = preset.watts;
      upfrontCost = preset.upfrontCost;
      replacementFilterCost = preset.replacementFilterCost;
      filterIntervalMonths = presetFilterInterval;
    }
    const values = { cfm, watts, upfrontCost, replacementFilterCost, filterIntervalMonths };
    for (const [key, value] of Object.entries(values)) {
      if (!finiteNumber(value) || value < 0) {
        throw new Error(`Purifier ${key} must be a finite nonnegative number.`);
      }
    }
    if (cfm <= 0) {
      throw new Error("Purifier CADR must be above zero.");
    }
    if (filterIntervalMonths <= 0) {
      throw new Error("Replacement filter interval must be above zero months.");
    }
    return {
      type,
      id: type,
      label: preset.label,
      kind: preset.kind,
      count,
      speed,
      cfm,
      cfmM3h: cfmToM3h(cfm),
      watts,
      upfrontCost,
      replacementFilterCost,
      filterIntervalMonths,
      description: preset.description
    };
  }

  function normalizeCleanerFleet(cleaners) {
    const list = Array.isArray(cleaners) ? cleaners : [];
    return list.map((item, index) => {
      try {
        return normalizeCleaner(item);
      } catch (error) {
        throw new Error(`Purifier ${index + 1}: ${error.message}`);
      }
    });
  }

  function normalizeSource(input) {
    const source = input && typeof input === "object" ? input : {};
    const type = source.type || "none";
    const preset = SOURCE_PRESETS[type];
    if (!preset) {
      throw new Error(`Unknown indoor source type: ${type}`);
    }
    const rate = source.rateUgPerHour === undefined || source.rateUgPerHour === null || source.rateUgPerHour === ""
      ? preset.rateUgPerHour
      : asNumber(source.rateUgPerHour);
    const startMinute = source.startMinute === undefined ? 0 : asNumber(source.startMinute);
    const durationMinutes = source.durationMinutes === undefined || source.durationMinutes === null || source.durationMinutes === ""
      ? 0
      : asNumber(source.durationMinutes);
    const continuous = source.continuous === true;
    return {
      type,
      label: preset.label,
      rateUgPerHour: finiteNumber(rate) ? rate : NaN,
      startMinute: finiteNumber(startMinute) ? startMinute : NaN,
      durationMinutes: finiteNumber(durationMinutes) ? durationMinutes : NaN,
      continuous
    };
  }

  function defaultInput() {
    return clone(STARTER_SCENARIOS.find((item) => item.id === DEFAULT_SCENARIO_ID).input);
  }

  function normalizeInput(input) {
    const source = input && typeof input === "object" ? clone(input) : defaultInput();
    const roomInput = source.room && typeof source.room === "object" ? source.room : {};
    const units = source.units === undefined || source.units === null || source.units === "" ? "imperial" : source.units;
    const room = {
      length: asNumber(roomInput.length),
      width: asNumber(roomInput.width),
      height: asNumber(roomInput.height)
    };
    const outdoorMode = source.outdoorMode === undefined || source.outdoorMode === null || source.outdoorMode === "" ? "aqi" : source.outdoorMode;
    const outdoorAqi = asNumber(source.outdoorAqi);
    const outdoorPm25 = asNumber(source.outdoorPm25);
    let pm25;
    if (outdoorMode === "pm25") {
      pm25 = outdoorPm25;
    } else if (outdoorMode === "aqi") {
      pm25 = finiteNumber(outdoorAqi) && outdoorAqi >= 0 ? aqiToPm25(outdoorAqi).pm25 : NaN;
    } else {
      pm25 = NaN;
    }
    const indoorSource = normalizeSource(source.indoorSource);
    const continuousLegacyRate = asNumber(source.sourceRateUgPerHour);
    if (finiteNumber(continuousLegacyRate) && continuousLegacyRate > 0) {
      indoorSource.type = indoorSource.type === "none" ? "custom" : indoorSource.type;
      indoorSource.rateUgPerHour = continuousLegacyRate;
      indoorSource.continuous = true;
    }
    return {
      units,
      room,
      outdoorMode,
      outdoorAqi,
      outdoorPm25,
      outdoorPm25Resolved: pm25,
      envelope: source.envelope || "average",
      customAch: source.customAch === undefined || source.customAch === null || source.customAch === "" ? NaN : asNumber(source.customAch),
      penetrationFactor: source.penetrationFactor === undefined ? 0.8 : asNumber(source.penetrationFactor),
      depositionRatePerHour: source.depositionRatePerHour === undefined ? 0.25 : asNumber(source.depositionRatePerHour),
      initialIndoorPm25: source.initialIndoorPm25 === undefined || source.initialIndoorPm25 === null || source.initialIndoorPm25 === "" ? null : asNumber(source.initialIndoorPm25),
      cleaners: normalizeCleanerFleet(source.cleaners),
      indoorSource,
      durationMinutes: source.durationMinutes === undefined ? 180 : asNumber(source.durationMinutes),
      hoursPerDay: source.hoursPerDay === undefined ? 12 : asNumber(source.hoursPerDay),
      electricityRatePerKwh: source.electricityRatePerKwh === undefined ? 0.16 : asNumber(source.electricityRatePerKwh)
    };
  }

  function validateInput(input) {
    const errors = [];
    let n;
    try {
      n = normalizeInput(input);
    } catch (error) {
      return [error.message];
    }
    if (n.units !== "imperial" && n.units !== "metric") {
      errors.push("Units must be imperial or metric.");
    }
    for (const key of ["length", "width", "height"]) {
      if (!finiteNumber(n.room[key]) || n.room[key] <= 0 || n.room[key] > 1000) {
        errors.push(`Room ${key} must be a number above zero and at most 1000.`);
      }
    }
    if (n.outdoorMode !== "aqi" && n.outdoorMode !== "pm25") {
      errors.push("Outdoor input mode must be AQI or PM2.5.");
    }
    if (n.outdoorMode === "aqi") {
      if (!finiteNumber(n.outdoorAqi) || n.outdoorAqi < 0 || n.outdoorAqi > 999) {
        errors.push("Outdoor AQI must be a number from 0 through 999.");
      }
    } else if (!finiteNumber(n.outdoorPm25) || n.outdoorPm25 < 0 || n.outdoorPm25 > 2000) {
      errors.push("Outdoor PM2.5 must be a number from 0 through 2000 micrograms per cubic meter.");
    }
    if (!ENVELOPE_PRESETS[n.envelope] && n.envelope !== "custom") {
      errors.push("Envelope must be tight, average, leaky, or custom.");
    }
    if (n.envelope === "custom" && (!finiteNumber(n.customAch) || n.customAch <= 0 || n.customAch > 5)) {
      errors.push("Custom infiltration must be above 0 and at most 5 air changes per hour.");
    }
    if (!finiteNumber(n.penetrationFactor) || n.penetrationFactor < 0.7 || n.penetrationFactor > 0.9) {
      errors.push("Envelope penetration factor must be from 0.70 through 0.90.");
    }
    if (!finiteNumber(n.depositionRatePerHour) || n.depositionRatePerHour < 0 || n.depositionRatePerHour > 2) {
      errors.push("Deposition rate must be from 0 through 2 per hour.");
    }
    if (n.initialIndoorPm25 !== null && (!finiteNumber(n.initialIndoorPm25) || n.initialIndoorPm25 < 0 || n.initialIndoorPm25 > 2000)) {
      errors.push("Initial indoor PM2.5 must be blank or a number from 0 through 2000.");
    }
    if (!finiteNumber(n.durationMinutes) || n.durationMinutes < 30 || n.durationMinutes > 360) {
      errors.push("Simulation duration must be from 30 through 360 minutes.");
    }
    if (!finiteNumber(n.hoursPerDay) || n.hoursPerDay <= 0 || n.hoursPerDay > 24) {
      errors.push("Purifier runtime must be above 0 and at most 24 hours per day.");
    }
    if (!finiteNumber(n.electricityRatePerKwh) || n.electricityRatePerKwh < 0 || n.electricityRatePerKwh > 2) {
      errors.push("Electricity rate must be a nonnegative number at most 2 dollars per kWh.");
    }
    try {
      for (const cleaner of n.cleaners) {
        normalizeCleaner(cleaner);
      }
    } catch (error) {
      errors.push(error.message);
    }
    const s = n.indoorSource;
    if (!SOURCE_PRESETS[s.type]) {
      errors.push("Indoor source type is unknown.");
    }
    if (!finiteNumber(s.rateUgPerHour) || s.rateUgPerHour < 0 || s.rateUgPerHour > 1000000) {
      errors.push("Indoor source rate must be from 0 through 1000000 micrograms per hour.");
    }
    if (s.type === "custom" && s.rateUgPerHour <= 0) {
      errors.push("A custom indoor source needs a positive emission rate.");
    }
    if (!s.continuous) {
      if (!finiteNumber(s.startMinute) || s.startMinute < 0 || s.startMinute > n.durationMinutes) {
        errors.push("Indoor source start minute must be within the simulation window.");
      }
      if (!finiteNumber(s.durationMinutes) || s.durationMinutes < 0 || s.durationMinutes > 360) {
        errors.push("Indoor source duration must be from 0 through 360 minutes.");
      }
    }
    return errors;
  }

  function roomVolumes(n) {
    let volumeFt3;
    let volumeM3;
    if (n.units === "metric") {
      volumeM3 = n.room.length * n.room.width * n.room.height;
      volumeFt3 = volumeM3 * FT3_PER_M3;
    } else {
      volumeFt3 = n.room.length * n.room.width * n.room.height;
      volumeM3 = volumeFt3 * M3_PER_FT3;
    }
    return {
      volumeFt3,
      volumeM3,
      floorAreaFt2: n.units === "metric" ? (n.room.length * n.room.width) * 10.763910416709722 : n.room.length * n.room.width,
      floorAreaM2: n.units === "metric" ? n.room.length * n.room.width : (n.room.length * n.room.width) * 0.09290304
    };
  }

  function infiltrationAch(n) {
    if (n.envelope === "custom") {
      return n.customAch;
    }
    const preset = ENVELOPE_PRESETS[n.envelope] || ENVELOPE_PRESETS.average;
    return preset.ach;
  }

  function fleetSummary(cleaners, volumeFt3) {
    const items = cleaners.map((item) => normalizeCleaner(item));
    const totalCadrCfm = items.reduce((sum, item) => sum + (item.cfm * item.count), 0);
    const totalWatts = items.reduce((sum, item) => sum + (item.watts * item.count), 0);
    const totalUpfrontCost = items.reduce((sum, item) => sum + (item.upfrontCost * item.count), 0);
    const each = (totalCadrCfm * 60) / volumeFt3;
    return {
      items,
      totalCadrCfm,
      totalCadrM3h: cfmToM3h(totalCadrCfm),
      totalWatts,
      totalUpfrontCost,
      equivalentAirChangesPerHour: each,
      meetsCleanRoomTarget: each >= CLEAN_ROOM_TARGET_EACH,
      cleanRoomTargetEach: CLEAN_ROOM_TARGET_EACH
    };
  }

  function sourceWindow(source, durationMinutes) {
    if (!source || !finiteNumber(source.rateUgPerHour) || source.rateUgPerHour <= 0) {
      return null;
    }
    if (source.continuous) {
      return { start: 0, end: durationMinutes, rate: source.rateUgPerHour, continuous: true };
    }
    if (!finiteNumber(source.durationMinutes) || source.durationMinutes <= 0) {
      return null;
    }
    const start = clamp(source.startMinute, 0, durationMinutes);
    const end = clamp(source.startMinute + source.durationMinutes, 0, durationMinutes);
    if (end <= start) {
      return null;
    }
    return { start, end, rate: source.rateUgPerHour, continuous: false };
  }

  function makeSegments(source, durationMinutes) {
    const win = sourceWindow(source, durationMinutes);
    const points = [0, durationMinutes];
    if (win && !win.continuous) {
      points.push(win.start, win.end);
    }
    const unique = Array.from(new Set(points.map((p) => roundTo(p, 10)))).sort((a, b) => a - b);
    const segments = [];
    for (let i = 0; i < unique.length - 1; i += 1) {
      const start = unique[i];
      const end = unique[i + 1];
      if (end <= start) {
        continue;
      }
      const mid = (start + end) / 2;
      const active = win ? (win.continuous || (mid >= win.start && mid < win.end)) : false;
      segments.push({ start, end, rate: active ? win.rate : 0, sourceActive: active });
    }
    if (segments.length === 0) {
      segments.push({ start: 0, end: durationMinutes, rate: 0, sourceActive: false });
    }
    return segments;
  }

  function makeSolver(n, totalCadrCfm) {
    const volumes = roomVolumes(n);
    const ach = infiltrationAch(n);
    const each = (totalCadrCfm * 60) / volumes.volumeFt3;
    const lossRate = ach + n.depositionRatePerHour + each;
    const outdoor = n.outdoorPm25Resolved;
    const segments = makeSegments(n.indoorSource, n.durationMinutes);
    const initial = n.initialIndoorPm25 === null ? outdoor * n.penetrationFactor : n.initialIndoorPm25;
    function steadyStateForRate(rateUgPerHour) {
      return ((ach * n.penetrationFactor * outdoor) + (rateUgPerHour / volumes.volumeM3)) / lossRate;
    }
    function stepConcentration(c0, rate, minutes) {
      if (minutes <= 0) {
        return c0;
      }
      const ss = steadyStateForRate(rate);
      const hours = minutes / 60;
      return ss + ((c0 - ss) * Math.exp(-lossRate * hours));
    }
    function concentrationAt(minute) {
      const target = clamp(minute, 0, n.durationMinutes);
      if (target <= 0) {
        return initial;
      }
      let c = initial;
      let elapsed = 0;
      for (const segment of segments) {
        if (segment.end <= elapsed) {
          continue;
        }
        if (segment.start >= target) {
          break;
        }
        const end = Math.min(segment.end, target);
        const dt = end - elapsed;
        c = stepConcentration(c, segment.rate, dt);
        elapsed = end;
        if (elapsed >= target) {
          break;
        }
      }
      return c;
    }
    function sourceActiveAt(minute) {
      const win = sourceWindow(n.indoorSource, n.durationMinutes);
      if (!win) {
        return false;
      }
      return win.continuous ? minute >= 0 && minute <= n.durationMinutes : minute >= win.start && minute < win.end;
    }
    return {
      infiltrationAch: ach,
      equivalentAirChangesPerHour: each,
      lossRatePerHour: lossRate,
      volumeFt3: volumes.volumeFt3,
      volumeM3: volumes.volumeM3,
      initialConcentration: initial,
      outdoorConcentration: outdoor,
      segments,
      steadyStateForRate,
      concentrationAt,
      sourceActiveAt,
      longTermSourceRate: n.indoorSource.continuous ? n.indoorSource.rateUgPerHour : 0
    };
  }

  function crossingTimeMinutes(solver, target) {
    if (solver.initialConcentration <= target) {
      return 0;
    }
    let c = solver.initialConcentration;
    for (const segment of solver.segments) {
      if (c <= target) {
        return segment.start;
      }
      const ss = solver.steadyStateForRate(segment.rate);
      if (ss < target) {
        const ratio = (target - ss) / (c - ss);
        if (ratio > 0 && ratio < 1) {
          const hours = Math.log(1 / ratio) / solver.lossRatePerHour;
          const minute = segment.start + (hours * 60);
          if (minute <= segment.end + 1e-9) {
            return roundTo(minute, 6);
          }
        }
      }
      const dt = segment.end - segment.start;
      c = ss + ((c - ss) * Math.exp(-solver.lossRatePerHour * (dt / 60)));
    }
    if (c <= target) {
      return solver.segments[solver.segments.length - 1].end;
    }
    return null;
  }

  // Start of the final stretch at or below target that lasts to the end of the window,
  // or null if the window ends above it. Each segment is monotonic, so checking the
  // segment ends is exact.
  function sustainedTimeMinutes(solver, target) {
    let c = solver.initialConcentration;
    let since = c <= target ? 0 : null;
    for (const segment of solver.segments) {
      const ss = solver.steadyStateForRate(segment.rate);
      const hours = (segment.end - segment.start) / 60;
      const next = ss + ((c - ss) * Math.exp(-solver.lossRatePerHour * hours));
      if (next > target) {
        since = null;
      } else if (c > target) {
        const crossing = segment.start + ((Math.log((c - ss) / (target - ss)) / solver.lossRatePerHour) * 60);
        since = roundTo(Math.min(crossing, segment.end), 6);
      } else if (since === null) {
        since = segment.start;
      }
      c = next;
    }
    return since;
  }

  function peakConcentration(solver, fromMinute) {
    const start = fromMinute || 0;
    let peak = { minute: start, pm25: solver.concentrationAt(start) };
    for (const segment of solver.segments) {
      if (segment.end <= start) {
        continue;
      }
      const pm25 = solver.concentrationAt(segment.end);
      if (pm25 > peak.pm25) {
        peak = { minute: segment.end, pm25 };
      }
    }
    return peak;
  }

  // Fewest boxes that, with any other planned purifiers, reach the clean-air target and
  // keep the settled room at or below the Good threshold.
  function corsiRosenthalPlan(n, volumeFt3) {
    const plannedBoxes = n.cleaners
      .filter((item) => item.type === "corsi_rosenthal")
      .reduce((sum, item) => sum + item.count, 0);
    const otherCfm = n.cleaners
      .filter((item) => item.type !== "corsi_rosenthal")
      .reduce((sum, item) => sum + (item.cfm * item.count), 0);
    let boxesNeeded = null;
    for (let count = 0; count <= MAX_RECOMMENDED_BOXES; count += 1) {
      const cfm = otherCfm + (count * CR_BOX_MEASURED_SMOKE_CFM);
      const solver = makeSolver(n, cfm);
      const meetsTarget = (cfm * 60) / volumeFt3 >= CLEAN_ROOM_TARGET_EACH;
      if (meetsTarget && solver.steadyStateForRate(solver.longTermSourceRate) <= GOOD_THRESHOLD_PM25) {
        boxesNeeded = count;
        break;
      }
    }
    return {
      boxesNeeded,
      plannedBoxes,
      otherCfm,
      maxBoxes: MAX_RECOMMENDED_BOXES,
      cfmPerBox: CR_BOX_MEASURED_SMOKE_CFM,
      partsCost: boxesNeeded === null ? null : boxesNeeded * CLEANER_PRESETS.corsi_rosenthal.upfrontCost
    };
  }

  // Sensitivity of the room result to the per-box airflow assumption. The active
  // row reads the result directly (mixed fan speeds included); the 401 and 165
  // rows re-solve with the same planned box count at the alternative rate while
  // every other purifier keeps its own CFM. Returns null when no CR boxes are
  // planned. The 165 CFM row is the UC Davis case-study build, a different
  // build from the EPA-measured 401 CFM case, never a confidence bound.
  const BOX_SENSITIVITY_RATES = deepFreeze([
    { id: "active", label: "Active plan", cfmPerBox: null },
    { id: "epa-measured", label: "EPA-measured 401 CFM", cfmPerBox: CR_BOX_MEASURED_SMOKE_CFM },
    { id: "uc-davis-low", label: "UC Davis case study 165 CFM", cfmPerBox: 165 }
  ]);

  function boxSensitivity(result) {
    if (!result || !result.input || !result.boxPlan || !result.fleet || !result.room) {
      throw new Error("A simulation result is required for box sensitivity.");
    }
    const n = result.input;
    const plannedBoxes = n.cleaners
      .filter((item) => item.type === "corsi_rosenthal")
      .reduce((sum, item) => sum + item.count, 0);
    if (plannedBoxes === 0) {
      return null;
    }
    const otherCfm = n.cleaners
      .filter((item) => item.type !== "corsi_rosenthal")
      .reduce((sum, item) => sum + (item.cfm * item.count), 0);
    const volumeFt3 = result.room.volumeFt3;
    const windowMinutes = result.end.minute;
    const rows = BOX_SENSITIVITY_RATES.map((rate) => {
      let totalCfm;
      let each;
      let steadyPm25;
      let sustainedMinutes;
      if (rate.cfmPerBox === null) {
        // Active row: read the result directly so mixed fan speeds are exact.
        totalCfm = result.fleet.totalCadrCfm;
        each = result.fleet.equivalentAirChangesPerHour;
        steadyPm25 = result.steadyState.pm25;
        sustainedMinutes = result.times.sustainedGoodMinutes;
      } else {
        totalCfm = otherCfm + (plannedBoxes * rate.cfmPerBox);
        const solver = makeSolver(n, totalCfm);
        each = (totalCfm * 60) / volumeFt3;
        steadyPm25 = solver.steadyStateForRate(solver.longTermSourceRate);
        sustainedMinutes = sustainedTimeMinutes(solver, GOOD_THRESHOLD_PM25);
      }
      const meetsFlowTarget = each >= CLEAN_ROOM_TARGET_EACH;
      const meetsGoodTarget = steadyPm25 <= GOOD_THRESHOLD_PM25;
      return {
        id: rate.id,
        label: rate.label,
        cfmPerBox: rate.cfmPerBox === null ? null : rate.cfmPerBox,
        plannedBoxes,
        totalCadrCfm: totalCfm,
        equivalentAirChangesPerHour: each,
        steadyStatePm25: steadyPm25,
        sustainedGoodMinutes: sustainedMinutes,
        sustainedGoodText: sustainedMinutes === null
          ? `Not within ${durationText(windowMinutes)}`
          : (sustainedMinutes === 0 ? "From the start" : `${Math.ceil(sustainedMinutes)} minutes`),
        meetsFlowTarget,
        meetsGoodTarget,
        meetsBothTargets: meetsFlowTarget && meetsGoodTarget
      };
    });
    return {
      plannedBoxes,
      otherCfm,
      windowMinutes,
      rows
    };
  }

  function seriesPoint(solverFiltered, solverUnfiltered, minute) {
    const filteredPm25 = solverFiltered.concentrationAt(minute);
    const unfilteredPm25 = solverUnfiltered.concentrationAt(minute);
    return {
      minute,
      filteredPm25,
      filteredAqi: pm25ToAqi(filteredPm25).aqi,
      filteredCategory: pm25ToAqi(filteredPm25).category,
      unfilteredPm25,
      unfilteredAqi: pm25ToAqi(unfilteredPm25).aqi,
      unfilteredCategory: pm25ToAqi(unfilteredPm25).category,
      sourceActive: solverFiltered.sourceActiveAt(minute)
    };
  }

  function simulateRoom(input) {
    const errors = validateInput(input);
    if (errors.length > 0) {
      throw new Error(`Invalid AirSafe input: ${errors.join(" ")}`);
    }
    const n = normalizeInput(input);
    const volumes = roomVolumes(n);
    const fleet = fleetSummary(n.cleaners, volumes.volumeFt3);
    const filtered = makeSolver(n, fleet.totalCadrCfm);
    const unfiltered = makeSolver(n, 0);
    const duration = Math.round(n.durationMinutes);
    const series = [];
    for (let minute = 0; minute <= duration; minute += 1) {
      series.push(seriesPoint(filtered, unfiltered, minute));
    }
    const end = series[series.length - 1];
    const longTermRate = filtered.longTermSourceRate;
    const steady = filtered.steadyStateForRate(longTermRate);
    const steadyDuringSource = filtered.steadyStateForRate(n.indoorSource.rateUgPerHour > 0 ? n.indoorSource.rateUgPerHour : 0);
    const unfilteredSteady = unfiltered.steadyStateForRate(longTermRate);
    const unfilteredSteadyDuringSource = unfiltered.steadyStateForRate(n.indoorSource.rateUgPerHour > 0 ? n.indoorSource.rateUgPerHour : 0);
    const outdoorInfo = pm25ToAqi(n.outdoorPm25Resolved);
    const steadyInfo = pm25ToAqi(steady);
    const endInfo = pm25ToAqi(end.filteredPm25);
    const unfilteredEndInfo = pm25ToAqi(end.unfilteredPm25);
    const peak = peakConcentration(filtered);
    const peakInfo = pm25ToAqi(peak.pm25);
    const goodMinutes = crossingTimeMinutes(filtered, GOOD_THRESHOLD_PM25);
    const sustainedGoodMinutes = sustainedTimeMinutes(filtered, GOOD_THRESHOLD_PM25);
    const reboundsAboveGood = goodMinutes !== null
      && (sustainedGoodMinutes === null || sustainedGoodMinutes - goodMinutes > 0.001);
    return {
      input: n,
      outdoor: {
        pm25: n.outdoorPm25Resolved,
        aqi: outdoorInfo.aqi,
        aqiExact: outdoorInfo.aqiExact,
        category: outdoorInfo.category,
        colorToken: outdoorInfo.colorToken,
        healthGuidance: outdoorInfo.healthGuidance,
        sensitiveGuidance: outdoorInfo.sensitiveGuidance
      },
      room: {
        units: n.units,
        length: n.room.length,
        width: n.room.width,
        height: n.room.height,
        volumeFt3: volumes.volumeFt3,
        volumeM3: volumes.volumeM3,
        floorAreaFt2: volumes.floorAreaFt2,
        floorAreaM2: volumes.floorAreaM2
      },
      infiltration: {
        envelope: n.envelope,
        ach: filtered.infiltrationAch,
        penetrationFactor: n.penetrationFactor,
        depositionRatePerHour: n.depositionRatePerHour
      },
      fleet,
      lossRatePerHour: filtered.lossRatePerHour,
      unfilteredLossRatePerHour: unfiltered.lossRatePerHour,
      initialIndoorPm25: filtered.initialConcentration,
      steadyState: {
        pm25: steady,
        aqi: steadyInfo.aqi,
        category: steadyInfo.category,
        sourceRateUgPerHour: longTermRate
      },
      steadyStateDuringSource: {
        pm25: steadyDuringSource,
        aqi: pm25ToAqi(steadyDuringSource).aqi,
        category: pm25ToAqi(steadyDuringSource).category,
        sourceRateUgPerHour: n.indoorSource.rateUgPerHour > 0 ? n.indoorSource.rateUgPerHour : 0
      },
      unfilteredSteadyState: {
        pm25: unfilteredSteady,
        aqi: pm25ToAqi(unfilteredSteady).aqi,
        category: pm25ToAqi(unfilteredSteady).category
      },
      unfilteredSteadyStateDuringSource: {
        pm25: unfilteredSteadyDuringSource,
        aqi: pm25ToAqi(unfilteredSteadyDuringSource).aqi,
        category: pm25ToAqi(unfilteredSteadyDuringSource).category
      },
      end: {
        minute: duration,
        filteredPm25: end.filteredPm25,
        filteredAqi: endInfo.aqi,
        filteredCategory: endInfo.category,
        unfilteredPm25: end.unfilteredPm25,
        unfilteredAqi: unfilteredEndInfo.aqi,
        unfilteredCategory: unfilteredEndInfo.category
      },
      peak: {
        minute: peak.minute,
        pm25: peak.pm25,
        aqi: peakInfo.aqi,
        category: peakInfo.category
      },
      reboundPeak: reboundsAboveGood ? peakConcentration(filtered, goodMinutes) : null,
      boxPlan: corsiRosenthalPlan(n, volumes.volumeFt3),
      times: {
        goodMinutes,
        sustainedGoodMinutes,
        reboundsAboveGood,
        moderateMinutes: crossingTimeMinutes(filtered, MODERATE_THRESHOLD_PM25),
        unfilteredGoodMinutes: crossingTimeMinutes(unfiltered, GOOD_THRESHOLD_PM25),
        unfilteredModerateMinutes: crossingTimeMinutes(unfiltered, MODERATE_THRESHOLD_PM25)
      },
      percentReductionAtEnd: end.unfilteredPm25 > 0 ? ((end.unfilteredPm25 - end.filteredPm25) / end.unfilteredPm25) * 100 : 0,
      percentReductionSteadyState: unfilteredSteady > 0 ? ((unfilteredSteady - steady) / unfilteredSteady) * 100 : 0,
      series,
      assumptions: {
        massBalance: "Well-mixed single indoor volume with constant infiltration, deposition, filtration, and piecewise-constant indoor emission.",
        cleanRoomTarget: "CDC and NIOSH suggest aiming for 5 or more air changes per hour of clean air. Using it for smoke is an AirSafe planning choice, not a safety guarantee.",
        penetrationFactor: n.penetrationFactor,
        depositionRatePerHour: n.depositionRatePerHour
      }
    };
  }

  function durationText(minutes) {
    if (minutes % 60 === 0) {
      return minutes === 60 ? "1 hour" : `${minutes / 60} hours`;
    }
    return `${roundTo(minutes, 1)} minutes`;
  }

  function pmText(value) {
    return `${roundTo(value, 1)} µg/m³`;
  }

  function roomAnswer(result, place) {
    const steady = result.steadyState;
    const settledBy = result.times.sustainedGoodMinutes;
    const windowText = durationText(result.end.minute);
    const worst = Math.max(result.end.filteredPm25, steady.pm25);
    const level = worst > MODERATE_THRESHOLD_PM25 ? "bad" : "caution";
    // A Yes answer can still fall short of the clean-room target, so the detail says so.
    const shortfall = result.fleet.meetsCleanRoomTarget
      ? ""
      : ` This plan cleans this ${place}'s air ${roundTo(result.fleet.equivalentAirChangesPerHour, 2)} times per hour, below the clean-room target of ${CLEAN_ROOM_TARGET_EACH} or more.`;
    const rebound = result.times.reboundsAboveGood
      ? `Fine smoke particles (PM2.5) ${result.times.goodMinutes === 0 ? "start in the Good range" : `reach the Good range at about minute ${Math.ceil(result.times.goodMinutes)}`}, then climb back to ${pmText(result.reboundPeak.pm25)} at minute ${roundTo(result.reboundPeak.minute, 0)}.`
      : "";
    if (settledBy !== null && steady.pm25 <= GOOD_THRESHOLD_PM25) {
      if (settledBy === 0) {
        return {
          level: "good",
          answer: "Yes.",
          detail: `The model keeps fine smoke particles (PM2.5) in the EPA Good range, ${pmText(GOOD_THRESHOLD_PM25)} or less, for the full ${windowText}.${shortfall}`
        };
      }
      const minutes = Math.ceil(settledBy);
      if (rebound) {
        return {
          level: "caution",
          answer: `Yes, after about ${minutes} minutes.`,
          detail: `${rebound} They stay Good, ${pmText(GOOD_THRESHOLD_PM25)} or less, after about minute ${minutes}.${shortfall}`
        };
      }
      const lead = result.fleet.totalCadrCfm > 0 ? ` Start the purifiers at least ${minutes} minutes before people use the ${place}.` : "";
      return {
        level: "good",
        answer: `Yes, after about ${minutes} minutes.`,
        detail: `Fine smoke particles (PM2.5) drop from ${pmText(result.initialIndoorPm25)} to the EPA Good range, ${pmText(GOOD_THRESHOLD_PM25)} or less, and stay there.${shortfall}${lead}`
      };
    }
    if (settledBy !== null) {
      return {
        level,
        answer: "Only for now.",
        detail: `PM2.5 is in the Good range at ${windowText}, but it is climbing toward ${pmText(steady.pm25)} (${steady.category}). Add clean air before it gets there.`
      };
    }
    if (steady.pm25 <= GOOD_THRESHOLD_PM25) {
      return {
        level,
        answer: `Not within ${windowText}.`,
        detail: `${rebound ? `${rebound} ` : ""}PM2.5 is still ${pmText(result.end.filteredPm25)} (${result.end.filteredCategory}) at the end of the run. Add clean air or stop the indoor source.`
      };
    }
    return {
      level,
      answer: level === "bad" ? "No." : "Not fully.",
      detail: `PM2.5 settles near ${pmText(steady.pm25)} (${steady.category}), above the EPA Good range of ${pmText(GOOD_THRESHOLD_PM25)} or less. Add clean air or use a smaller room.`
    };
  }

  function boxAnswer(result, place) {
    const plan = result.boxPlan;
    if (plan.boxesNeeded === null) {
      return {
        count: null,
        answer: `More than ${plan.maxBoxes}.`,
        detail: "Boxes alone are not a practical fix here. Use a smaller room, seal gaps, or stop the indoor source."
      };
    }
    if (plan.boxesNeeded === 0) {
      return { count: 0, answer: "None.", detail: "The other purifiers in your plan already move enough clean air." };
    }
    const count = plan.boxesNeeded;
    const additional = count - plan.plannedBoxes;
    let status;
    if (additional <= 0) {
      status = `${plan.plannedBoxes} planned, 0 more needed.`;
    } else {
      status = `${plan.plannedBoxes} planned, ${additional} more needed.`;
    }
    return {
      count,
      answer: `Build ${count}.`,
      detail: `${status} ${count === 1 ? "One box" : `${count} boxes`}${plan.otherCfm > 0 ? " with your other purifiers" : ""} can clean this ${place}'s air at least ${CLEAN_ROOM_TARGET_EACH} times an hour, at about $${plan.partsCost} in parts total.`
    };
  }

  // Bands follow the 15 minute to 1 hour row of Washington State DOH guide 334-332.
  function recessAnswer(result, place) {
    const aqi = result.outdoor.aqi;
    const scaleWarning = aqi > EPA_AQI_SCALE_MAX ? " That value is beyond the EPA 0-500 scale." : "";
    const lead = `Outdoor AQI is ${aqi} (${result.outdoor.category}).${scaleWarning}`;
    if (aqi <= 50) {
      return { level: "good", answer: "Yes.", detail: `${lead} No limits needed.` };
    }
    if (aqi <= 100) {
      return { level: "good", answer: "Yes, with care.", detail: `${lead} Let children with asthma or other health conditions take it easier or stay inside.` };
    }
    if (aqi <= 150) {
      return { level: "caution", answer: "Only gentle play.", detail: `${lead} Keep it to moderate activity, and move children with asthma or other health conditions inside if needed.` };
    }
    return { level: "bad", answer: "No, move it indoors.", detail: `${lead} Use a room with filtered air.${place === "classroom" ? " Your district's rules come first." : ""}` };
  }

  function plainAnswers(result, place) {
    if (!result || !result.steadyState || !result.boxPlan) {
      throw new Error("A simulation result is required for plain answers.");
    }
    const name = place === "classroom" ? "classroom" : "room";
    return {
      place: name,
      room: roomAnswer(result, name),
      boxes: boxAnswer(result, name),
      recess: recessAnswer(result, name)
    };
  }

  function replacementCount(months, intervalMonths) {
    if (!finiteNumber(months) || !finiteNumber(intervalMonths) || months < 0 || intervalMonths <= 0) {
      return 0;
    }
    if (months <= 0) {
      return 0;
    }
    return Math.floor((months - 1e-9) / intervalMonths);
  }

  function analyzeEconomics(options) {
    const source = options && typeof options === "object" ? options : {};
    const years = finiteNumber(asNumber(source.years)) ? asNumber(source.years) : 5;
    const hoursPerDay = finiteNumber(asNumber(source.hoursPerDay)) ? asNumber(source.hoursPerDay) : 12;
    const electricityRatePerKwh = finiteNumber(asNumber(source.electricityRatePerKwh)) ? asNumber(source.electricityRatePerKwh) : 0.16;
    if (years <= 0 || years > 20) {
      throw new Error("Economics years must be above 0 and at most 20.");
    }
    if (hoursPerDay <= 0 || hoursPerDay > 24) {
      throw new Error("Economics runtime must be above 0 and at most 24 hours per day.");
    }
    if (electricityRatePerKwh < 0 || electricityRatePerKwh > 2) {
      throw new Error("Electricity rate must be nonnegative and at most 2 dollars per kWh.");
    }
    const fleet = normalizeCleanerFleet(Array.isArray(source.cleaners) ? source.cleaners : [
      { type: "commercial_medium", count: 1 },
      { type: "corsi_rosenthal", count: 1, speed: "medium" }
    ]);
    const months = years * 12;
    const entries = fleet.map((item) => {
      const totalCfm = item.cfm * item.count;
      const upfront = item.upfrontCost * item.count;
      const replacementsPerUnit = replacementCount(months, item.filterIntervalMonths);
      const filterCost = replacementsPerUnit * item.replacementFilterCost * item.count;
      const kwh = (item.watts * item.count * hoursPerDay * 365 * years) / 1000;
      const electricity = kwh * electricityRatePerKwh;
      const total = upfront + filterCost + electricity;
      return {
        type: item.type,
        label: item.label,
        kind: item.kind,
        count: item.count,
        speed: item.speed,
        cfmPerUnit: item.cfm,
        totalCadrCfm: totalCfm,
        wattsPerUnit: item.watts,
        totalWatts: item.watts * item.count,
        upfrontCost: upfront,
        replacementFilterCount: replacementsPerUnit * item.count,
        replacementFilterCost: filterCost,
        electricityKwh: kwh,
        electricityCost: electricity,
        totalCost: total,
        costPer100Cfm: totalCfm > 0 ? (total * 100) / totalCfm : Infinity,
        annualizedCost: total / years,
        filterIntervalMonths: item.filterIntervalMonths
      };
    });
    return {
      years,
      months,
      hoursPerDay,
      electricityRatePerKwh,
      entries,
      totalCost: entries.reduce((sum, entry) => sum + entry.totalCost, 0),
      totalCadrCfm: entries.reduce((sum, entry) => sum + entry.totalCadrCfm, 0),
      totalWatts: entries.reduce((sum, entry) => sum + entry.totalWatts, 0)
    };
  }

  function economicsPair(commercialType, hoursPerDay, electricityRatePerKwh) {
    const analysis = analyzeEconomics({
      years: 5,
      hoursPerDay,
      electricityRatePerKwh,
      cleaners: [
        { type: commercialType, count: 1 },
        { type: "corsi_rosenthal", count: 1, speed: "medium" }
      ]
    });
    const commercial = analysis.entries.find((entry) => entry.type === commercialType);
    const diy = analysis.entries.find((entry) => entry.type === "corsi_rosenthal");
    const matchedCommercialCount = Math.max(1, Math.ceil(diy.totalCadrCfm / commercial.cfmPerUnit));
    const matchedAnalysis = analyzeEconomics({
      years: 5,
      hoursPerDay,
      electricityRatePerKwh,
      cleaners: [{ type: commercialType, count: matchedCommercialCount }]
    });
    const matchedCommercial = matchedAnalysis.entries[0];
    return {
      commercial,
      diy,
      matchedCommercialCount,
      matchedCommercial,
      matchedCommercialCfm: matchedCommercial.totalCadrCfm,
      totalCostSavings: matchedCommercial.totalCost - diy.totalCost,
      costPer100CfmSavings: commercial.costPer100Cfm - diy.costPer100Cfm,
      percentSavingsPer100Cfm: commercial.costPer100Cfm > 0 ? ((commercial.costPer100Cfm - diy.costPer100Cfm) / commercial.costPer100Cfm) * 100 : 0
    };
  }

  function compareCorsiRosenthalVsCommercial(options) {
    const source = options && typeof options === "object" ? options : {};
    const hoursPerDay = finiteNumber(asNumber(source.hoursPerDay)) ? asNumber(source.hoursPerDay) : 12;
    const electricityRatePerKwh = finiteNumber(asNumber(source.electricityRatePerKwh)) ? asNumber(source.electricityRatePerKwh) : 0.16;
    return {
      years: 5,
      hoursPerDay,
      electricityRatePerKwh,
      family: economicsPair("commercial_medium", hoursPerDay, electricityRatePerKwh),
      school: economicsPair("commercial_classroom", hoursPerDay, electricityRatePerKwh)
    };
  }

  function corsiRosenthalChecklist() {
    return [
      {
        step: 1,
        title: "Buy the core parts",
        detail: "Choose four 20 by 20 inch MERV-13 filters, one modern 20 inch box fan, wide duct tape, and cardboard for a fan shroud. A common parts cost is about $65."
      },
      {
        step: 2,
        title: "Check the fan safety listing",
        detail: "Use a modern UL-listed box fan with a fused plug or fused motor protection. Do not use an old fan with a damaged cord, loose grille, or no safety listing."
      },
      {
        step: 3,
        title: "Orient every filter arrow inward",
        detail: "The airflow arrows on all four filters point into the box so dusty air passes through the filter media before reaching the fan."
      },
      {
        step: 4,
        title: "Tape the filter cube seams",
        detail: "Stand the four filters as a square tube, tape every vertical seam, and close gaps so air cannot bypass the filters."
      },
      {
        step: 5,
        title: "Mount the fan on top",
        detail: "Tape the fan to the open top with the fan blowing upward and out of the box. Seal the fan edges without blocking the grille."
      },
      {
        step: 6,
        title: "Add the cardboard shroud",
        detail: "Cut a round opening in cardboard and tape it over the fan face. The shroud reduces corner backflow and gives the box a useful airflow boost."
      },
      {
        step: 7,
        title: "Run it safely",
        detail: "Place the box on a dry stable surface, keep curtains and papers away, do not cover the fan, and turn it off when leaving the room or sleeping if the fan maker says not to run it unattended."
      },
      {
        step: 8,
        title: "Replace loaded filters",
        detail: "Check filters after heavy smoke events and replace them when visibly loaded or after the planned interval. Wash hands after handling smoky filters."
      }
    ];
  }

  function maskById(maskType) {
    return MASK_TYPES.find((mask) => mask.id === maskType) || MASK_TYPES[0];
  }

  function estimateMaskProtection(pm25, maskType) {
    if (!finiteNumber(pm25) || pm25 < 0) {
      throw new Error("PM2.5 for mask estimation must be a finite nonnegative number.");
    }
    const mask = maskById(maskType);
    const effectivePm25 = pm25 * (1 - mask.reduction);
    const info = pm25ToAqi(effectivePm25);
    return {
      mask: mask.id,
      label: mask.label,
      reduction: mask.reduction,
      reductionPercent: mask.reduction * 100,
      ambientPm25: pm25,
      effectivePm25,
      effectiveAqi: info.aqi,
      category: info.category,
      colorToken: info.colorToken,
      note: mask.note,
      healthGuidance: info.healthGuidance,
      sensitiveGuidance: info.sensitiveGuidance
    };
  }

  function estimateMaskSet(outdoorPm25, indoorPm25) {
    return MASK_TYPES.map((mask) => {
      const outdoor = estimateMaskProtection(outdoorPm25, mask.id);
      const indoor = estimateMaskProtection(indoorPm25, mask.id);
      return {
        mask: mask.id,
        label: mask.label,
        reduction: mask.reduction,
        reductionPercent: mask.reduction * 100,
        note: mask.note,
        outdoor,
        indoor
      };
    });
  }

  function getStarterScenarios() {
    return clone(STARTER_SCENARIOS);
  }

  function getScenario(id) {
    const scenario = STARTER_SCENARIOS.find((item) => item.id === id);
    return scenario ? clone(scenario) : null;
  }

  function runScenario(id) {
    const scenario = STARTER_SCENARIOS.find((item) => item.id === id);
    if (!scenario) {
      throw new Error(`Unknown AirSafe scenario: ${id}`);
    }
    return {
      scenario: clone(scenario),
      result: simulateRoom(scenario.input)
    };
  }

  function csvEscape(value) {
    if (value === null || value === undefined) {
      return "";
    }
    let text = String(value);
    // Strict finite numbers stay numbers, including negatives like -42, so
    // spreadsheets keep them numeric instead of text.
    if (/^-?\d+(\.\d+)?$/.test(text) && Number.isFinite(Number(text))) {
      return text;
    }
    // Neutralize every spreadsheet formula prefix, including ones hidden behind
    // leading whitespace such as " =cmd" or a leading tab, and full-width
    // Unicode equivalents (U+FF1D, U+FF0B, U+FF0D, U+FF20).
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

  function exportTimeSeriesCsv(result) {
    if (!result || !Array.isArray(result.series)) {
      throw new Error("A simulation result with a time series is required for CSV export.");
    }
    const rows = [[
      "minute",
      "filtered_pm25_ug_m3",
      "filtered_aqi",
      "filtered_category",
      "unfiltered_pm25_ug_m3",
      "unfiltered_aqi",
      "unfiltered_category",
      "indoor_source_active"
    ]];
    for (const point of result.series) {
      rows.push([
        point.minute,
        roundTo(point.filteredPm25, 4),
        point.filteredAqi,
        point.filteredCategory,
        roundTo(point.unfilteredPm25, 4),
        point.unfilteredAqi,
        point.unfilteredCategory,
        point.sourceActive ? "yes" : "no"
      ]);
    }
    return csvRows(rows);
  }

  function exportEconomicsCsv(analysis) {
    if (!analysis || !Array.isArray(analysis.entries)) {
      throw new Error("An economics analysis is required for CSV export.");
    }
    const rows = [[
      "purifier",
      "count",
      "speed",
      "total_cadr_cfm",
      "upfront_cost_usd",
      "replacement_filter_count_5y",
      "replacement_filter_cost_usd",
      "electricity_kwh",
      "electricity_cost_usd",
      "total_cost_usd",
      "cost_per_100_cfm_usd"
    ]];
    for (const entry of analysis.entries) {
      rows.push([
        entry.label,
        entry.count,
        entry.speed,
        roundTo(entry.totalCadrCfm, 3),
        roundTo(entry.upfrontCost, 2),
        entry.replacementFilterCount,
        roundTo(entry.replacementFilterCost, 2),
        roundTo(entry.electricityKwh, 2),
        roundTo(entry.electricityCost, 2),
        roundTo(entry.totalCost, 2),
        roundTo(entry.costPer100Cfm, 2)
      ]);
    }
    return csvRows(rows);
  }

  function exportCostComparisonCsv(comparison) {
    if (!comparison || !comparison.family || !comparison.school) {
      throw new Error("A commercial and DIY cost comparison is required for CSV export.");
    }
    const rows = [[
      "purifier",
      "comparison_role",
      "count",
      "speed",
      "unit_cadr_cfm",
      "total_cadr_cfm",
      "upfront_cost_usd",
      "replacement_filter_count_5y",
      "replacement_filter_cost_usd",
      "electricity_kwh",
      "electricity_cost_usd",
      "total_cost_usd",
      "cost_per_100_cfm_usd",
      "years",
      "hours_per_day",
      "electricity_rate_usd_per_kwh"
    ]];
    const entries = [
      ["medium_commercial_hepa", comparison.family.commercial],
      ["classroom_commercial_hepa", comparison.school.commercial],
      ["diy_corsi_rosenthal_box", comparison.family.diy]
    ];
    for (const [role, entry] of entries) {
      if (!entry) {
        throw new Error("The cost comparison is incomplete.");
      }
      rows.push([
        entry.label,
        role,
        entry.count,
        entry.speed,
        roundTo(entry.cfmPerUnit, 3),
        roundTo(entry.totalCadrCfm, 3),
        roundTo(entry.upfrontCost, 2),
        entry.replacementFilterCount,
        roundTo(entry.replacementFilterCost, 2),
        roundTo(entry.electricityKwh, 2),
        roundTo(entry.electricityCost, 2),
        roundTo(entry.totalCost, 2),
        roundTo(entry.costPer100Cfm, 2),
        comparison.years,
        roundTo(comparison.hoursPerDay, 3),
        roundTo(comparison.electricityRatePerKwh, 4)
      ]);
    }
    return csvRows(rows);
  }

  function formatMinutes(minutes) {
    if (minutes === null) {
      return "not within the simulated window";
    }
    if (minutes === 0) {
      return "already there at minute 0";
    }
    return `${roundTo(minutes, 1)} minutes`;
  }

  function printBriefContent(result, place) {
    if (!result || !result.room || !result.fleet) {
      throw new Error("A simulation result is required for an action brief.");
    }
    const answers = plainAnswers(result, place);
    const immediateActions = [];
    if (result.fleet.meetsCleanRoomTarget) {
      immediateActions.push("Keep the purifiers running in the occupied clean room and keep doors and windows closed.");
    } else {
      immediateActions.push("Add clean-air delivery or shrink the clean-room volume until the room reaches at least 5 equivalent clean-air changes per hour.");
    }
    if (result.steadyState.pm25 > GOOD_THRESHOLD_PM25) {
      immediateActions.push("Because the modeled steady state remains above the Good threshold, reduce infiltration, add filtration, or choose a smaller room.");
    } else {
      immediateActions.push("The modeled steady state reaches the Good threshold when the cleaner fleet runs continuously.");
    }
    immediateActions.push("Sensitive people should follow local public-health guidance and use a well-fitted respirator for necessary outdoor trips.");
    immediateActions.push("This planning model is educational and does not replace medical advice or a professional building assessment.");
    return {
      quickAnswers: [
        {
          question: `Will this ${answers.place} reach the modeled Good range?`,
          answer: answers.room.answer,
          detail: answers.room.detail
        },
        {
          question: "How many Corsi-Rosenthal boxes?",
          answer: answers.boxes.answer,
          detail: answers.boxes.detail
        },
        {
          question: `Is outdoor ${answers.place === "classroom" ? "recess" : "play"} OK?`,
          answer: answers.recess.answer,
          detail: answers.recess.detail
        }
      ],
      sections: [
        {
          title: "Room and outdoor air",
          items: [
            `Outdoor PM2.5: ${roundTo(result.outdoor.pm25, 1)} µg/m³, AQI ${result.outdoor.aqi}${aqiScaleNote(result.outdoor.aqi)} (${result.outdoor.category}).`,
            `Room volume: ${roundTo(result.room.volumeFt3, 1)} ft³ (${roundTo(result.room.volumeM3, 2)} m³).`,
            `Infiltration: ${roundTo(result.infiltration.ach, 2)} air changes per hour with penetration factor ${roundTo(result.infiltration.penetrationFactor, 2)}.`
          ]
        },
        {
          title: "Filtration result",
          items: [
            `Total clean-air delivery rate: ${roundTo(result.fleet.totalCadrCfm, 0)} CFM (${roundTo(result.fleet.totalCadrM3h, 1)} m³/h).`,
            `Equivalent clean-air changes: ${roundTo(result.fleet.equivalentAirChangesPerHour, 2)} per hour.`,
            `Clean-room target of 5 or more: ${result.fleet.meetsCleanRoomTarget ? "met" : "not met"}.`,
            `Indoor steady state: ${roundTo(result.steadyState.pm25, 1)} µg/m³, AQI ${result.steadyState.aqi}${aqiScaleNote(result.steadyState.aqi)}.`,
            `Highest indoor PM2.5: ${roundTo(result.peak.pm25, 1)} µg/m³ at minute ${roundTo(result.peak.minute, 1)}.`,
            `First reaches Good, at or below 9.0 µg/m³: ${formatMinutes(result.times.goodMinutes)}.`,
            `Stays Good after: ${formatMinutes(result.times.sustainedGoodMinutes)}.`,
            `First reaches Moderate, at or below 35.4 µg/m³: ${formatMinutes(result.times.moderateMinutes)}.`,
            `Reduction versus no filtration at ${result.end.minute} minutes: ${roundTo(result.percentReductionAtEnd, 1)}%.`
          ]
        },
        {
          title: "Immediate actions",
          items: immediateActions
        }
      ]
    };
  }

  function exportMarkdownBrief(result, place) {
    const content = printBriefContent(result, place);
    const lines = [
      "# AirSafe clean-room action brief",
      "",
      "## Quick answers",
      ""
    ];
    for (const item of content.quickAnswers) {
      lines.push(`- ${item.question} ${item.answer} ${item.detail}`);
    }
    for (const section of content.sections) {
      lines.push("", `## ${section.title}`, "");
      for (const item of section.items) {
        lines.push(`- ${item}`);
      }
    }
    lines.push("");
    return lines.join("\n");
  }

  const SNAPSHOT_TOP_KEYS = ["kind", "schemaVersion", "input", "selectedScenario", "theme", "place"];
  const INPUT_KEYS = [
    "units",
    "room",
    "outdoorMode",
    "outdoorAqi",
    "outdoorPm25",
    "envelope",
    "customAch",
    "penetrationFactor",
    "depositionRatePerHour",
    "initialIndoorPm25",
    "cleaners",
    "indoorSource",
    "sourceRateUgPerHour",
    "durationMinutes",
    "hoursPerDay",
    "electricityRatePerKwh"
  ];
  const ROOM_KEYS = ["length", "width", "height"];
  const CLEANER_KEYS = ["type", "id", "count", "speed", "cfm", "m3h", "watts", "upfrontCost", "replacementFilterCost", "filterIntervalMonths"];
  const SOURCE_KEYS = ["type", "rateUgPerHour", "startMinute", "durationMinutes", "continuous"];

  function isPlainObject(value) {
    return value !== null && typeof value === "object" && !Array.isArray(value);
  }

  function serializableCleaner(cleaner) {
    const item = {
      type: cleaner.type,
      count: cleaner.count
    };
    if (cleaner.type === "corsi_rosenthal") {
      item.speed = cleaner.speed;
    }
    if (cleaner.type === "custom") {
      item.cfm = cleaner.cfm;
      item.watts = cleaner.watts;
      item.upfrontCost = cleaner.upfrontCost;
      item.replacementFilterCost = cleaner.replacementFilterCost;
      item.filterIntervalMonths = cleaner.filterIntervalMonths;
    } else {
      const preset = CLEANER_PRESETS[cleaner.type];
      if (preset && finiteNumber(cleaner.filterIntervalMonths) && cleaner.filterIntervalMonths !== preset.filterIntervalMonths) {
        item.filterIntervalMonths = cleaner.filterIntervalMonths;
      }
    }
    return item;
  }

  function serializableInput(n) {
    const input = {
      units: n.units,
      room: {
        length: n.room.length,
        width: n.room.width,
        height: n.room.height
      },
      outdoorMode: n.outdoorMode,
      outdoorAqi: n.outdoorAqi,
      outdoorPm25: n.outdoorPm25,
      envelope: n.envelope,
      penetrationFactor: n.penetrationFactor,
      depositionRatePerHour: n.depositionRatePerHour,
      initialIndoorPm25: n.initialIndoorPm25,
      cleaners: n.cleaners.map(serializableCleaner),
      indoorSource: {
        type: n.indoorSource.type,
        rateUgPerHour: n.indoorSource.rateUgPerHour,
        startMinute: n.indoorSource.startMinute,
        durationMinutes: n.indoorSource.durationMinutes,
        continuous: n.indoorSource.continuous
      },
      durationMinutes: n.durationMinutes,
      hoursPerDay: n.hoursPerDay,
      electricityRatePerKwh: n.electricityRatePerKwh
    };
    if (n.envelope === "custom") {
      input.customAch = n.customAch;
    }
    return input;
  }

  function exportSnapshot(input, options) {
    const normalized = normalizeInput(input);
    const errors = validateInput(normalized);
    if (errors.length > 0) {
      throw new Error(`Cannot export invalid AirSafe input: ${errors.join(" ")}`);
    }
    const source = options && typeof options === "object" ? options : {};
    const snapshot = {
      kind: SNAPSHOT_KIND,
      schemaVersion: SCHEMA_VERSION,
      input: serializableInput(normalized),
      selectedScenario: typeof source.selectedScenario === "string" ? source.selectedScenario : null,
      theme: source.theme === "dark" || source.theme === "light" ? source.theme : null
    };
    // Only an edited classroom plan needs this; a chosen scenario already fixes the wording.
    if (!snapshot.selectedScenario && source.place === "classroom") {
      snapshot.place = source.place;
    }
    return JSON.stringify(snapshot, null, 2);
  }

  function validateSnapshot(value) {
    const errors = [];
    if (!isPlainObject(value)) {
      return ["Snapshot must be a JSON object."];
    }
    for (const key of Object.keys(value)) {
      if (!SNAPSHOT_TOP_KEYS.includes(key)) {
        errors.push(`Snapshot has unsupported field ${key}.`);
      }
    }
    if (value.kind !== SNAPSHOT_KIND) {
      errors.push("Snapshot kind must be airsafe-snapshot.");
    }
    if (value.schemaVersion !== SCHEMA_VERSION) {
      errors.push("Snapshot schemaVersion must be 1.");
    }
    if (!isPlainObject(value.input)) {
      errors.push("Snapshot input must be an object.");
    } else {
      for (const key of Object.keys(value.input)) {
        if (!INPUT_KEYS.includes(key)) {
          errors.push(`Snapshot input has unsupported field ${key}.`);
        }
      }
      if (!isPlainObject(value.input.room)) {
        errors.push("Snapshot input room must be an object.");
      } else {
        for (const key of Object.keys(value.input.room)) {
          if (!ROOM_KEYS.includes(key)) {
            errors.push(`Snapshot input room has unsupported field ${key}.`);
          }
        }
      }
      if (!Array.isArray(value.input.cleaners)) {
        errors.push("Snapshot input cleaners must be an array.");
      } else {
        value.input.cleaners.forEach((cleaner, index) => {
          if (!isPlainObject(cleaner)) {
            errors.push(`Snapshot cleaner ${index + 1} must be an object.`);
            return;
          }
          for (const key of Object.keys(cleaner)) {
            if (!CLEANER_KEYS.includes(key)) {
              errors.push(`Snapshot cleaner ${index + 1} has unsupported field ${key}.`);
            }
          }
        });
      }
      if (!isPlainObject(value.input.indoorSource)) {
        errors.push("Snapshot input indoorSource must be an object.");
      } else {
        for (const key of Object.keys(value.input.indoorSource)) {
          if (!SOURCE_KEYS.includes(key)) {
            errors.push(`Snapshot input indoorSource has unsupported field ${key}.`);
          }
        }
      }
      try {
        for (const inputError of validateInput(value.input)) {
          errors.push(`Input invalid: ${inputError}`);
        }
      } catch (error) {
        errors.push(`Input invalid: ${error.message}`);
      }
    }
    if (value.selectedScenario !== undefined && value.selectedScenario !== null && typeof value.selectedScenario !== "string") {
      errors.push("selectedScenario must be a string or null.");
    }
    if (value.selectedScenario && !STARTER_SCENARIOS.some((scenario) => scenario.id === value.selectedScenario)) {
      errors.push("selectedScenario is unknown.");
    }
    if (value.theme !== undefined && value.theme !== null && value.theme !== "light" && value.theme !== "dark") {
      errors.push("theme must be light, dark, or null.");
    }
    if (value.place !== undefined && value.place !== null && value.place !== "classroom" && value.place !== "room") {
      errors.push("Snapshot place must be classroom, room, or null.");
    }
    return errors;
  }

  function restoreSnapshot(json) {
    let parsed;
    try {
      parsed = typeof json === "string" ? JSON.parse(json) : json;
    } catch (error) {
      throw new Error("Invalid AirSafe snapshot: not valid JSON.");
    }
    const errors = validateSnapshot(parsed);
    if (errors.length > 0) {
      throw new Error(`Invalid AirSafe snapshot: ${errors.join(" ")}`);
    }
    return {
      kind: SNAPSHOT_KIND,
      schemaVersion: SCHEMA_VERSION,
      input: normalizeInput(parsed.input),
      selectedScenario: parsed.selectedScenario || null,
      theme: parsed.theme || null,
      place: parsed.place === "classroom" || parsed.place === "room" ? parsed.place : null
    };
  }

  // --- Room share hash (v7): zero-backend shareable plan links ---

  const ROOM_HASH_VERSION = 1;
  const ROOM_HASH_PREFIX = "room=";
  // Strict key whitelist. Decoding rejects any key not listed here, which also
  // blocks __proto__, constructor, and prototype pollution attempts.
  const ROOM_HASH_KEYS = ["v", "u", "l", "w", "h", "m", "a", "p", "e", "c", "f", "d", "i", "k", "s", "t", "y", "r"];
  const HASH_UNITS = ["imperial", "metric"];
  const HASH_OUTDOOR_MODES = ["aqi", "pm25"];
  const HASH_ENVELOPES = ["tight", "average", "leaky", "custom"];
  const HASH_SPEEDS = ["medium", "high", "standard"];
  const B64_CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

  // Base64url helpers that work in both browser and Node without atob or btoa.
  function base64UrlEncode(text) {
    const bytes = [];
    for (let i = 0; i < text.length; i += 1) {
      const code = text.charCodeAt(i);
      if (code < 0x80) {
        bytes.push(code);
      } else if (code < 0x800) {
        bytes.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f));
      } else {
        bytes.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f));
      }
    }
    let result = "";
    for (let i = 0; i < bytes.length; i += 3) {
      const b0 = bytes[i];
      const b1 = i + 1 < bytes.length ? bytes[i + 1] : 0;
      const b2 = i + 2 < bytes.length ? bytes[i + 2] : 0;
      result += B64_CHARS[b0 >> 2];
      result += B64_CHARS[((b0 & 0x03) << 4) | (b1 >> 4)];
      if (i + 1 < bytes.length) {
        result += B64_CHARS[((b1 & 0x0f) << 2) | (b2 >> 6)];
      }
      if (i + 2 < bytes.length) {
        result += B64_CHARS[b2 & 0x3f];
      }
    }
    return result;
  }

  function base64UrlDecode(encoded) {
    if (typeof encoded !== "string" || encoded.length === 0 || encoded.length > 4096) {
      throw new Error("Invalid hash payload length.");
    }
    const bytes = [];
    let buffer = 0;
    let bits = 0;
    for (const char of encoded) {
      const value = B64_CHARS.indexOf(char);
      if (value === -1) {
        throw new Error("Invalid base64url character.");
      }
      buffer = (buffer << 6) | value;
      bits += 6;
      if (bits >= 8) {
        bits -= 8;
        bytes.push((buffer >> bits) & 0xff);
      }
    }
    let result = "";
    for (let i = 0; i < bytes.length; i += 1) {
      const b = bytes[i];
      if (b < 0x80) {
        result += String.fromCharCode(b);
      } else if (b < 0xe0 && i + 1 < bytes.length) {
        result += String.fromCharCode(((b & 0x1f) << 6) | (bytes[i + 1] & 0x3f));
        i += 1;
      } else if (i + 2 < bytes.length) {
        result += String.fromCharCode(((b & 0x0f) << 12) | ((bytes[i + 1] & 0x3f) << 6) | (bytes[i + 2] & 0x3f));
        i += 2;
      } else {
        throw new Error("Truncated UTF-8 sequence.");
      }
    }
    return result;
  }

  function hashCleanerEncode(cleaner) {
    const item = serializableCleaner(cleaner);
    const parts = [item.type, String(item.count)];
    if (item.speed !== undefined) {
      parts.push(item.speed);
    }
    if (item.type === "custom") {
      parts.push(String(roundTo(item.cfm, 4)), String(roundTo(item.watts, 4)), String(roundTo(item.upfrontCost, 4)), String(roundTo(item.replacementFilterCost, 4)), String(roundTo(item.filterIntervalMonths, 4)));
    } else if (item.filterIntervalMonths !== undefined) {
      parts.push(String(roundTo(item.filterIntervalMonths, 4)));
    }
    return parts.join(".");
  }

  function hashCleanerDecode(text) {
    if (typeof text !== "string" || text.length === 0 || text.length > 256) {
      return null;
    }
    const parts = text.split(".");
    const type = parts[0];
    if (!CLEANER_PRESETS[type]) {
      return null;
    }
    const count = Number(parts[1]);
    if (!Number.isInteger(count) || count < 1 || count > 20) {
      return null;
    }
    const cleaner = { type, count };
    if (type === "corsi_rosenthal") {
      const speed = parts[2] || "medium";
      if (speed !== "medium" && speed !== "high") {
        return null;
      }
      cleaner.speed = speed;
      if (parts.length > 3) {
        const interval = Number(parts[3]);
        if (!Number.isFinite(interval) || interval <= 0 || interval > 120) {
          return null;
        }
        cleaner.filterIntervalMonths = interval;
      }
    } else if (type === "custom") {
      if (parts.length < 7) {
        return null;
      }
      const cfm = Number(parts[2]);
      const watts = Number(parts[3]);
      const upfrontCost = Number(parts[4]);
      const replacementFilterCost = Number(parts[5]);
      const filterIntervalMonths = Number(parts[6]);
      if (!Number.isFinite(cfm) || cfm <= 0 || cfm > 100000) {
        return null;
      }
      if (!Number.isFinite(watts) || watts < 0 || watts > 100000) {
        return null;
      }
      if (!Number.isFinite(upfrontCost) || upfrontCost < 0 || upfrontCost > 1000000) {
        return null;
      }
      if (!Number.isFinite(replacementFilterCost) || replacementFilterCost < 0 || replacementFilterCost > 1000000) {
        return null;
      }
      if (!Number.isFinite(filterIntervalMonths) || filterIntervalMonths <= 0 || filterIntervalMonths > 120) {
        return null;
      }
      cleaner.cfm = cfm;
      cleaner.watts = watts;
      cleaner.upfrontCost = upfrontCost;
      cleaner.replacementFilterCost = replacementFilterCost;
      cleaner.filterIntervalMonths = filterIntervalMonths;
    } else if (parts.length > 2) {
      const interval = Number(parts[2]);
      if (!Number.isFinite(interval) || interval <= 0 || interval > 120) {
        return null;
      }
      cleaner.filterIntervalMonths = interval;
    }
    return cleaner;
  }

  function encodeRoomHash(input) {
    const n = normalizeInput(input);
    const errors = validateInput(n);
    if (errors.length > 0) {
      throw new Error(`Cannot share invalid AirSafe input: ${errors.join(" ")}`);
    }
    const compact = {
      v: ROOM_HASH_VERSION,
      u: HASH_UNITS.indexOf(n.units),
      l: roundTo(n.room.length, 4),
      w: roundTo(n.room.width, 4),
      h: roundTo(n.room.height, 4),
      m: HASH_OUTDOOR_MODES.indexOf(n.outdoorMode),
      a: roundTo(n.outdoorAqi, 4),
      p: roundTo(n.outdoorPm25, 4),
      e: HASH_ENVELOPES.indexOf(n.envelope),
      f: roundTo(n.penetrationFactor, 4),
      d: roundTo(n.depositionRatePerHour, 4),
      t: roundTo(n.durationMinutes, 4),
      y: roundTo(n.hoursPerDay, 4),
      r: roundTo(n.electricityRatePerKwh, 4),
      s: [
        n.indoorSource.type,
        roundTo(n.indoorSource.rateUgPerHour, 4),
        roundTo(n.indoorSource.startMinute, 4),
        roundTo(n.indoorSource.durationMinutes, 4),
        n.indoorSource.continuous ? 1 : 0
      ]
    };
    if (n.envelope === "custom") {
      compact.c = roundTo(n.customAch, 4);
    }
    if (n.initialIndoorPm25 !== null) {
      compact.i = roundTo(n.initialIndoorPm25, 4);
    }
    if (n.cleaners.length > 0) {
      compact.k = n.cleaners.map(hashCleanerEncode);
    }
    return ROOM_HASH_PREFIX + base64UrlEncode(JSON.stringify(compact));
  }

  // Returns a normalized input object, or null when the hash is malformed or
  // hostile. Callers dismiss null silently with no console output.
  function decodeRoomHash(hash) {
    try {
      if (typeof hash !== "string") {
        return null;
      }
      let payload = hash;
      if (payload.startsWith("#")) {
        payload = payload.slice(1);
      }
      if (!payload.startsWith(ROOM_HASH_PREFIX)) {
        return null;
      }
      payload = payload.slice(ROOM_HASH_PREFIX.length);
      const json = base64UrlDecode(payload);
      const parsed = JSON.parse(json);
      if (!isPlainObject(parsed)) {
        return null;
      }
      // Strict key whitelist: reject anything unexpected, including __proto__.
      for (const key of Object.keys(parsed)) {
        if (!ROOM_HASH_KEYS.includes(key)) {
          return null;
        }
      }
      if (parsed.v !== ROOM_HASH_VERSION) {
        return null;
      }
      const units = HASH_UNITS[parsed.u];
      const outdoorMode = HASH_OUTDOOR_MODES[parsed.m];
      const envelope = HASH_ENVELOPES[parsed.e];
      if (!units || !outdoorMode || !envelope) {
        return null;
      }
      // Numeric fields must be finite numbers within their valid ranges.
      // Null, wrong-typed, non-finite, negative, and out-of-range values
      // reject the whole hash rather than being silently clamped.
      const num = (value, min, max) => {
        if (typeof value !== "number" || !Number.isFinite(value)) {
          return null;
        }
        if (value < min || value > max) {
          return null;
        }
        return value;
      };
      const length = num(parsed.l, 0.1, 1000);
      const width = num(parsed.w, 0.1, 1000);
      const height = num(parsed.h, 0.1, 1000);
      const outdoorAqi = num(parsed.a, 0, 999);
      const outdoorPm25 = num(parsed.p, 0, 2000);
      const penetrationFactor = num(parsed.f, 0.7, 0.9);
      const depositionRatePerHour = num(parsed.d, 0, 2);
      const durationMinutes = num(parsed.t, 30, 360);
      const hoursPerDay = num(parsed.y, 0.5, 24);
      const electricityRatePerKwh = num(parsed.r, 0, 2);
      if (length === null || width === null || height === null || outdoorAqi === null || outdoorPm25 === null ||
          penetrationFactor === null || depositionRatePerHour === null || durationMinutes === null ||
          hoursPerDay === null || electricityRatePerKwh === null) {
        return null;
      }
      let customAch = NaN;
      if (envelope === "custom") {
        customAch = num(parsed.c, 0.01, 5);
        if (customAch === null) {
          return null;
        }
      }
      let initialIndoorPm25 = null;
      if (parsed.i !== undefined && parsed.i !== null) {
        initialIndoorPm25 = num(parsed.i, 0, 2000);
        if (initialIndoorPm25 === null) {
          return null;
        }
      }
      const cleaners = [];
      if (parsed.k !== undefined) {
        if (!Array.isArray(parsed.k) || parsed.k.length > 20) {
          return null;
        }
        for (const item of parsed.k) {
          const cleaner = hashCleanerDecode(item);
          if (cleaner === null) {
            return null;
          }
          cleaners.push(cleaner);
        }
      }
      if (!Array.isArray(parsed.s) || parsed.s.length !== 5) {
        return null;
      }
      const sourceType = parsed.s[0];
      if (!SOURCE_PRESETS[sourceType]) {
        return null;
      }
      const rateUgPerHour = num(parsed.s[1], 0, 1000000);
      const startMinute = num(parsed.s[2], 0, 360);
      const sourceDurationMinutes = num(parsed.s[3], 0, 360);
      const continuous = parsed.s[4] === 1;
      if (rateUgPerHour === null || startMinute === null || sourceDurationMinutes === null) {
        return null;
      }
      if (typeof parsed.s[4] !== "number" || (parsed.s[4] !== 0 && parsed.s[4] !== 1)) {
        return null;
      }
      const input = {
        units,
        room: { length, width, height },
        outdoorMode,
        outdoorAqi,
        outdoorPm25,
        envelope,
        penetrationFactor,
        depositionRatePerHour,
        initialIndoorPm25,
        cleaners,
        indoorSource: {
          type: sourceType,
          rateUgPerHour,
          startMinute,
          durationMinutes: sourceDurationMinutes,
          continuous
        },
        durationMinutes,
        hoursPerDay,
        electricityRatePerKwh
      };
      if (envelope === "custom") {
        input.customAch = customAch;
      }
      // Final gate: the reconstructed input must pass the same validation as
      // typed input, so a hash can never smuggle in an invalid plan.
      if (validateInput(input).length > 0) {
        return null;
      }
      return normalizeInput(input);
    } catch (error) {
      return null;
    }
  }

  // --- Print filter schedule (v7): ink-friendly one-page action card ---

  function printFilterScheduleContent(result, economics) {
    if (!result || !result.fleet || !result.room) {
      throw new Error("A simulation result is required for a filter schedule.");
    }
    if (!economics || !Array.isArray(economics.entries)) {
      throw new Error("An economics analysis is required for a filter schedule.");
    }
    const scheduleItems = [];
    for (const entry of economics.entries) {
      const intervalText = entry.filterIntervalMonths === 1
        ? "every month"
        : `every ${entry.filterIntervalMonths} months`;
      const countText = entry.replacementFilterCount === 1
        ? "1 replacement"
        : `${entry.replacementFilterCount} replacements`;
      scheduleItems.push(
        `${entry.label} (x${entry.count}): replace filters ${intervalText}, ${countText} over 5 years at $${roundTo(entry.replacementFilterCost, 2)} total.`
      );
    }
    if (scheduleItems.length === 0) {
      scheduleItems.push("No purifiers in this plan, so there is no filter replacement schedule.");
    }
    const costItems = [
      `Upfront purifier cost: $${roundTo(economics.entries.reduce((sum, e) => sum + e.upfrontCost, 0), 2)}.`,
      `Five-year replacement filter cost: $${roundTo(economics.entries.reduce((sum, e) => sum + e.replacementFilterCost, 0), 2)}.`,
      `Five-year electricity cost: $${roundTo(economics.entries.reduce((sum, e) => sum + e.electricityCost, 0), 2)} at ${roundTo(economics.hoursPerDay, 1)} hours per day and $${roundTo(economics.electricityRatePerKwh, 4)} per kWh.`,
      `Five-year total ownership cost: $${roundTo(economics.totalCost, 2)}.`
    ];
    return {
      sections: [
        {
          title: "Filter replacement schedule",
          items: scheduleItems
        },
        {
          title: "Five-year cost breakdown",
          items: costItems
        },
        {
          title: "Boundary notice",
          items: [
            "AirSafe is an educational planning tool. It does not measure your air, replace medical advice, or replace a professional building assessment.",
            "Filter intervals are planning assumptions. Check filters after heavy smoke and replace them when visibly loaded."
          ]
        }
      ]
    };
  }

  // --- v8: multi-room school fleet rollout and 5-year budget planner ---

  const FLEET_ROOM_COUNT_MIN = 1;
  const FLEET_ROOM_COUNT_MAX = 60;
  const FLEET_ROOM_COUNT_DEFAULT = 12;
  const FLEET_YEARS = 5;

  // Year-by-year cumulative cost for a fleet of identical rooms. Year 0 is the
  // upfront purchase. Each later year adds that year's filter replacements and
  // electricity. Filter replacements in a year use the same replacementCount
  // boundary logic as the 5-year totals, so the cumulative curve always ends
  // exactly at the analyzeEconomics total.
  function cumulativeFleetCostsByYear(cleaners, roomCount, hoursPerDay, electricityRatePerKwh, years) {
    const fleet = normalizeCleanerFleet(cleaners);
    const totalYears = finiteNumber(years) && years > 0 ? Math.floor(years) : FLEET_YEARS;
    const upfrontPerRoom = fleet.reduce((sum, item) => sum + (item.upfrontCost * item.count), 0);
    const points = [{ year: 0, cumulative: upfrontPerRoom * roomCount, annualCost: upfrontPerRoom * roomCount }];
    let cumulative = upfrontPerRoom * roomCount;
    for (let year = 1; year <= totalYears; year += 1) {
      const startMonth = (year - 1) * 12;
      const endMonth = year * 12;
      let annualCost = 0;
      for (const item of fleet) {
        const replacementsThisYear = replacementCount(endMonth, item.filterIntervalMonths) - replacementCount(startMonth, item.filterIntervalMonths);
        annualCost += replacementsThisYear * item.replacementFilterCost * item.count * roomCount;
        const kwhThisYear = (item.watts * item.count * roomCount * hoursPerDay * 365) / 1000;
        annualCost += kwhThisYear * electricityRatePerKwh;
      }
      cumulative += annualCost;
      points.push({ year, cumulative, annualCost });
    }
    return points;
  }

  // Plans a multi-room rollout as two standalone from-scratch purchases sized
  // against one shared room requirement. The active plan's flow is preserved
  // separately as plannedCadrCfm; it never credits existing units in the quote.
  // The shared minimum target inverts makeSolver: the smallest CADR that both
  // reaches 5 eACH and holds the settled room at or below the Good threshold,
  // using infiltration a, penetration p, deposition k, resolved outdoor PM2.5,
  // and the continuous source Q only. A timed spike still appears in the room
  // model but does not inflate the from-scratch purchase target.
  function planSchoolFleetRollout(result, options) {
    if (!result || !result.fleet || !result.room || !result.boxPlan) {
      throw new Error("A simulation result is required for fleet rollout planning.");
    }
    const source = options && typeof options === "object" ? options : {};
    const roomCountRaw = asNumber(source.roomCount);
    const roomCount = Number.isFinite(roomCountRaw)
      ? clamp(Math.floor(roomCountRaw), FLEET_ROOM_COUNT_MIN, FLEET_ROOM_COUNT_MAX)
      : FLEET_ROOM_COUNT_DEFAULT;
    const budgetCapRaw = asNumber(source.budgetCap);
    const budgetCap = Number.isFinite(budgetCapRaw) && budgetCapRaw > 0 ? budgetCapRaw : 0;
    const hoursPerDay = finiteNumber(asNumber(source.hoursPerDay)) ? asNumber(source.hoursPerDay) : result.input.hoursPerDay;
    const electricityRatePerKwh = finiteNumber(asNumber(source.electricityRatePerKwh)) ? asNumber(source.electricityRatePerKwh) : result.input.electricityRatePerKwh;
    if (hoursPerDay <= 0 || hoursPerDay > 24) {
      throw new Error("Fleet runtime must be above 0 and at most 24 hours per day.");
    }
    if (electricityRatePerKwh < 0 || electricityRatePerKwh > 2) {
      throw new Error("Electricity rate must be nonnegative and at most 2 dollars per kWh.");
    }

    const n = result.input;
    const volumeFt3 = result.room.volumeFt3;
    const volumeM3 = result.room.volumeM3;
    const a = result.infiltration.ach;
    const p = n.penetrationFactor;
    const k = n.depositionRatePerHour;
    const outdoor = n.outdoorPm25Resolved;
    const continuousRate = n.indoorSource.continuous ? n.indoorSource.rateUgPerHour : 0;
    const plannedCadrCfm = result.fleet.totalCadrCfm;

    // Shared minimum CADR: invert the steady-state solver. The settled room is
    //   Css = (a * p * Cout + Q / Vm3) / (a + k + CADR * 60 / Vft3)
    // Requiring Css <= 9.0 gives CADR >= Vft3/60 * ((a*p*Cout + Q/Vm3)/9 - a - k).
    // The 5 eACH floor applies whenever the Good-threshold term is smaller.
    const targetCadrCfm = (volumeFt3 / 60) * Math.max(CLEAN_ROOM_TARGET_EACH, (((a * p * outdoor) + (continuousRate / volumeM3)) / GOOD_THRESHOLD_PM25 - a - k));

    // Size each strategy independently from scratch: the smallest integer count
    // whose delivered flow meets the target AND whose solved steady state stays
    // at or below Good. Verify the count passes at full precision and the
    // predecessor fails, against the same solver the room model uses.
    function sizeStrategy(cfmPerUnit) {
      for (let count = 1; count <= MAX_RECOMMENDED_BOXES; count += 1) {
        const deliveredCfm = count * cfmPerUnit;
        if (deliveredCfm < targetCadrCfm) {
          continue;
        }
        const solver = makeSolver(n, deliveredCfm);
        const steady = solver.steadyStateForRate(solver.longTermSourceRate);
        if (steady <= GOOD_THRESHOLD_PM25) {
          // Confirm the predecessor genuinely fails at full precision.
          if (count > 1) {
            const prevCfm = (count - 1) * cfmPerUnit;
            const prevSolver = makeSolver(n, prevCfm);
            const prevSteady = prevSolver.steadyStateForRate(prevSolver.longTermSourceRate);
            const prevEach = (prevCfm * 60) / volumeFt3;
            const prevPasses = prevCfm >= targetCadrCfm && prevSteady <= GOOD_THRESHOLD_PM25 && prevEach >= CLEAN_ROOM_TARGET_EACH;
            if (prevPasses) {
              continue;
            }
          }
          return { count, deliveredCfm, steadyPm25: steady, exceedsCap: false };
        }
      }
      // Continue beyond the cap so the unavailable state can surface the actual
      // required count instead of a bare null.
      for (let count = MAX_RECOMMENDED_BOXES + 1; count <= MAX_RECOMMENDED_BOXES * 20; count += 1) {
        const deliveredCfm = count * cfmPerUnit;
        if (deliveredCfm < targetCadrCfm) {
          continue;
        }
        const solver = makeSolver(n, deliveredCfm);
        const steady = solver.steadyStateForRate(solver.longTermSourceRate);
        if (steady <= GOOD_THRESHOLD_PM25) {
          return { count, deliveredCfm, steadyPm25: steady, exceedsCap: true };
        }
      }
      return null;
    }

    const diySizing = sizeStrategy(CR_BOX_MEASURED_SMOKE_CFM);
    const commercialPreset = CLEANER_PRESETS.commercial_classroom;
    const commercialSizing = sizeStrategy(commercialPreset.cfm);

    // Fleet-only unavailable state when either strategy needs more than the cap.
    const diyOverCap = diySizing !== null && diySizing.exceedsCap;
    const commercialOverCap = commercialSizing !== null && commercialSizing.exceedsCap;
    if (diySizing === null || commercialSizing === null || diyOverCap || commercialOverCap) {
      const overCapParts = [];
      if (diyOverCap) {
        overCapParts.push(`DIY needs ${diySizing.count} boxes`);
      }
      if (commercialOverCap) {
        overCapParts.push(`commercial HEPA needs ${commercialSizing.count} units`);
      }
      const unavailableReason = overCapParts.length > 0
        ? `Requires more than ${MAX_RECOMMENDED_BOXES} units per room (${overCapParts.join(" and ")}), so no honest side-by-side comparison fits the planner's cap.`
        : "Either strategy needs more than 20 units per room, so no honest side-by-side comparison fits the planner's cap.";
      return {
        roomCount,
        budgetCap,
        hoursPerDay,
        electricityRatePerKwh,
        years: FLEET_YEARS,
        targetCadrCfm,
        plannedCadrCfm,
        roomVolumeFt3: volumeFt3,
        available: false,
        unavailableReason,
        diy: {
          label: "DIY Corsi-Rosenthal fleet",
          requiredUnits: diySizing === null ? null : diySizing.count
        },
        commercial: {
          label: "Commercial HEPA fleet",
          requiredUnits: commercialSizing === null ? null : commercialSizing.count
        }
      };
    }

    const diyBoxesPerRoom = diySizing.count;
    const commercialUnitsPerRoom = commercialSizing.count;
    const diyDeliveredCfm = diySizing.deliveredCfm;
    const commercialDeliveredCfm = commercialSizing.deliveredCfm;

    const diyCleaners = [{ type: "corsi_rosenthal", count: diyBoxesPerRoom, speed: "medium" }];
    const commercialCleaners = [{ type: "commercial_classroom", count: commercialUnitsPerRoom }];

    const diyPerRoomAnalysis = analyzeEconomics({ years: FLEET_YEARS, hoursPerDay, electricityRatePerKwh, cleaners: diyCleaners });
    const commercialPerRoomAnalysis = analyzeEconomics({ years: FLEET_YEARS, hoursPerDay, electricityRatePerKwh, cleaners: commercialCleaners });
    const diyPerRoom = diyPerRoomAnalysis.entries[0];
    const commercialPerRoom = commercialPerRoomAnalysis.entries[0];

    const diyCumulative = cumulativeFleetCostsByYear(diyCleaners, roomCount, hoursPerDay, electricityRatePerKwh, FLEET_YEARS);
    const commercialCumulative = cumulativeFleetCostsByYear(commercialCleaners, roomCount, hoursPerDay, electricityRatePerKwh, FLEET_YEARS);

    const diyFleetTotalCost = diyPerRoom.totalCost * roomCount;
    const commercialFleetTotalCost = commercialPerRoom.totalCost * roomCount;
    const diyFleetUpfront = diyPerRoom.upfrontCost * roomCount;
    const commercialFleetUpfront = commercialPerRoom.upfrontCost * roomCount;

    // Budget coverage: how many whole rooms fit inside the cap at 5-year cost.
    const diyRoomsInBudget = budgetCap > 0 && diyPerRoom.totalCost > 0
      ? Math.min(roomCount, Math.floor(budgetCap / diyPerRoom.totalCost))
      : 0;
    const commercialRoomsInBudget = budgetCap > 0 && commercialPerRoom.totalCost > 0
      ? Math.min(roomCount, Math.floor(budgetCap / commercialPerRoom.totalCost))
      : 0;

    // Cost per 100 CFM uses the actual sizing flow each strategy delivers, not
    // the 450 CFM planning preset, so the two fleets are compared on the flow
    // they were actually sized to buy.
    const diyCostPer100Cfm = diyDeliveredCfm > 0 ? (diyPerRoom.totalCost * 100) / diyDeliveredCfm : Infinity;
    const commercialCostPer100Cfm = commercialDeliveredCfm > 0 ? (commercialPerRoom.totalCost * 100) / commercialDeliveredCfm : Infinity;

    return {
      roomCount,
      budgetCap,
      hoursPerDay,
      electricityRatePerKwh,
      years: FLEET_YEARS,
      targetCadrCfm,
      plannedCadrCfm,
      roomVolumeFt3: volumeFt3,
      available: true,
      diy: {
        label: "DIY Corsi-Rosenthal fleet",
        unitsPerRoom: diyBoxesPerRoom,
        unitLabel: diyBoxesPerRoom === 1 ? "box" : "boxes",
        totalUnits: diyBoxesPerRoom * roomCount,
        deliveredCadrCfm: diyDeliveredCfm,
        cfmPerUnit: CR_BOX_MEASURED_SMOKE_CFM,
        perRoomCost: diyPerRoom.totalCost,
        perRoomUpfront: diyPerRoom.upfrontCost,
        perRoomFilterCost: diyPerRoom.replacementFilterCost,
        perRoomElectricityCost: diyPerRoom.electricityCost,
        fleetTotalCost: diyFleetTotalCost,
        fleetUpfront: diyFleetUpfront,
        cumulative: diyCumulative,
        roomsInBudget: diyRoomsInBudget,
        budgetCoversAll: budgetCap > 0 && diyRoomsInBudget >= roomCount,
        costPer100Cfm: diyCostPer100Cfm
      },
      commercial: {
        label: "Commercial HEPA fleet",
        unitsPerRoom: commercialUnitsPerRoom,
        unitLabel: commercialUnitsPerRoom === 1 ? "unit" : "units",
        totalUnits: commercialUnitsPerRoom * roomCount,
        deliveredCadrCfm: commercialDeliveredCfm,
        cfmPerUnit: commercialPreset.cfm,
        perRoomCost: commercialPerRoom.totalCost,
        perRoomUpfront: commercialPerRoom.upfrontCost,
        perRoomFilterCost: commercialPerRoom.replacementFilterCost,
        perRoomElectricityCost: commercialPerRoom.electricityCost,
        fleetTotalCost: commercialFleetTotalCost,
        fleetUpfront: commercialFleetUpfront,
        cumulative: commercialCumulative,
        roomsInBudget: commercialRoomsInBudget,
        budgetCoversAll: budgetCap > 0 && commercialRoomsInBudget >= roomCount,
        costPer100Cfm: commercialCostPer100Cfm
      },
      savings: {
        fleetFiveYear: commercialFleetTotalCost - diyFleetTotalCost,
        fleetUpfront: commercialFleetUpfront - diyFleetUpfront,
        perRoomFiveYear: commercialPerRoom.totalCost - diyPerRoom.totalCost,
        per100Cfm: commercialCostPer100Cfm - diyCostPer100Cfm
      }
    };
  }

  function exportFleetRolloutCsv(plan) {
    if (!plan) {
      throw new Error("A fleet rollout plan is required for CSV export.");
    }
    if (plan.available === false) {
      throw new Error("The fleet comparison is unavailable for this room; no CSV is exported.");
    }
    if (!plan.diy || !plan.commercial) {
      throw new Error("A fleet rollout plan is required for CSV export.");
    }
    const rows = [[
      "strategy",
      "units_per_room",
      "total_units",
      "room_count",
      "required_cadr_cfm_per_room",
      "delivered_cadr_cfm_per_room",
      "cfm_per_unit",
      "upfront_cost_usd",
      "filter_cost_5y_usd",
      "electricity_cost_5y_usd",
      "total_cost_5y_usd",
      "cost_per_room_5y_usd",
      "cost_per_100_cfm_usd",
      "rooms_within_budget",
      "budget_cap_usd",
      "hours_per_day",
      "electricity_rate_usd_per_kwh"
    ]];
    for (const strategy of [plan.diy, plan.commercial]) {
      rows.push([
        strategy.label,
        strategy.unitsPerRoom,
        strategy.totalUnits,
        plan.roomCount,
        roundTo(plan.targetCadrCfm, 4),
        roundTo(strategy.deliveredCadrCfm, 4),
        roundTo(strategy.cfmPerUnit, 4),
        roundTo(strategy.fleetUpfront, 2),
        roundTo(strategy.perRoomFilterCost * plan.roomCount, 2),
        roundTo(strategy.perRoomElectricityCost * plan.roomCount, 2),
        roundTo(strategy.fleetTotalCost, 2),
        roundTo(strategy.perRoomCost, 2),
        roundTo(strategy.costPer100Cfm, 2),
        strategy.roomsInBudget,
        roundTo(plan.budgetCap, 2),
        roundTo(plan.hoursPerDay, 3),
        roundTo(plan.electricityRatePerKwh, 4)
      ]);
    }
    rows.push([
      "savings_diy_vs_commercial",
      "",
      "",
      plan.roomCount,
      roundTo(plan.targetCadrCfm, 4),
      "",
      "",
      roundTo(plan.savings.fleetUpfront, 2),
      "",
      "",
      roundTo(plan.savings.fleetFiveYear, 2),
      roundTo(plan.savings.perRoomFiveYear, 2),
      roundTo(plan.savings.per100Cfm, 2),
      "",
      roundTo(plan.budgetCap, 2),
      roundTo(plan.hoursPerDay, 3),
      roundTo(plan.electricityRatePerKwh, 4)
    ]);
    // Year-by-year cumulative rows.
    rows.push([]);
    rows.push(["year", "diy_cumulative_usd", "commercial_cumulative_usd"]);
    for (let i = 0; i < plan.diy.cumulative.length; i += 1) {
      rows.push([
        plan.diy.cumulative[i].year,
        roundTo(plan.diy.cumulative[i].cumulative, 2),
        roundTo(plan.commercial.cumulative[i].cumulative, 2)
      ]);
    }
    return csvRows(rows);
  }

  // Print and Markdown section summarizing the fleet rollout plan.
  function fleetRolloutPrintContent(plan) {
    if (!plan) {
      throw new Error("A fleet rollout plan is required for print content.");
    }
    if (plan.available === false) {
      return {
        title: "Multi-room fleet rollout and 5-year budget",
        items: [
          `Building size: ${plan.roomCount} ${plan.roomCount === 1 ? "room" : "rooms"}.`,
          plan.unavailableReason,
          "The main room forecast above is unaffected."
        ]
      };
    }
    if (!plan.diy || !plan.commercial) {
      throw new Error("A fleet rollout plan is required for print content.");
    }
    const savingsLabel = plan.savings.fleetFiveYear > 0
      ? `Five-year savings with DIY: $${roundTo(plan.savings.fleetFiveYear, 2)}`
      : (plan.savings.fleetFiveYear < 0
        ? `DIY costs more by $${roundTo(-plan.savings.fleetFiveYear, 2)}`
        : "Same cost for both fleets");
    const items = [
      `Building size: ${plan.roomCount} ${plan.roomCount === 1 ? "room" : "rooms"} at ${roundTo(plan.targetCadrCfm, 0)} CFM required clean-air per room, sized from scratch.`,
      `${plan.diy.label}: ${plan.diy.unitsPerRoom} ${plan.diy.unitLabel} per room at ${roundTo(plan.diy.cfmPerUnit, 0)} CFM each, delivering ${roundTo(plan.diy.deliveredCadrCfm, 0)} CFM, ${plan.diy.totalUnits} total. Upfront $${roundTo(plan.diy.fleetUpfront, 2)}, five-year total $${roundTo(plan.diy.fleetTotalCost, 2)} ($${roundTo(plan.diy.perRoomCost, 2)} per room).`,
      `${plan.commercial.label}: ${plan.commercial.unitsPerRoom} ${plan.commercial.unitLabel} per room at ${roundTo(plan.commercial.cfmPerUnit, 0)} CFM each, delivering ${roundTo(plan.commercial.deliveredCadrCfm, 0)} CFM, ${plan.commercial.totalUnits} total. Upfront $${roundTo(plan.commercial.fleetUpfront, 2)}, five-year total $${roundTo(plan.commercial.fleetTotalCost, 2)} ($${roundTo(plan.commercial.perRoomCost, 2)} per room).`,
      `${savingsLabel} across ${plan.roomCount} ${plan.roomCount === 1 ? "room" : "rooms"} ($${roundTo(Math.abs(plan.savings.perRoomFiveYear), 2)} per room).`
    ];
    if (plan.budgetCap > 0) {
      items.push(`Budget cap $${roundTo(plan.budgetCap, 2)}: DIY covers ${plan.diy.roomsInBudget} of ${plan.roomCount} rooms${plan.diy.budgetCoversAll ? " (full coverage)" : ""}; commercial HEPA covers ${plan.commercial.roomsInBudget} of ${plan.roomCount} rooms${plan.commercial.budgetCoversAll ? " (full coverage)" : ""}.`);
    }
    items.push("All costs are planning assumptions from the built-in purifier presets, not vendor quotes. Filter intervals and electricity use can be changed in the planner.");
    return {
      title: "Multi-room fleet rollout and 5-year budget",
      items
    };
  }

  // --- v9: 24-hour smoke event decay and cumulative inhaled-dose timeline simulator ---

  const SMOKE_EVENT_STEPS = 24;
  const SMOKE_EVENT_STEP_MINUTES = 60;

  // Each preset lists 24 hourly outdoor PM2.5 values in µg/m³, hour 0 = midnight.
  // Values are realistic planning scenarios, not measurements of a specific event.
  const SMOKE_EVENT_PRESETS = deepFreeze({
    "wildfire-plume-surge": {
      id: "wildfire-plume-surge",
      label: "Wildfire Plume Surge",
      description: "Peaks at PM2.5 220 µg/m³ midday, clears overnight.",
      outdoorPm25ByHour: [15, 12, 10, 8, 8, 10, 15, 25, 45, 80, 130, 180, 220, 210, 180, 140, 100, 70, 50, 35, 25, 20, 18, 15]
    },
    "overnight-inversion-trap": {
      id: "overnight-inversion-trap",
      label: "Overnight Inversion Trap",
      description: "Builds to PM2.5 160 µg/m³ through early morning.",
      outdoorPm25ByHour: [40, 55, 70, 90, 110, 130, 155, 160, 150, 130, 110, 90, 75, 60, 50, 40, 35, 30, 28, 25, 22, 20, 18, 15]
    },
    "rush-hour-traffic-corridor": {
      id: "rush-hour-traffic-corridor",
      label: "Rush-Hour Traffic Corridor",
      description: "Double commute peaks 7 to 9 AM and 5 to 7 PM.",
      outdoorPm25ByHour: [20, 18, 15, 15, 18, 25, 45, 85, 95, 70, 45, 35, 30, 28, 30, 35, 55, 90, 100, 80, 55, 40, 30, 25]
    },
    "extreme-smoke-day": {
      id: "extreme-smoke-day",
      label: "Extreme Smoke Day",
      description: "Sustained PM2.5 above 350 µg/m³ all day. AQI beyond the EPA 0-500 scale is labeled where shown.",
      outdoorPm25ByHour: [380, 390, 400, 410, 420, 430, 440, 450, 460, 470, 480, 490, 500, 495, 485, 470, 450, 430, 410, 395, 380, 370, 360, 355]
    }
  });

  const DEFAULT_SMOKE_EVENT_ID = "wildfire-plume-surge";

  function getSmokeEventPresets() {
    return clone(Object.values(SMOKE_EVENT_PRESETS));
  }

  function getSmokeEventPreset(id) {
    const preset = SMOKE_EVENT_PRESETS[id];
    return preset ? clone(preset) : null;
  }

  // Exact closed-form exponential step integration of
  //   dC_in/dt = p * a * C_out(t) - (a + k_dep + CADR/V) * C_in(t)
  // across 24 hourly steps. Within each hour C_out is constant, so the exact
  // solution over one hour is Css + (C0 - Css) * exp(-L), matching the steady-
  // state mass-balance math used everywhere else in this engine. The cumulative
  // inhaled dose integrates the same exponential exactly:
  //   integral = Css * dt + (C0 - Css) * (1 - exp(-L * dt)) / L
  function simulateSmokeEvent24h(input, presetId) {
    const errors = validateInput(input);
    if (errors.length > 0) {
      throw new Error(`Invalid AirSafe input: ${errors.join(" ")}`);
    }
    const preset = SMOKE_EVENT_PRESETS[presetId] || SMOKE_EVENT_PRESETS[DEFAULT_SMOKE_EVENT_ID];
    if (!preset) {
      throw new Error(`Unknown smoke event preset: ${presetId}`);
    }
    const n = normalizeInput(input);
    const volumes = roomVolumes(n);
    const fleet = fleetSummary(n.cleaners, volumes.volumeFt3);
    const ach = infiltrationAch(n);
    const p = n.penetrationFactor;
    const kDep = n.depositionRatePerHour;
    const each = fleet.equivalentAirChangesPerHour;
    // Loss rate matches makeSolver exactly: infiltration + deposition + filtration eACH.
    const lossFiltered = ach + kDep + each;
    const lossUnfiltered = ach + kDep;
    const dtHours = SMOKE_EVENT_STEP_MINUTES / 60;
    const outdoor = preset.outdoorPm25ByHour;
    if (!Array.isArray(outdoor) || outdoor.length !== SMOKE_EVENT_STEPS) {
      throw new Error("Smoke event preset must list exactly 24 hourly outdoor PM2.5 values.");
    }
    const initial = n.initialIndoorPm25 === null ? outdoor[0] * p : n.initialIndoorPm25;

    function stepCurve(lossRate, c0) {
      const points = [];
      let c = c0;
      let cumulativeDose = 0;
      for (let hour = 0; hour < SMOKE_EVENT_STEPS; hour += 1) {
        const cOut = outdoor[hour];
        const css = lossRate > 0 ? (ach * p * cOut) / lossRate : 0;
        const decay = Math.exp(-lossRate * dtHours);
        const cNext = css + ((c - css) * decay);
        // Exact integral of the exponential over this step.
        const doseThisStep = lossRate > 0
          ? (css * dtHours) + ((c - css) * (1 - decay) / lossRate)
          : c * dtHours;
        // Record the dose accumulated BEFORE this hour's step, so the point at
        // hour h carries the exposure through the end of hour h-1. Hour 0 shows
        // zero. The final point at hour 24 uses the full 24-hour total below.
        points.push({
          hour,
          outdoorPm25: cOut,
          indoorPm25: c,
          indoorNextPm25: cNext,
          stepDoseUgHPerM3: doseThisStep,
          cumulativeDoseUgHPerM3: cumulativeDose
        });
        cumulativeDose += doseThisStep;
        c = cNext;
      }
      return { points, finalConcentration: c, cumulativeDoseUgHPerM3: cumulativeDose };
    }

    const unfiltered = stepCurve(lossUnfiltered, initial);
    const filtered = stepCurve(lossFiltered, initial);

    const series = [];
    for (let hour = 0; hour < SMOKE_EVENT_STEPS; hour += 1) {
      const outdoorInfo = pm25ToAqi(outdoor[hour]);
      const unfilteredInfo = pm25ToAqi(unfiltered.points[hour].indoorPm25);
      const filteredInfo = pm25ToAqi(filtered.points[hour].indoorPm25);
      series.push({
        hour,
        outdoorPm25: outdoor[hour],
        outdoorAqi: outdoorInfo.aqi,
        outdoorCategory: outdoorInfo.category,
        outdoorBeyondEpaScale: outdoorInfo.beyondEpaScale,
        indoorUnfilteredPm25: unfiltered.points[hour].indoorPm25,
        indoorUnfilteredAqi: unfilteredInfo.aqi,
        indoorUnfilteredCategory: unfilteredInfo.category,
        indoorFilteredPm25: filtered.points[hour].indoorPm25,
        indoorFilteredAqi: filteredInfo.aqi,
        indoorFilteredCategory: filteredInfo.category,
        cumulativeUnfilteredDoseUgHPerM3: unfiltered.points[hour].cumulativeDoseUgHPerM3,
        cumulativeFilteredDoseUgHPerM3: filtered.points[hour].cumulativeDoseUgHPerM3
      });
    }
    // Include the end-of-hour-23 concentration as a final point at hour 24.
    const endOutdoorInfo = pm25ToAqi(outdoor[SMOKE_EVENT_STEPS - 1]);
    const endUnfilteredInfo = pm25ToAqi(unfiltered.finalConcentration);
    const endFilteredInfo = pm25ToAqi(filtered.finalConcentration);
    series.push({
      hour: SMOKE_EVENT_STEPS,
      outdoorPm25: outdoor[SMOKE_EVENT_STEPS - 1],
      outdoorAqi: endOutdoorInfo.aqi,
      outdoorCategory: endOutdoorInfo.category,
      outdoorBeyondEpaScale: endOutdoorInfo.beyondEpaScale,
      indoorUnfilteredPm25: unfiltered.finalConcentration,
      indoorUnfilteredAqi: endUnfilteredInfo.aqi,
      indoorUnfilteredCategory: endUnfilteredInfo.category,
      indoorFilteredPm25: filtered.finalConcentration,
      indoorFilteredAqi: endFilteredInfo.aqi,
      indoorFilteredCategory: endFilteredInfo.category,
      cumulativeUnfilteredDoseUgHPerM3: unfiltered.cumulativeDoseUgHPerM3,
      cumulativeFilteredDoseUgHPerM3: filtered.cumulativeDoseUgHPerM3
    });

    // Peak values across the 25 sampled points (hours 0 through 24).
    let peakOutdoor = { hour: 0, pm25: series[0].outdoorPm25 };
    let peakUnfiltered = { hour: 0, pm25: series[0].indoorUnfilteredPm25 };
    let peakFiltered = { hour: 0, pm25: series[0].indoorFilteredPm25 };
    for (const point of series) {
      if (point.outdoorPm25 > peakOutdoor.pm25) {
        peakOutdoor = { hour: point.hour, pm25: point.outdoorPm25 };
      }
      if (point.indoorUnfilteredPm25 > peakUnfiltered.pm25) {
        peakUnfiltered = { hour: point.hour, pm25: point.indoorUnfilteredPm25 };
      }
      if (point.indoorFilteredPm25 > peakFiltered.pm25) {
        peakFiltered = { hour: point.hour, pm25: point.indoorFilteredPm25 };
      }
    }
    const peakUnfilteredInfo = pm25ToAqi(peakUnfiltered.pm25);
    const peakFilteredInfo = pm25ToAqi(peakFiltered.pm25);

    // Time to return below the Good threshold after the outdoor plume peak.
    // Searches from the outdoor peak hour onward for the first hour at or below
    // 9.0 µg/m³ that stays there through hour 24. Null means it never clears.
    function timeToGoodAfterPeak(curveKey) {
      const peakHour = peakOutdoor.hour;
      for (let h = peakHour; h <= SMOKE_EVENT_STEPS; h += 1) {
        let staysBelow = true;
        for (let j = h; j <= SMOKE_EVENT_STEPS; j += 1) {
          if (series[j][curveKey] > GOOD_THRESHOLD_PM25) {
            staysBelow = false;
            break;
          }
        }
        if (staysBelow) {
          return h;
        }
      }
      return null;
    }

    const timeToGoodUnfiltered = timeToGoodAfterPeak("indoorUnfilteredPm25");
    const timeToGoodFiltered = timeToGoodAfterPeak("indoorFilteredPm25");
    const anyBeyondScale = series.some((point) => point.outdoorBeyondEpaScale);
    const cumulativeAvoided = unfiltered.cumulativeDoseUgHPerM3 - filtered.cumulativeDoseUgHPerM3;

    return {
      preset: clone(preset),
      steps: SMOKE_EVENT_STEPS,
      stepMinutes: SMOKE_EVENT_STEP_MINUTES,
      series,
      room: {
        volumeFt3: volumes.volumeFt3,
        volumeM3: volumes.volumeM3
      },
      infiltration: {
        ach,
        penetrationFactor: p,
        depositionRatePerHour: kDep
      },
      fleet: {
        totalCadrCfm: fleet.totalCadrCfm,
        equivalentAirChangesPerHour: each
      },
      lossRateFilteredPerHour: lossFiltered,
      lossRateUnfilteredPerHour: lossUnfiltered,
      initialIndoorPm25: initial,
      summary: {
        peakOutdoorPm25: peakOutdoor.pm25,
        peakOutdoorHour: peakOutdoor.hour,
        peakIndoorUnfilteredPm25: peakUnfiltered.pm25,
        peakIndoorUnfilteredHour: peakUnfiltered.hour,
        peakIndoorUnfilteredCategory: peakUnfilteredInfo.category,
        peakIndoorFilteredPm25: peakFiltered.pm25,
        peakIndoorFilteredHour: peakFiltered.hour,
        peakIndoorFilteredCategory: peakFilteredInfo.category,
        peakAvoidedPm25: peakUnfiltered.pm25 - peakFiltered.pm25,
        peakAvoidedCategoryDrop: peakUnfilteredInfo.category === peakFilteredInfo.category
          ? null
          : `${peakUnfilteredInfo.category} to ${peakFilteredInfo.category}`,
        cumulativeOutdoorDoseUgHPerM3: outdoor.reduce((sum, value) => sum + value, 0) * dtHours,
        cumulativeUnfilteredDoseUgHPerM3: unfiltered.cumulativeDoseUgHPerM3,
        cumulativeFilteredDoseUgHPerM3: filtered.cumulativeDoseUgHPerM3,
        cumulativeAvoidedDoseUgHPerM3: cumulativeAvoided,
        cumulativeReductionPercent: unfiltered.cumulativeDoseUgHPerM3 > 0
          ? (cumulativeAvoided / unfiltered.cumulativeDoseUgHPerM3) * 100
          : 0,
        timeToGoodUnfilteredHour: timeToGoodUnfiltered,
        timeToGoodFilteredHour: timeToGoodFiltered,
        staysAboveGoodUnfiltered: timeToGoodUnfiltered === null,
        staysAboveGoodFiltered: timeToGoodFiltered === null,
        anyOutdoorBeyondEpaScale: anyBeyondScale
      }
    };
  }

  function exportSmokeEventCsv(result) {
    if (!result || !Array.isArray(result.series)) {
      throw new Error("A smoke event simulation result is required for CSV export.");
    }
    const rows = [[
      "hour",
      "outdoor_pm25_ug_m3",
      "outdoor_aqi",
      "outdoor_category",
      "indoor_unfiltered_pm25_ug_m3",
      "indoor_unfiltered_aqi",
      "indoor_unfiltered_category",
      "indoor_filtered_pm25_ug_m3",
      "indoor_filtered_aqi",
      "indoor_filtered_category",
      "cumulative_unfiltered_dose_ug_h_m3",
      "cumulative_filtered_dose_ug_h_m3"
    ]];
    for (const point of result.series) {
      rows.push([
        point.hour,
        roundTo(point.outdoorPm25, 4),
        point.outdoorAqi,
        point.outdoorCategory,
        roundTo(point.indoorUnfilteredPm25, 4),
        point.indoorUnfilteredAqi,
        point.indoorUnfilteredCategory,
        roundTo(point.indoorFilteredPm25, 4),
        point.indoorFilteredAqi,
        point.indoorFilteredCategory,
        roundTo(point.cumulativeUnfilteredDoseUgHPerM3, 4),
        roundTo(point.cumulativeFilteredDoseUgHPerM3, 4)
      ]);
    }
    return csvRows(rows);
  }

  function smokeEventPrintContent(result) {
    if (!result || !result.summary || !result.preset) {
      throw new Error("A smoke event simulation result is required for print content.");
    }
    const s = result.summary;
    const scaleNote = s.anyOutdoorBeyondEpaScale ? " Outdoor AQI exceeds the EPA 0-500 scale at some hours and is labeled beyond scale." : "";
    const goodText = (hour) => hour === null ? "Stays above 9.0 µg/m³ through hour 24." : `Returns below 9.0 µg/m³ at hour ${hour}.`;
    return {
      title: `24-hour smoke event: ${result.preset.label}`,
      items: [
        `${result.preset.description}${scaleNote}`,
        `Peak outdoor PM2.5: ${roundTo(s.peakOutdoorPm25, 1)} µg/m³ at hour ${s.peakOutdoorHour}.`,
        `Peak indoor PM2.5 without filtration: ${roundTo(s.peakIndoorUnfilteredPm25, 1)} µg/m³ (${s.peakIndoorUnfilteredCategory}) at hour ${s.peakIndoorUnfilteredHour}.`,
        `Peak indoor PM2.5 with the active filtration plan: ${roundTo(s.peakIndoorFilteredPm25, 1)} µg/m³ (${s.peakIndoorFilteredCategory}) at hour ${s.peakIndoorFilteredHour}.`,
        `Peak indoor PM2.5 avoided: ${roundTo(s.peakAvoidedPm25, 1)} µg/m³${s.peakAvoidedCategoryDrop ? `, a category drop from ${s.peakAvoidedCategoryDrop}` : ""}.`,
        `24-hour cumulative exposure without filtration: ${roundTo(s.cumulativeUnfilteredDoseUgHPerM3, 1)} µg·h/m³.`,
        `24-hour cumulative exposure with filtration: ${roundTo(s.cumulativeFilteredDoseUgHPerM3, 1)} µg·h/m³, a ${roundTo(s.cumulativeReductionPercent, 1)}% reduction.`,
        `Time to return below 9.0 µg/m³ without filtration: ${goodText(s.timeToGoodUnfilteredHour)}`,
        `Time to return below 9.0 µg/m³ with filtration: ${goodText(s.timeToGoodFilteredHour)}`,
        "This timeline uses the same well-mixed mass-balance model as the rest of AirSafe with exact exponential step integration. It is an educational planning estimate, not a measurement."
      ]
    };
  }

  return {
    SCHEMA_VERSION,
    SNAPSHOT_KIND,
    GOOD_THRESHOLD_PM25,
    MODERATE_THRESHOLD_PM25,
    CLEAN_ROOM_TARGET_EACH,
    EPA_AQI_SCALE_MAX,
    CR_BOX_MEASURED_SMOKE_CFM,
    DEFAULT_SCENARIO_ID,
    M3H_PER_CFM,
    CFM_PER_M3H,
    PM25_AQI_BREAKPOINTS,
    ENVELOPE_PRESETS,
    CLEANER_PRESETS,
    SOURCE_PRESETS,
    MASK_TYPES,
    STARTER_SCENARIOS,
    ROOM_HASH_VERSION,
    ROOM_HASH_PREFIX,
    truncatePm25,
    pm25ToAqi,
    aqiToPm25,
    aqiScaleNote,
    cfmToM3h,
    m3hToCfm,
    feetToMeters,
    metersToFeet,
    normalizeCleaner,
    normalizeCleanerFleet,
    normalizeInput,
    validateInput,
    simulateRoom,
    plainAnswers,
    boxSensitivity,
    durationText,
    replacementCount,
    analyzeEconomics,
    compareCorsiRosenthalVsCommercial,
    corsiRosenthalChecklist,
    estimateMaskProtection,
    estimateMaskSet,
    getStarterScenarios,
    getScenario,
    runScenario,
    csvEscape,
    exportTimeSeriesCsv,
    exportEconomicsCsv,
    exportCostComparisonCsv,
    printBriefContent,
    exportMarkdownBrief,
    exportSnapshot,
    validateSnapshot,
    restoreSnapshot,
    defaultInput,
    encodeRoomHash,
    decodeRoomHash,
    printFilterScheduleContent,
    cumulativeFleetCostsByYear,
    planSchoolFleetRollout,
    exportFleetRolloutCsv,
    fleetRolloutPrintContent,
    FLEET_ROOM_COUNT_MIN,
    FLEET_ROOM_COUNT_MAX,
    FLEET_ROOM_COUNT_DEFAULT,
    FLEET_YEARS,
    SMOKE_EVENT_PRESETS,
    SMOKE_EVENT_STEPS,
    SMOKE_EVENT_STEP_MINUTES,
    DEFAULT_SMOKE_EVENT_ID,
    getSmokeEventPresets,
    getSmokeEventPreset,
    simulateSmokeEvent24h,
    exportSmokeEventCsv,
    smokeEventPrintContent
  };
});
