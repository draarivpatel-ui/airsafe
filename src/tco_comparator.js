(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  root.AirSafeTCO = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const TCO_YEARS = 5;
  const TCO_MONTHS = TCO_YEARS * 12;
  const DAYS_PER_YEAR = 365;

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

  function roundTo(value, digits) {
    const factor = Math.pow(10, digits);
    return Math.round((value + Number.EPSILON) * factor) / factor;
  }

  // Three clean-air options compared over a 5-year horizon. All values are
  // planning assumptions, not vendor quotes or lab measurements. Noise figures
  // are typical A-weighted decibel ranges at one meter, disclosed as trade-offs.
  const TCO_OPTIONS = deepFreeze({
    commercial_hepa: {
      id: "commercial_hepa",
      label: "Commercial True HEPA",
      shortLabel: "HEPA",
      kind: "commercial",
      cadrCfm: 240,
      watts: 60,
      upfrontCost: 220,
      replacementFilterCost: 60,
      normalIntervalMonths: 12,
      smokeIntervalMonths: 6,
      noiseDba: 52,
      noiseNote: "About 52 dBA on medium speed at one meter, roughly a quiet conversation. Planning assumption.",
      description: "A compact commercial True HEPA purifier for a living room or large bedroom."
    },
    diy_corsi_rosenthal: {
      id: "diy_corsi_rosenthal",
      label: "DIY Corsi-Rosenthal MERV-13 Box",
      shortLabel: "CR Box",
      kind: "diy",
      cadrCfm: 450,
      watts: 75,
      upfrontCost: 65,
      replacementFilterCost: 40,
      normalIntervalMonths: 6,
      smokeIntervalMonths: 3,
      noiseDba: 62,
      noiseNote: "About 62 dBA at one meter, roughly a loud conversation or background TV. Box fans move more air and cost more acoustic comfort. Planning assumption.",
      description: "Four 20 by 20 inch MERV-13 filters taped to a 20 inch box fan."
    },
    hvac_merv13: {
      id: "hvac_merv13",
      label: "HVAC MERV-13 Upgrade",
      shortLabel: "HVAC",
      kind: "hvac",
      cadrCfm: 200,
      watts: 0,
      upfrontCost: 40,
      replacementFilterCost: 20,
      normalIntervalMonths: 3,
      smokeIntervalMonths: 1,
      noiseDba: 48,
      noiseNote: "About 48 dBA at the register, roughly a quiet room hum. Central systems distribute sound and run longer cycles. Planning assumption. Zero incremental watts because the blower already runs for heating and cooling.",
      description: "Upgrade the existing central HVAC filter to MERV-13. Uses the blower that already runs."
    }
  });

  const TCO_OPTION_IDS = Object.keys(TCO_OPTIONS);

  // Clickable household and classroom scenario presets. Each fixes runtime,
  // electricity rate, and whether wildfire-smoke filter cadence applies.
  const TCO_SCENARIOS = deepFreeze([
    {
      id: "standard-classroom",
      label: "Standard Classroom",
      description: "School day runtime at a typical classroom electricity rate with normal filter cadence.",
      hoursPerDay: 7,
      electricityRatePerKwh: 0.14,
      smokeSeason: false
    },
    {
      id: "smoke-season-family-room",
      label: "Smoke-Season Family Room",
      description: "All-day runtime during wildfire smoke with accelerated filter replacement.",
      hoursPerDay: 12,
      electricityRatePerKwh: 0.16,
      smokeSeason: true
    },
    {
      id: "quiet-bedroom-night",
      label: "Quiet Bedroom Night Mode",
      description: "Overnight runtime where acoustic comfort matters most. Normal filter cadence.",
      hoursPerDay: 8,
      electricityRatePerKwh: 0.16,
      smokeSeason: false
    },
    {
      id: "tight-budget-starter",
      label: "Tight Budget Starter",
      description: "Minimal runtime focused on the lowest upfront and 5-year cost. Normal filter cadence.",
      hoursPerDay: 6,
      electricityRatePerKwh: 0.14,
      smokeSeason: false
    }
  ]);

  const DEFAULT_SCENARIO_ID = "standard-classroom";

  function getScenario(id) {
    const scenario = TCO_SCENARIOS.find((item) => item.id === id);
    return scenario ? clone(scenario) : null;
  }

  function getOption(id) {
    const option = TCO_OPTIONS[id];
    return option ? clone(option) : null;
  }

  function getOptions() {
    return TCO_OPTION_IDS.map((id) => clone(TCO_OPTIONS[id]));
  }

  function getScenarios() {
    return clone(TCO_SCENARIOS);
  }

  // Same boundary logic as the main engine: a filter is replaced when the
  // interval fully elapses within the horizon. The 1e-9 guard keeps an exact
  // boundary (for example month 60 at a 12-month interval) from counting an
  // extra replacement at the very end.
  function replacementCount(months, intervalMonths) {
    if (!finiteNumber(months) || !finiteNumber(intervalMonths) || months < 0 || intervalMonths <= 0) {
      return 0;
    }
    if (months <= 0) {
      return 0;
    }
    return Math.floor((months - 1e-9) / intervalMonths);
  }

  function intervalForOption(option, smokeSeason) {
    return smokeSeason ? option.smokeIntervalMonths : option.normalIntervalMonths;
  }

  // Exact 5-year total cost of ownership for one option under one scenario.
  // Every term is deterministic arithmetic: upfront, replacement filters on
  // the scenario cadence, and electricity from watts times hours times rate.
  function computeOptionTCO(optionId, scenario) {
    const option = TCO_OPTIONS[optionId];
    if (!option) {
      throw new Error(`Unknown TCO option: ${optionId}`);
    }
    if (!scenario || typeof scenario !== "object") {
      throw new Error("A TCO scenario is required.");
    }
    const hoursPerDay = finiteNumber(asNumber(scenario.hoursPerDay)) ? asNumber(scenario.hoursPerDay) : 12;
    const electricityRatePerKwh = finiteNumber(asNumber(scenario.electricityRatePerKwh)) ? asNumber(scenario.electricityRatePerKwh) : 0.16;
    const smokeSeason = scenario.smokeSeason === true;
    if (hoursPerDay <= 0 || hoursPerDay > 24) {
      throw new Error("TCO runtime must be above 0 and at most 24 hours per day.");
    }
    if (electricityRatePerKwh < 0 || electricityRatePerKwh > 2) {
      throw new Error("Electricity rate must be nonnegative and at most 2 dollars per kWh.");
    }
    const intervalMonths = intervalForOption(option, smokeSeason);
    const filterReplacements = replacementCount(TCO_MONTHS, intervalMonths);
    const filterCost = filterReplacements * option.replacementFilterCost;
    const electricityKwh = (option.watts * hoursPerDay * DAYS_PER_YEAR * TCO_YEARS) / 1000;
    const electricityCost = electricityKwh * electricityRatePerKwh;
    const totalCost = option.upfrontCost + filterCost + electricityCost;
    const costPer100Cfm = option.cadrCfm > 0 ? (totalCost * 100) / option.cadrCfm : Infinity;
    const annualizedCost = totalCost / TCO_YEARS;
    const annualCadrPerDollar = annualizedCost > 0 ? option.cadrCfm / annualizedCost : Infinity;
    return {
      optionId: option.id,
      label: option.label,
      shortLabel: option.shortLabel,
      kind: option.kind,
      cadrCfm: option.cadrCfm,
      watts: option.watts,
      noiseDba: option.noiseDba,
      noiseNote: option.noiseNote,
      description: option.description,
      upfrontCost: option.upfrontCost,
      intervalMonths,
      smokeSeason,
      filterReplacements,
      replacementFilterCost: option.replacementFilterCost,
      filterCost,
      hoursPerDay,
      electricityRatePerKwh,
      electricityKwh,
      electricityCost,
      totalCost,
      costPer100Cfm,
      annualizedCost,
      annualCadrPerDollar
    };
  }

  // Year-by-year cumulative cost for the cumulative-cost SVG chart. Year 0 is
  // the upfront purchase. Each later year adds that year's filter replacements
  // and electricity. The final point equals the 5-year total exactly.
  function cumulativeCostsByYear(optionId, scenario) {
    const option = TCO_OPTIONS[optionId];
    if (!option) {
      throw new Error(`Unknown TCO option: ${optionId}`);
    }
    const hoursPerDay = finiteNumber(asNumber(scenario && scenario.hoursPerDay)) ? asNumber(scenario.hoursPerDay) : 12;
    const electricityRatePerKwh = finiteNumber(asNumber(scenario && scenario.electricityRatePerKwh)) ? asNumber(scenario.electricityRatePerKwh) : 0.16;
    const smokeSeason = scenario && scenario.smokeSeason === true;
    const intervalMonths = intervalForOption(option, smokeSeason);
    const annualElectricity = ((option.watts * hoursPerDay * DAYS_PER_YEAR) / 1000) * electricityRatePerKwh;
    const points = [{ year: 0, cumulative: option.upfrontCost, annualCost: option.upfrontCost }];
    let cumulative = option.upfrontCost;
    for (let year = 1; year <= TCO_YEARS; year += 1) {
      const startMonth = (year - 1) * 12;
      const endMonth = year * 12;
      const replacementsThisYear = replacementCount(endMonth, intervalMonths) - replacementCount(startMonth, intervalMonths);
      const annualCost = (replacementsThisYear * option.replacementFilterCost) + annualElectricity;
      cumulative += annualCost;
      points.push({ year, cumulative, annualCost });
    }
    return points;
  }

  // Annual CADR delivered per dollar spent that year. Year 0 uses the upfront
  // cost alone; later years use that year's filter plus electricity cost.
  // This is the noise-vs-CADR honesty metric: a cheaper annual cost per CFM
  // may still carry a higher dBA trade-off, disclosed beside every figure.
  function annualCadrPerDollarByYear(optionId, scenario) {
    const option = TCO_OPTIONS[optionId];
    if (!option) {
      throw new Error(`Unknown TCO option: ${optionId}`);
    }
    const cumulative = cumulativeCostsByYear(optionId, scenario);
    return cumulative.map((point) => ({
      year: point.year,
      annualCost: point.annualCost,
      cadrPerDollar: point.annualCost > 0 ? option.cadrCfm / point.annualCost : Infinity
    }));
  }

  // Full 3-way comparison across all options for one scenario.
  function compareOptions(scenario) {
    const resolved = scenario && typeof scenario === "object" ? scenario : getScenario(DEFAULT_SCENARIO_ID);
    const entries = TCO_OPTION_IDS.map((id) => computeOptionTCO(id, resolved));
    const cheapest = entries.reduce((best, entry) => (entry.totalCost < best.totalCost ? entry : best), entries[0]);
    const highestCadr = entries.reduce((best, entry) => (entry.cadrCfm > best.cadrCfm ? entry : best), entries[0]);
    const quietest = entries.reduce((best, entry) => (entry.noiseDba < best.noiseDba ? entry : best), entries[0]);
    return {
      scenario: clone(resolved),
      years: TCO_YEARS,
      entries,
      cheapestOptionId: cheapest.optionId,
      highestCadrOptionId: highestCadr.optionId,
      quietestOptionId: quietest.optionId,
      cumulative: Object.fromEntries(TCO_OPTION_IDS.map((id) => [id, cumulativeCostsByYear(id, resolved)])),
      annualCadrPerDollar: Object.fromEntries(TCO_OPTION_IDS.map((id) => [id, annualCadrPerDollarByYear(id, resolved)]))
    };
  }

  // OWASP-safe CSV cell escaping. Neutralizes spreadsheet formula prefixes
  // (= + - @ tab CR LF), including ones hidden behind leading whitespace and
  // full-width Unicode equivalents (U+FF1D, U+FF0B, U+FF0D, U+FF20), while
  // preserving strict finite numbers so spreadsheets keep them numeric.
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

  // OWASP-safe CSV export of the full 3-way comparison.
  function exportTcoCsv(comparison) {
    if (!comparison || !Array.isArray(comparison.entries)) {
      throw new Error("A TCO comparison is required for CSV export.");
    }
    const rows = [[
      "option",
      "kind",
      "cadr_cfm",
      "watts",
      "noise_dba",
      "upfront_cost_usd",
      "filter_interval_months",
      "smoke_season_cadence",
      "filter_replacements_5y",
      "filter_cost_5y_usd",
      "electricity_kwh_5y",
      "electricity_cost_5y_usd",
      "total_cost_5y_usd",
      "cost_per_100_cfm_usd",
      "annualized_cost_usd",
      "annual_cadr_per_dollar",
      "hours_per_day",
      "electricity_rate_usd_per_kwh",
      "scenario"
    ]];
    for (const entry of comparison.entries) {
      rows.push([
        entry.label,
        entry.kind,
        roundTo(entry.cadrCfm, 3),
        roundTo(entry.watts, 3),
        entry.noiseDba,
        roundTo(entry.upfrontCost, 2),
        entry.intervalMonths,
        entry.smokeSeason ? "yes" : "no",
        entry.filterReplacements,
        roundTo(entry.filterCost, 2),
        roundTo(entry.electricityKwh, 2),
        roundTo(entry.electricityCost, 2),
        roundTo(entry.totalCost, 2),
        roundTo(entry.costPer100Cfm, 2),
        roundTo(entry.annualizedCost, 2),
        roundTo(entry.annualCadrPerDollar, 4),
        roundTo(entry.hoursPerDay, 3),
        roundTo(entry.electricityRatePerKwh, 4),
        comparison.scenario.label
      ]);
    }
    return csvRows(rows);
  }

  // Print-summary content for the beforeprint hook. Plain structured data;
  // the app layer renders it into the print card with createElement calls.
  function tcoPrintContent(comparison) {
    if (!comparison || !Array.isArray(comparison.entries)) {
      throw new Error("A TCO comparison is required for print content.");
    }
    const items = comparison.entries.map((entry) => {
      const cadence = entry.smokeSeason ? "smoke-season" : "normal";
      return `${entry.label}: $${roundTo(entry.totalCost, 2)} over 5 years ` +
        `(upfront $${roundTo(entry.upfrontCost, 2)}, filters $${roundTo(entry.filterCost, 2)} ` +
        `at ${entry.filterReplacements} replacements on ${cadence} cadence, electricity $${roundTo(entry.electricityCost, 2)}). ` +
        `${roundTo(entry.cadrCfm, 0)} CFM at about ${entry.noiseDba} dBA. ` +
        `$${roundTo(entry.costPer100Cfm, 2)} per 100 CFM.`;
    });
    items.push(`Scenario: ${comparison.scenario.label}, ${roundTo(comparison.scenario.hoursPerDay, 1)} hours per day at $${roundTo(comparison.scenario.electricityRatePerKwh, 4)} per kWh.`);
    items.push("All costs and noise figures are planning assumptions, not vendor quotes or lab measurements. Filter intervals change with smoke exposure.");
    return {
      title: "5-Year Clean-Air Total Cost of Ownership",
      items
    };
  }

  // Deterministic SVG end-label de-overlap for the cumulative cost chart.
  // Given items with { id, targetY }, a minimum vertical gap, and bounds
  // [minY, maxY], returns [{ id, y }] with every label inside the bounds and
  // at least minGap apart. Non-finite targetY values fall back to minY, and
  // non-finite minGap, minY, or maxY fall back to safe defaults, so the
  // output is always finite. The algorithm sorts by targetY, clamps into bounds,
  // then relaxes top-down and bottom-up so labels stay tightly anchored to
  // their endpoints. Pure: no DOM, no randomness, no input mutation.
  function resolveEndLabelPositions(items, minGap, minY, maxY) {
    if (!Array.isArray(items) || items.length === 0) {
      return [];
    }
    const gap = Number.isFinite(minGap) && minGap > 0 ? minGap : 0;
    const lo = Number.isFinite(minY) ? minY : 0;
    const hi = Number.isFinite(maxY) ? maxY : lo;
    const sorted = items
      .map((item, index) => {
        // Guard non-finite targets so NaN never propagates into the output.
        const raw = Number(item && item.targetY);
        const targetY = Number.isFinite(raw) ? raw : lo;
        return { id: item && item.id, targetY, index };
      })
      .sort((a, b) => (a.targetY - b.targetY) || (a.index - b.index));
    const n = sorted.length;
    const ys = sorted.map((item) => Math.min(Math.max(item.targetY, lo), hi));
    // Top-down: push each label down so it clears the one above.
    for (let i = 1; i < n; i += 1) {
      if (ys[i] < ys[i - 1] + gap) {
        ys[i] = ys[i - 1] + gap;
      }
    }
    // If the bottom overflowed maxY, pull the stack back up from the bottom.
    if (ys[n - 1] > hi) {
      ys[n - 1] = hi;
      for (let i = n - 2; i >= 0; i -= 1) {
        if (ys[i] > ys[i + 1] - gap) {
          ys[i] = ys[i + 1] - gap;
        }
      }
      // If the top then underflowed minY, push down once more from the top.
      if (ys[0] < lo) {
        ys[0] = lo;
        for (let i = 1; i < n; i += 1) {
          if (ys[i] < ys[i - 1] + gap) {
            ys[i] = ys[i - 1] + gap;
          }
        }
      }
    }
    // Final clamp guarantees bounds even when minGap * (n - 1) exceeds the span.
    for (let i = 0; i < n; i += 1) {
      ys[i] = Math.min(Math.max(ys[i], lo), hi);
    }
    return sorted.map((item, i) => ({ id: item.id, y: ys[i] }));
  }

  return {
    TCO_YEARS,
    TCO_MONTHS,
    TCO_OPTIONS,
    TCO_OPTION_IDS,
    TCO_SCENARIOS,
    DEFAULT_SCENARIO_ID,
    getScenario,
    getOption,
    getOptions,
    getScenarios,
    replacementCount,
    computeOptionTCO,
    cumulativeCostsByYear,
    annualCadrPerDollarByYear,
    compareOptions,
    csvEscape,
    exportTcoCsv,
    tcoPrintContent,
    resolveEndLabelPositions
  };
});
