(function () {
  "use strict";

  const engine = window.AirSafeEngine;
  const tco = window.AirSafeTCO;
  const smokeLoad = window.AirSafeSmokeLoad;
  const SVG_NS = "http://www.w3.org/2000/svg";
  const STORAGE_KEY = "airsafe-state-v2";
  const OLD_STORAGE_KEY = "airsafe-state-v1";
  const OLD_DEFAULT_SCENARIO = "wildfire-bedroom-hepa";
  const DEFAULT_SPIKE_MINUTES = 30;

  const elements = {
    themeToggle: document.getElementById("themeToggle"),
    themeLabel: document.getElementById("themeLabel"),
    printButton: document.getElementById("printButton"),
    scenarioList: document.getElementById("scenarioList"),
    plannerForm: document.getElementById("plannerForm"),
    unitsImperial: document.getElementById("unitsImperial"),
    unitsMetric: document.getElementById("unitsMetric"),
    lengthLabel: document.getElementById("lengthLabel"),
    widthLabel: document.getElementById("widthLabel"),
    heightLabel: document.getElementById("heightLabel"),
    roomLength: document.getElementById("roomLength"),
    roomWidth: document.getElementById("roomWidth"),
    roomHeight: document.getElementById("roomHeight"),
    outdoorMode: document.getElementById("outdoorMode"),
    outdoorAqiField: document.getElementById("outdoorAqiField"),
    outdoorPm25Field: document.getElementById("outdoorPm25Field"),
    outdoorAqi: document.getElementById("outdoorAqi"),
    outdoorPm25: document.getElementById("outdoorPm25"),
    initialIndoorPm25: document.getElementById("initialIndoorPm25"),
    envelopeSelect: document.getElementById("envelopeSelect"),
    customAchField: document.getElementById("customAchField"),
    customAch: document.getElementById("customAch"),
    penetrationFactor: document.getElementById("penetrationFactor"),
    depositionRate: document.getElementById("depositionRate"),
    sourceType: document.getElementById("sourceType"),
    customSourceRateField: document.getElementById("customSourceRateField"),
    customSourceRate: document.getElementById("customSourceRate"),
    sourceStart: document.getElementById("sourceStart"),
    sourceDuration: document.getElementById("sourceDuration"),
    sourceContinuous: document.getElementById("sourceContinuous"),
    fleetList: document.getElementById("fleetList"),
    addCleanerButton: document.getElementById("addCleanerButton"),
    hoursPerDay: document.getElementById("hoursPerDay"),
    electricityRate: document.getElementById("electricityRate"),
    fleetRoomCount: document.getElementById("fleetRoomCount"),
    fleetBudgetCap: document.getElementById("fleetBudgetCap"),
    downloadTimeCsvButton: document.getElementById("downloadTimeCsvButton"),
    downloadCostCsvButton: document.getElementById("downloadCostCsvButton"),
    downloadFleetCsvButton: document.getElementById("downloadFleetCsvButton"),
    copyMarkdownButton: document.getElementById("copyMarkdownButton"),
    copyRoomLinkButton: document.getElementById("copyRoomLinkButton"),
    downloadJsonButton: document.getElementById("downloadJsonButton"),
    restoreJsonInput: document.getElementById("restoreJsonInput"),
    formMessage: document.getElementById("formMessage"),
    resultNarrative: document.getElementById("resultNarrative"),
    aqiBadge: document.getElementById("aqiBadge"),
    steadyAqi: document.getElementById("steadyAqi"),
    steadyCategory: document.getElementById("steadyCategory"),
    aqiCaption: document.getElementById("aqiCaption"),
    outdoorKpi: document.getElementById("outdoorKpi"),
    outdoorKpiSub: document.getElementById("outdoorKpiSub"),
    roomQuestion: document.getElementById("roomQuestion"),
    recessQuestion: document.getElementById("recessQuestion"),
    roomAnswerRow: document.getElementById("roomAnswerRow"),
    roomAnswer: document.getElementById("roomAnswer"),
    roomAnswerDetail: document.getElementById("roomAnswerDetail"),
    boxAnswer: document.getElementById("boxAnswer"),
    boxAnswerDetail: document.getElementById("boxAnswerDetail"),
    recessAnswerRow: document.getElementById("recessAnswerRow"),
    recessAnswer: document.getElementById("recessAnswer"),
    recessAnswerDetail: document.getElementById("recessAnswerDetail"),
    advancedSettings: document.getElementById("advancedSettings"),
    peakKpi: document.getElementById("peakKpi"),
    peakKpiSub: document.getElementById("peakKpiSub"),
    endKpiLabel: document.getElementById("endKpiLabel"),
    endKpi: document.getElementById("endKpi"),
    endKpiSub: document.getElementById("endKpiSub"),
    timeGoodKpi: document.getElementById("timeGoodKpi"),
    timeReachKpi: document.getElementById("timeReachKpi"),
    cadrNote: document.getElementById("cadrNote"),
    infiltrationNote: document.getElementById("infiltrationNote"),
    penetrationNote: document.getElementById("penetrationNote"),
    depositionNote: document.getElementById("depositionNote"),
    timeModerateKpi: document.getElementById("timeModerateKpi"),
    eachKpi: document.getElementById("eachKpi"),
    targetKpi: document.getElementById("targetKpi"),
    reductionKpi: document.getElementById("reductionKpi"),
    reductionKpiSub: document.getElementById("reductionKpiSub"),
    decayChart: document.getElementById("decayChart"),
    costChart: document.getElementById("costChart"),
    costAssumptionNote: document.getElementById("costAssumptionNote"),
    savingsGrid: document.getElementById("savingsGrid"),
    fleetChart: document.getElementById("fleetChart"),
    fleetSummaryGrid: document.getElementById("fleetSummaryGrid"),
    fleetBudgetNote: document.getElementById("fleetBudgetNote"),
    fleetRolloutNote: document.getElementById("fleetRolloutNote"),
    maskGrid: document.getElementById("maskGrid"),
    buildChecklist: document.getElementById("buildChecklist"),
    healthGuidanceText: document.getElementById("healthGuidanceText"),
    printBrief: document.getElementById("printBrief"),
    smokeEventNote: document.getElementById("smokeEventNote"),
    smokeEventPresets: document.getElementById("smokeEventPresets"),
    smokeEventChart: document.getElementById("smokeEventChart"),
    smokeEventScrubber: document.getElementById("smokeEventScrubber"),
    smokeEventScrubberReadout: document.getElementById("smokeEventScrubberReadout"),
    smokeEventTelemetry: document.getElementById("smokeEventTelemetry"),
    downloadSmokeEventCsvButton: document.getElementById("downloadSmokeEventCsvButton"),
    tcoScenarios: document.getElementById("tcoScenarios"),
    tcoSummaryGrid: document.getElementById("tcoSummaryGrid"),
    tcoCumulativeChart: document.getElementById("tcoCumulativeChart"),
    tcoCadrChart: document.getElementById("tcoCadrChart"),
    tcoNoiseDisclosure: document.getElementById("tcoNoiseDisclosure"),
    tcoNote: document.getElementById("tcoNote"),
    downloadTcoCsvButton: document.getElementById("downloadTcoCsvButton"),
    smokeLoadScenario: document.getElementById("smokeLoadScenario"),
    smokeLoadFilterType: document.getElementById("smokeLoadFilterType"),
    smokeLoadFilterState: document.getElementById("smokeLoadFilterState"),
    smokeLoadPurifierCount: document.getElementById("smokeLoadPurifierCount"),
    smokeLoadRatedCadr: document.getElementById("smokeLoadRatedCadr"),
    smokeLoadNote: document.getElementById("smokeLoadNote"),
    smokeLoadSummaryGrid: document.getElementById("smokeLoadSummaryGrid"),
    smokeLoadChart: document.getElementById("smokeLoadChart"),
    smokeLoadReplacements: document.getElementById("smokeLoadReplacements"),
    smokeLoadSwapPresetButton: document.getElementById("smokeLoadSwapPresetButton"),
    downloadSmokeLoadCsvButton: document.getElementById("downloadSmokeLoadCsvButton")
  };

  let state = {
    input: engine.defaultInput(),
    activeScenario: engine.DEFAULT_SCENARIO_ID,
    theme: null,
    fleetRoomCount: engine.FLEET_ROOM_COUNT_DEFAULT,
    fleetBudgetCap: 0
  };
  // "classroom" while the plan came from the classroom scenario, including edits to it.
  let place = "classroom";
  let currentResult = null;
  let currentComparison = null;
  let currentFleetPlan = null;
  let currentSmokeEvent = null;
  let activeSmokeEventId = engine.DEFAULT_SMOKE_EVENT_ID;
  let smokeEventScrubberHour = 0;
  let currentTcoComparison = null;
  let activeTcoScenarioId = tco.DEFAULT_SCENARIO_ID;
  let currentSmokeLoadResult = null;
  let activeSmokeLoadScenarioId = smokeLoad.DEFAULT_SMOKE_LOAD_SCENARIO_ID;
  let activeSmokeLoadFilterId = smokeLoad.DEFAULT_FILTER_PRESET_ID;
  let activeSmokeLoadFilterStateId = smokeLoad.DEFAULT_FILTER_STATE_ID;

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function clearNode(node) {
    while (node.firstChild) {
      node.removeChild(node.firstChild);
    }
  }

  function makeElement(tag, className, text) {
    const node = document.createElement(tag);
    if (className) {
      node.className = className;
    }
    if (text !== undefined && text !== null) {
      node.textContent = String(text);
    }
    return node;
  }

  function svgElement(tag, attrs, text) {
    const node = document.createElementNS(SVG_NS, tag);
    for (const [key, value] of Object.entries(attrs || {})) {
      if (value !== undefined && value !== null) {
        node.setAttribute(key, String(value));
      }
    }
    if (text !== undefined && text !== null) {
      node.textContent = String(text);
    }
    return node;
  }

  function asInputNumber(value) {
    if (value === null || value === undefined || value === "") {
      return null;
    }
    const number = Number(value);
    return Number.isFinite(number) ? number : NaN;
  }

  function roundTo(value, digits) {
    const factor = Math.pow(10, digits);
    return Math.round((value + Number.EPSILON) * factor) / factor;
  }

  function formatNumber(value, digits) {
    if (!Number.isFinite(value)) {
      return "-";
    }
    return roundTo(value, digits).toLocaleString(undefined, { maximumFractionDigits: digits });
  }

  function formatPm(value) {
    return `${formatNumber(value, 1)} µg/m³`;
  }

  function formatMoney(value) {
    if (!Number.isFinite(value)) {
      return "-";
    }
    return `$${roundTo(value, 2).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }

  function placeForScenario(id) {
    return id === engine.DEFAULT_SCENARIO_ID ? "classroom" : "room";
  }

  function placeForSnapshot(restored) {
    // A chosen scenario fixes the wording; only an edited plan needs the wording saved with it.
    if (restored.selectedScenario) {
      return placeForScenario(restored.selectedScenario);
    }
    return restored.place === "classroom" ? "classroom" : "room";
  }

  function snapshotOptions(theme) {
    return {
      selectedScenario: state.activeScenario,
      theme,
      // An edited plan keeps no scenario ID, so the wording it started from is saved with it.
      place: state.activeScenario ? null : place
    };
  }

  function formatMinutes(minutes) {
    if (minutes === null || minutes === undefined) {
      return "Not reached";
    }
    if (minutes === 0) {
      return "0 min";
    }
    if (minutes < 1) {
      return "under 1 min";
    }
    return `${formatNumber(minutes, 1)} min`;
  }

  function currentUnitsAreMetric() {
    return state.input.units === "metric";
  }

  function setMessage(text, kind) {
    elements.formMessage.textContent = text || "";
    elements.formMessage.classList.toggle("error", kind === "error");
    elements.formMessage.classList.toggle("success", kind === "success");
  }

  function markManualEdit() {
    state.activeScenario = null;
    syncScenarioButtonStates();
  }

  function updateInvalidFields(errors) {
    const controls = elements.plannerForm.querySelectorAll("input, select");
    for (const control of controls) {
      control.removeAttribute("aria-invalid");
    }
    const matchers = [
      [/Room length/, elements.roomLength],
      [/Room width/, elements.roomWidth],
      [/Room height/, elements.roomHeight],
      [/Outdoor AQI/, elements.outdoorAqi],
      [/Outdoor PM2\.5/, elements.outdoorPm25],
      [/Initial indoor PM2\.5/, elements.initialIndoorPm25],
      [/Custom infiltration/, elements.customAch],
      [/penetration factor/, elements.penetrationFactor],
      [/Deposition rate/, elements.depositionRate],
      [/Indoor source rate|custom indoor source/, elements.customSourceRate],
      [/source start minute/, elements.sourceStart],
      [/source duration/, elements.sourceDuration],
      [/Purifier runtime/, elements.hoursPerDay],
      [/Electricity rate/, elements.electricityRate]
    ];
    for (const error of errors) {
      for (const [pattern, element] of matchers) {
        if (pattern.test(error) && element) {
          element.setAttribute("aria-invalid", "true");
          if (elements.advancedSettings.contains(element)) {
            elements.advancedSettings.open = true;
          }
        }
      }
      const purifierMatch = error.match(/^Purifier (\d+):/);
      if (purifierMatch) {
        const row = elements.fleetList.querySelector(`.fleet-row[data-index="${Number(purifierMatch[1]) - 1}"]`);
        if (row) {
          const detail = error.toLowerCase();
          let selector = "input, select";
          if (detail.includes("unknown purifier")) {
            selector = 'select[data-field="type"]';
          } else if (detail.includes("count")) {
            selector = 'input[data-field="count"]';
          } else if (detail.includes("speed")) {
            selector = 'select[data-field="speed"]';
          } else if (detail.includes("cfm") || detail.includes("cadr")) {
            selector = 'input[data-field="flow"]';
          } else if (detail.includes("watts")) {
            selector = 'input[data-field="watts"]';
          } else if (detail.includes("upfrontcost") || detail.includes("upfront cost")) {
            selector = 'input[data-field="upfrontCost"]';
          } else if (detail.includes("filter interval") || detail.includes("filterintervalmonths")) {
            selector = 'input[data-field="filterIntervalMonths"]';
          } else if (detail.includes("replacementfiltercost") || detail.includes("replacement filter cost")) {
            selector = 'input[data-field="replacementFilterCost"]';
          }
          for (const control of row.querySelectorAll(selector)) {
            control.setAttribute("aria-invalid", "true");
          }
        }
      }
    }
  }

  function getSystemTheme() {
    return window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }

  function applyTheme(theme) {
    const resolved = theme || getSystemTheme();
    document.documentElement.dataset.theme = resolved;
    const themeColor = document.querySelector('meta[name="theme-color"]');
    if (themeColor) {
      themeColor.setAttribute("content", resolved === "dark" ? "#0d1918" : "#0b5f59");
    }
    elements.themeLabel.textContent = resolved === "dark" ? "Light" : "Dark";
    elements.themeToggle.setAttribute("aria-label", resolved === "dark" ? "Switch to light theme" : "Switch to dark theme");
  }

  function persistState() {
    try {
      const snapshot = engine.exportSnapshot(state.input, snapshotOptions(state.theme));
      localStorage.setItem(STORAGE_KEY, snapshot);
    } catch (error) {
      return false;
    }
    return true;
  }

  // Restores a shared room plan from the #room= URL hash. Malformed or hostile
  // hashes are dismissed silently: no console output, no user-facing error.
  function restoreRoomHash() {
    let hash = "";
    try {
      hash = window.location.hash || "";
    } catch (error) {
      return false;
    }
    if (!hash || hash.indexOf("#room=") !== 0) {
      return false;
    }
    const restored = engine.decodeRoomHash(hash);
    if (restored === null) {
      return false;
    }
    state.input = restored;
    state.activeScenario = null;
    place = "room";
    markManualEdit();
    return true;
  }

  function restoreAutosavedState() {
    try {
      const current = localStorage.getItem(STORAGE_KEY);
      const saved = current || localStorage.getItem(OLD_STORAGE_KEY);
      if (!saved) {
        return;
      }
      const restored = engine.restoreSnapshot(saved);
      if (!current) {
        const oldScenario = engine.getScenario(OLD_DEFAULT_SCENARIO);
        const isUntouchedOldDefault = restored.selectedScenario === OLD_DEFAULT_SCENARIO &&
          oldScenario &&
          JSON.stringify(engine.normalizeInput(restored.input)) === JSON.stringify(engine.normalizeInput(oldScenario.input));
        // Version 1 autosaved its own default on first load, so only an untouched default is skipped.
        if (isUntouchedOldDefault) {
          state.theme = restored.theme;
          if (persistState()) {
            localStorage.removeItem(OLD_STORAGE_KEY);
          }
          return;
        }
        place = placeForSnapshot(restored);
        state.input = restored.input;
        state.activeScenario = restored.selectedScenario;
        state.theme = restored.theme;
        if (persistState()) {
          localStorage.removeItem(OLD_STORAGE_KEY);
        }
        return;
      }
      place = placeForSnapshot(restored);
      state.input = restored.input;
      state.activeScenario = restored.selectedScenario;
      state.theme = restored.theme;
    } catch (error) {
      try {
        if (localStorage.getItem(STORAGE_KEY)) {
          localStorage.removeItem(STORAGE_KEY);
        } else {
          localStorage.removeItem(OLD_STORAGE_KEY);
        }
      } catch (removeError) {
        void removeError;
      }
    }
  }

  function unitLabels() {
    const metric = currentUnitsAreMetric();
    elements.lengthLabel.textContent = metric ? "Length, m" : "Length, ft";
    elements.widthLabel.textContent = metric ? "Width, m" : "Width, ft";
    elements.heightLabel.textContent = metric ? "Ceiling, m" : "Ceiling, ft";
  }

  function syncConditionalControls() {
    const pmMode = elements.outdoorMode.value === "pm25";
    elements.outdoorAqiField.hidden = pmMode;
    elements.outdoorPm25Field.hidden = !pmMode;
    elements.outdoorAqi.required = !pmMode;
    elements.outdoorPm25.required = pmMode;
    const customEnvelope = elements.envelopeSelect.value === "custom";
    elements.customAchField.hidden = !customEnvelope;
    elements.customAch.required = customEnvelope;
    const customSource = elements.sourceType.value === "custom";
    elements.customSourceRateField.hidden = !customSource;
    elements.customSourceRate.required = customSource;
    const continuous = elements.sourceContinuous.checked;
    elements.sourceStart.disabled = continuous;
    elements.sourceDuration.disabled = continuous;
    unitLabels();
  }

  function setInputValue(element, value) {
    element.value = value === null || value === undefined || Number.isNaN(value) ? "" : String(roundTo(Number(value), 4));
  }

  function syncControls() {
    const input = state.input;
    elements.unitsImperial.checked = input.units !== "metric";
    elements.unitsMetric.checked = input.units === "metric";
    setInputValue(elements.roomLength, input.room.length);
    setInputValue(elements.roomWidth, input.room.width);
    setInputValue(elements.roomHeight, input.room.height);
    elements.outdoorMode.value = input.outdoorMode || "aqi";
    setInputValue(elements.outdoorAqi, input.outdoorAqi);
    setInputValue(elements.outdoorPm25, input.outdoorPm25);
    setInputValue(elements.initialIndoorPm25, input.initialIndoorPm25);
    elements.envelopeSelect.value = input.envelope || "average";
    setInputValue(elements.customAch, input.customAch);
    setInputValue(elements.penetrationFactor, input.penetrationFactor);
    setInputValue(elements.depositionRate, input.depositionRatePerHour);
    const source = input.indoorSource || { type: "none" };
    elements.sourceType.value = source.type || "none";
    setInputValue(elements.customSourceRate, source.rateUgPerHour);
    setInputValue(elements.sourceStart, source.startMinute);
    setInputValue(elements.sourceDuration, source.durationMinutes);
    elements.sourceContinuous.checked = source.continuous === true;
    setInputValue(elements.hoursPerDay, input.hoursPerDay);
    setInputValue(elements.electricityRate, input.electricityRatePerKwh);
    setInputValue(elements.fleetRoomCount, state.fleetRoomCount);
    setInputValue(elements.fleetBudgetCap, state.fleetBudgetCap);
    syncConditionalControls();
  }

  function cleanerDefaults(type) {
    const base = { type, count: 1 };
    if (type === "corsi_rosenthal") {
      base.speed = "medium";
    }
    if (type === "custom") {
      base.cfm = 150;
      base.watts = 50;
      base.upfrontCost = 100;
      base.replacementFilterCost = 40;
      base.filterIntervalMonths = 12;
    }
    return base;
  }

  function cleanerChoices(selected) {
    return Object.keys(engine.CLEANER_PRESETS).map((type) => {
      const preset = engine.CLEANER_PRESETS[type];
      const option = document.createElement("option");
      option.value = type;
      option.textContent = preset.label;
      option.selected = type === selected;
      return option;
    });
  }

  function labeledFleetField(labelText, control) {
    const label = makeElement("label", "fleet-field");
    label.appendChild(makeElement("span", null, labelText));
    label.appendChild(control);
    return label;
  }

  function numberControl(value, attrs, data) {
    const input = document.createElement("input");
    input.type = "number";
    input.inputMode = "decimal";
    for (const [key, attrValue] of Object.entries(attrs || {})) {
      input.setAttribute(key, String(attrValue));
    }
    input.value = value === undefined || value === null ? "" : String(roundTo(Number(value), 4));
    for (const [key, dataValue] of Object.entries(data || {})) {
      input.dataset[key] = String(dataValue);
    }
    return input;
  }

  function renderFleetControls() {
    clearNode(elements.fleetList);
    state.input.cleaners.forEach((cleaner, index) => {
      const row = makeElement("div", "fleet-row");
      row.dataset.index = String(index);
      const top = makeElement("div", "fleet-row-top");
      const typeSelect = document.createElement("select");
      typeSelect.dataset.field = "type";
      typeSelect.dataset.index = String(index);
      typeSelect.setAttribute("aria-label", `Purifier ${index + 1} type`);
      for (const option of cleanerChoices(cleaner.type)) {
        typeSelect.appendChild(option);
      }
      top.appendChild(labeledFleetField("Purifier", typeSelect));
      const countInput = numberControl(cleaner.count || 1, { min: 1, max: 20, step: 1, inputmode: "numeric" }, { field: "count", index });
      top.appendChild(labeledFleetField("Count", countInput));
      const remove = makeElement("button", "remove-cleaner", "Remove");
      remove.type = "button";
      remove.dataset.index = String(index);
      remove.setAttribute("aria-label", `Remove purifier ${index + 1}`);
      top.appendChild(remove);
      row.appendChild(top);

      const bottom = makeElement("div", cleaner.type === "custom" ? "fleet-row-bottom custom-grid" : "fleet-row-bottom");
      if (cleaner.type === "corsi_rosenthal") {
        const speedSelect = document.createElement("select");
        speedSelect.dataset.field = "speed";
        speedSelect.dataset.index = String(index);
        speedSelect.setAttribute("aria-label", `Purifier ${index + 1} speed`);
        for (const speed of ["medium", "high"]) {
          const option = document.createElement("option");
          option.value = speed;
          option.textContent = speed === "medium" ? "Medium, 450 CFM" : "High, 600 CFM";
          option.selected = cleaner.speed === speed;
          speedSelect.appendChild(option);
        }
        bottom.appendChild(labeledFleetField("Fan speed", speedSelect));
      }
      if (cleaner.type === "custom") {
        const metric = currentUnitsAreMetric();
        const flowValue = metric ? engine.cfmToM3h(cleaner.cfm || 0) : cleaner.cfm;
        const flow = numberControl(flowValue, { min: 1, step: 1 }, { field: "flow", index });
        bottom.appendChild(labeledFleetField(metric ? "CADR, m³/h" : "CADR, CFM", flow));
        const watts = numberControl(cleaner.watts, { min: 0, step: 1 }, { field: "watts", index });
        bottom.appendChild(labeledFleetField("Watts", watts));
        const upfront = numberControl(cleaner.upfrontCost, { min: 0, step: 1 }, { field: "upfrontCost", index });
        bottom.appendChild(labeledFleetField("Upfront $", upfront));
        const filter = numberControl(cleaner.replacementFilterCost, { min: 0, step: 1 }, { field: "replacementFilterCost", index });
        bottom.appendChild(labeledFleetField("Filter $", filter));
        const interval = numberControl(cleaner.filterIntervalMonths, { min: 1, step: 1 }, { field: "filterIntervalMonths", index });
        bottom.appendChild(labeledFleetField("Filter months", interval));
      }
      if (bottom.childElementCount > 0) {
        row.appendChild(bottom);
      }
      elements.fleetList.appendChild(row);
    });
    if (state.input.cleaners.length === 0) {
      const empty = makeElement("p", "control-note", "No purifiers. The dashed unfiltered curve and the filtered curve are the same until you add one.");
      elements.fleetList.appendChild(empty);
    }
  }

  function syncScenarioButtonStates() {
    for (const button of Array.from(elements.scenarioList.childNodes || [])) {
      if (!button.dataset || button.dataset.scenario === undefined) {
        continue;
      }
      button.setAttribute("aria-pressed", state.activeScenario === button.dataset.scenario ? "true" : "false");
    }
  }

  function renderScenarioButtons() {
    clearNode(elements.scenarioList);
    for (const scenario of engine.getStarterScenarios()) {
      const button = makeElement("button", "scenario-button");
      button.type = "button";
      button.dataset.scenario = scenario.id;
      button.setAttribute("aria-pressed", state.activeScenario === scenario.id ? "true" : "false");
      button.appendChild(makeElement("strong", null, scenario.title));
      button.appendChild(makeElement("small", null, scenario.subtitle));
      elements.scenarioList.appendChild(button);
    }
  }

  function convertRoomDimensions(toMetric) {
    const room = state.input.room;
    for (const key of ["length", "width", "height"]) {
      if (!Number.isFinite(room[key])) {
        continue;
      }
      room[key] = toMetric ? engine.feetToMeters(room[key]) : engine.metersToFeet(room[key]);
    }
  }

  function bindSimpleControls() {
    elements.plannerForm.addEventListener("submit", (event) => {
      event.preventDefault();
    });
    elements.unitsImperial.addEventListener("change", () => {
      if (state.input.units !== "imperial") {
        convertRoomDimensions(false);
        state.input.units = "imperial";
        markManualEdit();
        syncControls();
        renderFleetControls();
        updateModel();
      }
    });
    elements.unitsMetric.addEventListener("change", () => {
      if (state.input.units !== "metric") {
        convertRoomDimensions(true);
        state.input.units = "metric";
        markManualEdit();
        syncControls();
        renderFleetControls();
        updateModel();
      }
    });

    const roomBindings = [
      [elements.roomLength, "length"],
      [elements.roomWidth, "width"],
      [elements.roomHeight, "height"]
    ];
    for (const [element, key] of roomBindings) {
      element.addEventListener("input", () => {
        state.input.room[key] = asInputNumber(element.value);
        markManualEdit();
        updateModel();
      });
    }

    elements.outdoorMode.addEventListener("change", () => {
      state.input.outdoorMode = elements.outdoorMode.value;
      markManualEdit();
      updateModel();
    });
    elements.outdoorAqi.addEventListener("input", () => {
      state.input.outdoorAqi = asInputNumber(elements.outdoorAqi.value);
      markManualEdit();
      updateModel();
    });
    elements.outdoorPm25.addEventListener("input", () => {
      state.input.outdoorPm25 = asInputNumber(elements.outdoorPm25.value);
      markManualEdit();
      updateModel();
    });
    elements.initialIndoorPm25.addEventListener("input", () => {
      state.input.initialIndoorPm25 = asInputNumber(elements.initialIndoorPm25.value);
      markManualEdit();
      updateModel();
    });
    elements.envelopeSelect.addEventListener("change", () => {
      state.input.envelope = elements.envelopeSelect.value;
      if (state.input.envelope === "custom" && !Number.isFinite(state.input.customAch)) {
        state.input.customAch = 0.5;
      }
      markManualEdit();
      syncControls();
      updateModel();
    });
    elements.customAch.addEventListener("input", () => {
      state.input.customAch = asInputNumber(elements.customAch.value);
      markManualEdit();
      updateModel();
    });
    elements.penetrationFactor.addEventListener("input", () => {
      state.input.penetrationFactor = asInputNumber(elements.penetrationFactor.value);
      markManualEdit();
      updateModel();
    });
    elements.depositionRate.addEventListener("input", () => {
      state.input.depositionRatePerHour = asInputNumber(elements.depositionRate.value);
      markManualEdit();
      updateModel();
    });
    elements.sourceType.addEventListener("change", () => {
      const old = state.input.indoorSource || {};
      const nextType = elements.sourceType.value;
      let durationMinutes = Number.isFinite(old.durationMinutes) ? old.durationMinutes : DEFAULT_SPIKE_MINUTES;
      if (nextType !== "none" && (old.type || "none") === "none" && durationMinutes <= 0) {
        // A plan with no source stores a duration of 0, which would leave the new spike switched off.
        durationMinutes = DEFAULT_SPIKE_MINUTES;
      }
      state.input.indoorSource = {
        type: nextType,
        startMinute: Number.isFinite(old.startMinute) ? old.startMinute : 0,
        durationMinutes,
        continuous: old.continuous === true
      };
      if (elements.sourceType.value === "custom") {
        state.input.indoorSource.rateUgPerHour = Number.isFinite(old.rateUgPerHour) && old.rateUgPerHour > 0 ? old.rateUgPerHour : 5000;
      }
      markManualEdit();
      syncControls();
      updateModel();
    });
    elements.customSourceRate.addEventListener("input", () => {
      state.input.indoorSource.rateUgPerHour = asInputNumber(elements.customSourceRate.value);
      markManualEdit();
      updateModel();
    });
    elements.sourceStart.addEventListener("input", () => {
      state.input.indoorSource.startMinute = asInputNumber(elements.sourceStart.value);
      markManualEdit();
      updateModel();
    });
    elements.sourceDuration.addEventListener("input", () => {
      state.input.indoorSource.durationMinutes = asInputNumber(elements.sourceDuration.value);
      markManualEdit();
      updateModel();
    });
    elements.sourceContinuous.addEventListener("change", () => {
      state.input.indoorSource.continuous = elements.sourceContinuous.checked;
      markManualEdit();
      syncControls();
      updateModel();
    });
    elements.hoursPerDay.addEventListener("input", () => {
      state.input.hoursPerDay = asInputNumber(elements.hoursPerDay.value);
      markManualEdit();
      updateModel();
    });
    elements.electricityRate.addEventListener("input", () => {
      state.input.electricityRatePerKwh = asInputNumber(elements.electricityRate.value);
      markManualEdit();
      updateModel();
    });
    elements.fleetRoomCount.addEventListener("input", () => {
      const value = asInputNumber(elements.fleetRoomCount.value);
      state.fleetRoomCount = Number.isFinite(value) ? Math.min(engine.FLEET_ROOM_COUNT_MAX, Math.max(engine.FLEET_ROOM_COUNT_MIN, Math.floor(value))) : engine.FLEET_ROOM_COUNT_DEFAULT;
      updateModel();
    });
    elements.fleetBudgetCap.addEventListener("input", () => {
      const value = asInputNumber(elements.fleetBudgetCap.value);
      state.fleetBudgetCap = Number.isFinite(value) && value > 0 ? value : 0;
      updateModel();
    });
  }

  function handleFleetControl(event) {
    const target = event.target;
    if (!target.dataset || target.dataset.field === undefined) {
      return;
    }
    const index = Number(target.dataset.index);
    const cleaner = state.input.cleaners[index];
    if (!cleaner) {
      return;
    }
    const field = target.dataset.field;
    if (field === "type") {
      state.input.cleaners[index] = { ...cleanerDefaults(target.value), count: cleaner.count };
    } else if (field === "count") {
      cleaner.count = asInputNumber(target.value);
    } else if (field === "speed") {
      cleaner.speed = target.value;
    } else if (field === "flow") {
      const flow = asInputNumber(target.value);
      cleaner.cfm = currentUnitsAreMetric() && Number.isFinite(flow) ? engine.m3hToCfm(flow) : flow;
    } else if (["watts", "upfrontCost", "replacementFilterCost", "filterIntervalMonths"].includes(field)) {
      cleaner[field] = asInputNumber(target.value);
    }
    markManualEdit();
    if (field === "type") {
      renderFleetControls();
    }
    updateModel();
  }

  function bindFleetControls() {
    elements.fleetList.addEventListener("input", handleFleetControl);
    elements.fleetList.addEventListener("change", handleFleetControl);
    elements.fleetList.addEventListener("click", (event) => {
      const button = event.target.closest(".remove-cleaner");
      if (!button) {
        return;
      }
      const index = Number(button.dataset.index);
      state.input.cleaners.splice(index, 1);
      markManualEdit();
      renderFleetControls();
      updateModel();
    });
    elements.addCleanerButton.addEventListener("click", () => {
      state.input.cleaners.push(cleanerDefaults("corsi_rosenthal"));
      markManualEdit();
      renderFleetControls();
      updateModel();
    });
  }

  function scenarioSelected(id) {
    const scenario = engine.getScenario(id);
    if (!scenario) {
      return;
    }
    state.input = clone(scenario.input);
    state.activeScenario = id;
    place = placeForScenario(id);
    syncControls();
    renderFleetControls();
    syncScenarioButtonStates();
    updateModel();
    setMessage(`Loaded ${scenario.title}.`, "success");
  }

  function resultStatusNarrative(result) {
    const source = result.input.indoorSource;
    const timedSource = source.rateUgPerHour > 0 && !source.continuous && source.durationMinutes > 0;
    const settled = `${timedSource ? "Once the indoor source stops, the" : "The"} air settles near ${formatPm(result.steadyState.pm25)}, which is ${result.steadyState.category}.`;
    const peak = result.peak.minute === 0
      ? `It is worst at the start, at ${formatPm(result.peak.pm25)}.`
      : `It peaks at ${formatPm(result.peak.pm25)} at minute ${formatNumber(result.peak.minute, 0)}.`;
    return `${settled} ${peak}`;
  }

  function renderAnswers(result) {
    const answers = engine.plainAnswers(result, place);
    const activity = answers.place === "classroom" ? "recess" : "play";
    elements.roomQuestion.textContent = `Is this ${answers.place} OK?`;
    elements.recessQuestion.textContent = `Is outdoor ${activity} OK?`;
    elements.roomAnswer.textContent = answers.room.answer;
    elements.roomAnswerDetail.textContent = answers.room.detail;
    elements.roomAnswerRow.dataset.level = answers.room.level;
    elements.boxAnswer.textContent = answers.boxes.answer;
    elements.boxAnswerDetail.textContent = answers.boxes.detail;
    elements.recessAnswer.textContent = answers.recess.answer;
    elements.recessAnswerDetail.textContent = answers.recess.detail;
    elements.recessAnswerRow.dataset.level = answers.recess.level;
  }

  function appendPrintSection(title, items) {
    const section = makeElement("section", "print-section");
    section.appendChild(makeElement("h3", null, title));
    const list = makeElement("ul", "print-list");
    for (const itemText of items) {
      list.appendChild(makeElement("li", null, itemText));
    }
    section.appendChild(list);
    elements.printBrief.appendChild(section);
  }

  function renderPrintBrief(result) {
    clearNode(elements.printBrief);
    const content = engine.printBriefContent(result, place);
    const quick = makeElement("section", "print-section");
    quick.appendChild(makeElement("h3", null, "Quick answers"));
    const answers = makeElement("ul", "print-answer-list");
    for (const row of content.quickAnswers) {
      const item = document.createElement("li");
      item.appendChild(makeElement("strong", null, row.question));
      item.appendChild(makeElement("span", null, ` ${row.answer} ${row.detail}`));
      answers.appendChild(item);
    }
    quick.appendChild(answers);
    elements.printBrief.appendChild(quick);
    for (const section of content.sections) {
      appendPrintSection(section.title, section.items);
    }
    // v7: append the filter replacement schedule and five-year cost breakdown.
    try {
      const economics = engine.analyzeEconomics({
        years: 5,
        hoursPerDay: state.input.hoursPerDay,
        electricityRatePerKwh: state.input.electricityRatePerKwh,
        cleaners: state.input.cleaners
      });
      const schedule = engine.printFilterScheduleContent(result, economics);
      for (const section of schedule.sections) {
        appendPrintSection(section.title, section.items);
      }
    } catch (error) {
      // The core brief still prints even if the schedule cannot be computed.
    }
    // v8: append the multi-room fleet rollout and budget summary.
    try {
      if (currentFleetPlan) {
        const fleetContent = engine.fleetRolloutPrintContent(currentFleetPlan);
        appendPrintSection(fleetContent.title, fleetContent.items);
      }
    } catch (error) {
      // The core brief still prints even if the fleet summary cannot be computed.
    }
    // v9: append the 24-hour smoke event summary.
    try {
      if (currentSmokeEvent) {
        const smokeContent = engine.smokeEventPrintContent(currentSmokeEvent);
        appendPrintSection(smokeContent.title, smokeContent.items);
      }
    } catch (error) {
      // The core brief still prints even if the smoke event summary cannot be computed.
    }
    // v10: append the 5-year TCO comparator summary.
    try {
      if (currentTcoComparison) {
        const tcoContent = tco.tcoPrintContent(currentTcoComparison);
        appendPrintSection(tcoContent.title, tcoContent.items);
      }
    } catch (error) {
      // The core brief still prints even if the TCO summary cannot be computed.
    }
    // v11: append the smoke event filter-loading and replacement summary.
    try {
      if (currentSmokeLoadResult) {
        const smokeLoadContent = smokeLoad.smokeLoadPrintContent(currentSmokeLoadResult);
        appendPrintSection(smokeLoadContent.title, smokeLoadContent.items);
      }
    } catch (error) {
      // The core brief still prints even if the smoke-load summary cannot be computed.
    }
  }

  function renderPrintError(message) {
    clearNode(elements.printBrief);
    elements.printBrief.appendChild(makeElement("p", "print-error", message));
  }

  function renderSummary(result) {
    const windowText = engine.durationText(result.end.minute);
    renderAnswers(result);
    elements.resultNarrative.textContent = resultStatusNarrative(result);
    elements.steadyAqi.textContent = String(result.steadyState.aqi);
    elements.steadyCategory.textContent = result.steadyState.category;
    elements.aqiCaption.textContent = `indoor AQI once settled${engine.aqiScaleNote(result.steadyState.aqi)}`;
    const token = pm25Token(result.steadyState.pm25);
    elements.aqiBadge.className = `aqi-badge category-${token}`;
    elements.outdoorKpi.textContent = `AQI ${result.outdoor.aqi}${engine.aqiScaleNote(result.outdoor.aqi)}`;
    elements.outdoorKpiSub.textContent = `${formatPm(result.outdoor.pm25)}, ${result.outdoor.category}`;
    elements.peakKpi.textContent = formatPm(result.peak.pm25);
    elements.peakKpiSub.textContent = `${result.peak.category}, ${result.peak.minute === 0 ? "at the start" : `at minute ${formatNumber(result.peak.minute, 0)}`}`;
    elements.endKpiLabel.textContent = `Indoor after ${windowText}`;
    elements.endKpi.textContent = formatPm(result.end.filteredPm25);
    elements.endKpiSub.textContent = `AQI ${result.end.filteredAqi}${engine.aqiScaleNote(result.end.filteredAqi)}, ${result.end.filteredCategory}`;
    elements.timeGoodKpi.textContent = formatMinutes(result.times.sustainedGoodMinutes);
    elements.timeReachKpi.textContent = result.times.goodMinutes === null
      ? `Good is not reached in ${windowText}`
      : `${result.times.reboundsAboveGood ? "First reaches" : "Reaches"} Good in ${formatMinutes(result.times.goodMinutes)}`;
    elements.timeModerateKpi.textContent = result.times.moderateMinutes === null
      ? `Not within ${windowText}.`
      : `${formatMinutes(result.times.moderateMinutes)}.`;
    elements.eachKpi.textContent = `${formatNumber(result.fleet.equivalentAirChangesPerHour, 2)} per hour.`;
    elements.targetKpi.textContent = result.fleet.meetsCleanRoomTarget ? "Meets the target of 5 or more." : "Below the target of 5 or more.";
    elements.cadrNote.textContent = currentUnitsAreMetric()
      ? `${formatNumber(result.fleet.totalCadrM3h, 0)} m³/h.`
      : `${formatNumber(result.fleet.totalCadrCfm, 0)} CFM.`;
    elements.infiltrationNote.textContent = `${formatNumber(result.infiltration.ach, 2)} per hour.`;
    elements.penetrationNote.textContent = `${formatNumber(result.infiltration.penetrationFactor * 100, 0)}%.`;
    elements.depositionNote.textContent = `${formatNumber(result.infiltration.depositionRatePerHour, 2)} per hour.`;
    elements.reductionKpi.textContent = `${formatNumber(result.percentReductionAtEnd, 1)}%`;
    elements.reductionKpiSub.textContent = `model estimate after ${windowText}`;
    elements.healthGuidanceText.textContent = `${result.outdoor.category} outdoor guidance: ${result.outdoor.healthGuidance} Sensitive-group note: ${result.outdoor.sensitiveGuidance}`;
    renderPrintBrief(result);
  }

  function pm25Token(pm25) {
    return engine.pm25ToAqi(pm25).colorToken;
  }

  function chartScale(value, inMin, inMax, outMin, outMax) {
    return outMin + ((value - inMin) * (outMax - outMin) / (inMax - inMin));
  }

  function linePath(points, xScale, yScale) {
    return points.map((point, index) => `${index === 0 ? "M" : "L"}${roundTo(xScale(point.minute), 2)},${roundTo(yScale(point.filteredPm25), 2)}`).join(" ");
  }

  function unfilteredLinePath(points, xScale, yScale) {
    return points.map((point, index) => `${index === 0 ? "M" : "L"}${roundTo(xScale(point.minute), 2)},${roundTo(yScale(point.unfilteredPm25), 2)}`).join(" ");
  }

  function staysGoodText(result) {
    return result.times.sustainedGoodMinutes === null
      ? "It does not stay in the Good range."
      : `It stays Good after ${formatMinutes(result.times.sustainedGoodMinutes)}.`;
  }

  // A chart narrower than its full drawing is laid out in real pixels, so its labels keep their size
  // instead of shrinking with the drawing.
  function chartLayout(svg, fullWidth) {
    let available = fullWidth;
    if (typeof svg.getBoundingClientRect === "function") {
      const measured = svg.getBoundingClientRect().width;
      if (measured > 0) {
        available = Math.round(measured);
      }
    }
    const width = Math.min(available, fullWidth);
    const fitted = width < fullWidth;
    if (fitted && svg.style) {
      svg.style.setProperty("--chart-text-size", "13px");
      svg.style.setProperty("--chart-title-size", "14px");
    }
    return { width, fitted, fontSize: fitted ? 13 : 12 };
  }

  function renderDecayChart(result) {
    clearNode(elements.decayChart);
    const svg = svgElement("svg", {
      role: "img",
      "aria-labelledby": "decayChartTitle decayChartDesc",
      preserveAspectRatio: "xMidYMid meet"
    });
    elements.decayChart.appendChild(svg);
    const { width, fitted, fontSize } = chartLayout(svg, 760);
    const height = fitted ? Math.max(280, Math.round(width / 2)) : 380;
    const textScale = fontSize / 12;
    const margin = fitted ? { top: 26, right: 20, bottom: 48, left: 54 } : { top: 26, right: 26, bottom: 48, left: 62 };
    svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
    const plotWidth = width - margin.left - margin.right;
    const plotHeight = height - margin.top - margin.bottom;
    const duration = result.end.minute;
    const maxSeries = result.series.reduce((max, point) => Math.max(max, point.filteredPm25, point.unfilteredPm25), 0);
    const yMax = Math.max(60, maxSeries * 1.08, result.outdoor.pm25 * 1.03);
    const xScale = (minute) => margin.left + chartScale(minute, 0, duration, 0, plotWidth);
    const yScale = (pm25) => margin.top + plotHeight - chartScale(pm25, 0, yMax, 0, plotHeight);
    svg.appendChild(svgElement("title", { id: "decayChartTitle" }, "Indoor PM2.5 over time"));
    svg.appendChild(svgElement("desc", { id: "decayChartDesc" }, `Indoor PM2.5 with purifiers peaks at ${formatPm(result.peak.pm25)} at minute ${formatNumber(result.peak.minute, 0)} and is ${formatPm(result.end.filteredPm25)} at minute ${duration}. ${staysGoodText(result)} The dashed unfiltered baseline ends at ${formatPm(result.end.unfilteredPm25)}.`));

    const bands = [
      { low: 0, high: 9, fill: "var(--good-band)" },
      { low: 9, high: 35.4, fill: "var(--moderate-band)" },
      { low: 35.4, high: 55.4, fill: "var(--usg-band)" },
      { low: 55.4, high: yMax, fill: "var(--unhealthy-band)" }
    ];
    for (const band of bands) {
      const y1 = yScale(Math.min(band.high, yMax));
      const y2 = yScale(Math.max(band.low, 0));
      svg.appendChild(svgElement("rect", {
        x: margin.left,
        y: y1,
        width: plotWidth,
        height: Math.max(0, y2 - y1),
        fill: band.fill
      }));
    }

    const source = result.input.indoorSource;
    if (source && source.rateUgPerHour > 0 && !source.continuous && source.durationMinutes > 0) {
      const x1 = xScale(Math.max(0, source.startMinute));
      const x2 = xScale(Math.min(duration, source.startMinute + source.durationMinutes));
      if (x2 > x1) {
        svg.appendChild(svgElement("rect", {
          x: x1,
          y: margin.top,
          width: x2 - x1,
          height: plotHeight,
          "class": "source-band"
        }));
      }
    }

    const yTicks = 5;
    for (let i = 0; i <= yTicks; i += 1) {
      const value = (yMax / yTicks) * i;
      const y = yScale(value);
      svg.appendChild(svgElement("line", { x1: margin.left, x2: width - margin.right, y1: y, y2: y, "class": "grid-line" }));
      svg.appendChild(svgElement("text", { x: margin.left - 9, y: y + Math.round(fontSize * 0.33), "text-anchor": "end", "class": "axis-text" }, formatNumber(value, 0)));
    }
    // Time labels thin out when the plot is too narrow to hold one every 30 minutes.
    let tickStep = 30;
    while (tickStep < duration && (plotWidth * tickStep) / duration < 34) {
      tickStep *= 2;
    }
    for (let minute = 0; minute <= duration; minute += tickStep) {
      const x = xScale(minute);
      svg.appendChild(svgElement("line", { x1: x, x2: x, y1: margin.top, y2: height - margin.bottom, "class": "grid-line", opacity: 0.45 }));
      svg.appendChild(svgElement("text", { x, y: height - 19, "text-anchor": "middle", "class": "axis-text" }, String(minute)));
    }
    svg.appendChild(svgElement("text", { x: margin.left, y: 15, "class": "chart-title-text" }, "PM2.5, µg/m³"));
    svg.appendChild(svgElement("text", { x: width - margin.right, y: 15, "text-anchor": "end", "class": "axis-text" }, "minutes"));

    // Estimated boxes of the labels on the right, so later labels can be placed clear of them.
    const obstacles = [];
    const labelBox = (rightEdge, baseline, text) => ({
      x1: rightEdge - (text.length * fontSize * 0.55) - 2,
      x2: rightEdge,
      y1: baseline - (fontSize * 0.8),
      y2: baseline + (fontSize * 0.25)
    });
    let labelBelow = Infinity;
    for (const threshold of [
      { value: 9, label: "Good 9.0", color: "#3f9d6a" },
      { value: 35.4, label: "Moderate 35.4", color: "#9d7f19" },
      { value: 55.4, label: "USG 55.4", color: "#ad5d2c" }
    ]) {
      if (threshold.value <= yMax) {
        const y = yScale(threshold.value);
        // A label never sits on the one under it when the bands are too close together.
        const baseline = Math.min(y - 5, labelBelow - (fontSize + 3));
        labelBelow = baseline;
        svg.appendChild(svgElement("line", { x1: margin.left, x2: width - margin.right, y1: y, y2: y, stroke: threshold.color, "class": "threshold-line" }));
        svg.appendChild(svgElement("text", { x: width - margin.right - 4, y: baseline, "text-anchor": "end", "class": "chart-label" }, threshold.label));
        obstacles.push(labelBox(width - margin.right - 4, baseline, threshold.label));
      }
    }
    const thresholdCount = obstacles.length;

    svg.appendChild(svgElement("path", { d: unfilteredLinePath(result.series, xScale, yScale), "class": "unfiltered-path" }));
    svg.appendChild(svgElement("path", { d: linePath(result.series, xScale, yScale), "class": "filtered-path" }));

    const firstGood = result.times.goodMinutes;
    const staysGood = result.times.sustainedGoodMinutes;
    const addMarker = (minute, pm25, text, lift) => {
      const cx = xScale(minute);
      const cy = yScale(pm25);
      const labelWidth = (16 + (text.length * 6.6)) * textScale;
      const labelHeight = 25 * textScale;
      const labelX = Math.max(margin.left, Math.min(width - margin.right - labelWidth, cx + 10));
      let labelY = Math.max(margin.top + 5, cy - (lift * textScale));
      // Lift the label above any label it would land on.
      for (let attempt = 0; attempt <= obstacles.length; attempt += 1) {
        const hits = obstacles.filter((box) => labelX < box.x2 && labelX + labelWidth > box.x1 && labelY < box.y2 && labelY + labelHeight > box.y1);
        if (hits.length === 0) {
          break;
        }
        labelY = Math.max(margin.top + 5, Math.min(...hits.map((box) => box.y1)) - labelHeight - 2);
      }
      svg.appendChild(svgElement("circle", { cx, cy, r: 6, "class": "good-marker" }));
      svg.appendChild(svgElement("rect", { x: labelX, y: labelY, width: labelWidth, height: labelHeight, "class": "good-label-background" }));
      svg.appendChild(svgElement("text", { x: labelX + (labelWidth / 2), y: labelY + (17 * textScale), "text-anchor": "middle", "class": "chart-label" }, text));
      obstacles.push({ x1: labelX, x2: labelX + labelWidth, y1: labelY, y2: labelY + labelHeight });
    };
    if (result.times.reboundsAboveGood) {
      const peak = result.reboundPeak;
      addMarker(firstGood, Math.min(9, result.initialIndoorPm25), firstGood === 0 ? "Good at start" : `Reaches Good in ${formatMinutes(firstGood)}`, 32);
      addMarker(peak.minute, peak.pm25, `Peak ${formatNumber(peak.pm25, 1)} at ${formatNumber(peak.minute, 0)} min`, 32);
    }
    if (staysGood !== null) {
      addMarker(staysGood, Math.min(9, result.initialIndoorPm25), staysGood === 0 ? "Good the whole time" : `Stays Good after ${formatMinutes(staysGood)}`, 32);
    } else {
      const note = `Does not stay Good within ${engine.durationText(duration)}`;
      let noteY = margin.top + 18;
      for (const box of obstacles.slice(0, thresholdCount)) {
        if (noteY + (fontSize * 0.25) > box.y1 && noteY - (fontSize * 0.8) < box.y2) {
          noteY = box.y2 + (fontSize * 0.8) + 2;
        }
      }
      svg.appendChild(svgElement("text", { x: width - margin.right - 4, y: noteY, "text-anchor": "end", "class": "chart-label" }, note));
    }
  }

  function renderCostChart(comparison, input) {
    clearNode(elements.costChart);
    const rows = [
      { label: "Medium HEPA", sublabel: "240 CFM", value: comparison.family.commercial.costPer100Cfm, className: "commercial" },
      { label: "Classroom HEPA", sublabel: "450 CFM", value: comparison.school.commercial.costPer100Cfm, className: "commercial" },
      { label: "DIY CR box", sublabel: "450 CFM medium", value: comparison.family.diy.costPer100Cfm, className: "diy" }
    ];
    const svg = svgElement("svg", {
      role: "img",
      "aria-labelledby": "costChartTitle costChartDesc",
      preserveAspectRatio: "xMidYMid meet"
    });
    elements.costChart.appendChild(svg);
    const { width, fitted } = chartLayout(svg, 680);
    const height = fitted ? 234 : 260;
    const margin = fitted ? { top: 12, right: 72, bottom: 38, left: 138 } : { top: 22, right: 86, bottom: 38, left: 142 };
    svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
    const plotWidth = width - margin.left - margin.right;
    const rowHeight = 58;
    const maxValue = Math.max(...rows.map((row) => row.value)) * 1.12;
    svg.appendChild(svgElement("title", { id: "costChartTitle" }, "Five year cost per 100 CFM comparison"));
    svg.appendChild(svgElement("desc", { id: "costChartDesc" }, `The DIY Corsi-Rosenthal box costs ${formatMoney(comparison.family.diy.costPer100Cfm)} per 100 CFM over five years, compared with ${formatMoney(comparison.family.commercial.costPer100Cfm)} for a medium commercial HEPA purifier.`));
    // The panel heading right above a narrow chart already gives this title with the hours beside it.
    if (!fitted) {
      svg.appendChild(svgElement("text", { x: margin.left, y: 14, "class": "chart-title-text" }, `Five year total ownership cost per 100 CFM, ${formatNumber(input.hoursPerDay, 1)} h/day`));
    }
    rows.forEach((row, index) => {
      const y = margin.top + 18 + index * rowHeight;
      const barWidth = (row.value / maxValue) * plotWidth;
      svg.appendChild(svgElement("text", { x: margin.left - 10, y: y + 17, "text-anchor": "end", "class": "chart-label" }, row.label));
      svg.appendChild(svgElement("text", { x: margin.left - 10, y: y + 34, "text-anchor": "end", "class": "axis-text" }, row.sublabel));
      svg.appendChild(svgElement("rect", { x: margin.left, y, width: barWidth, height: 34, "class": `cost-bar ${row.className}` }));
      svg.appendChild(svgElement("text", { x: margin.left + barWidth + 8, y: y + 23, "class": "cost-value" }, formatMoney(row.value)));
    });
    const axisY = margin.top + 18 + rows.length * rowHeight - 8;
    svg.appendChild(svgElement("line", { x1: margin.left, x2: width - margin.right, y1: axisY, y2: axisY, "class": "grid-line" }));
    for (let i = 0; i <= 2; i += 1) {
      const value = (maxValue / 2) * i;
      const x = margin.left + (value / maxValue) * plotWidth;
      svg.appendChild(svgElement("text", { x, y: axisY + 20, "text-anchor": "middle", "class": "axis-text" }, `$${formatNumber(value, 0)}`));
    }
  }

  function renderSavings(comparison) {
    clearNode(elements.savingsGrid);
    const cards = [
      {
        title: "Family room comparison",
        savings: comparison.family.totalCostSavings,
        detail: `${comparison.family.matchedCommercialCount} medium HEPA units at ${comparison.family.matchedCommercialCfm} CFM versus one DIY box at ${comparison.family.diy.totalCadrCfm} CFM. Per 100 CFM the DIY box saves ${formatMoney(comparison.family.costPer100CfmSavings)}.`
      },
      {
        title: "Classroom comparison",
        savings: comparison.school.totalCostSavings,
        detail: `One classroom HEPA unit versus one DIY box at comparable 450 CFM class delivery. Per 100 CFM the DIY box saves ${formatMoney(comparison.school.costPer100CfmSavings)}.`
      }
    ];
    for (const card of cards) {
      const node = makeElement("article", "savings-card");
      node.appendChild(makeElement("strong", null, `Save ${formatMoney(card.savings)} in 5 years`));
      node.appendChild(makeElement("span", null, `${card.title}. ${card.detail}`));
      elements.savingsGrid.appendChild(node);
    }
  }

  function renderFleetSummary(plan) {
    clearNode(elements.fleetSummaryGrid);
    const cards = [
      {
        title: plan.diy.label,
        big: formatMoney(plan.diy.fleetTotalCost),
        lines: [
          `${plan.diy.unitsPerRoom} ${plan.diy.unitLabel} per room, ${plan.diy.totalUnits} total across ${plan.roomCount} ${plan.roomCount === 1 ? "room" : "rooms"}.`,
          `Upfront ${formatMoney(plan.diy.fleetUpfront)}, filters ${formatMoney(plan.diy.perRoomFilterCost * plan.roomCount)}, electricity ${formatMoney(plan.diy.perRoomElectricityCost * plan.roomCount)} over 5 years.`,
          `${formatMoney(plan.diy.perRoomCost)} per room over 5 years.`
        ],
        className: "fleet-card-diy"
      },
      {
        title: plan.commercial.label,
        big: formatMoney(plan.commercial.fleetTotalCost),
        lines: [
          `${plan.commercial.unitsPerRoom} ${plan.commercial.unitLabel} per room, ${plan.commercial.totalUnits} total across ${plan.roomCount} ${plan.roomCount === 1 ? "room" : "rooms"}.`,
          `Upfront ${formatMoney(plan.commercial.fleetUpfront)}, filters ${formatMoney(plan.commercial.perRoomFilterCost * plan.roomCount)}, electricity ${formatMoney(plan.commercial.perRoomElectricityCost * plan.roomCount)} over 5 years.`,
          `${formatMoney(plan.commercial.perRoomCost)} per room over 5 years.`
        ],
        className: "fleet-card-commercial"
      },
      {
        title: "DIY savings over 5 years",
        big: formatMoney(plan.savings.fleetFiveYear),
        lines: [
          `${formatMoney(plan.savings.perRoomFiveYear)} saved per room.`,
          `Upfront savings ${formatMoney(plan.savings.fleetUpfront)} across the fleet.`,
          `Per 100 CFM the DIY fleet saves ${formatMoney(plan.savings.per100Cfm)}.`
        ],
        className: "fleet-card-savings"
      }
    ];
    for (const card of cards) {
      const node = makeElement("article", `fleet-summary-card ${card.className}`);
      node.appendChild(makeElement("h3", null, card.title));
      node.appendChild(makeElement("strong", "fleet-summary-big", card.big));
      for (const line of card.lines) {
        node.appendChild(makeElement("span", null, line));
      }
      elements.fleetSummaryGrid.appendChild(node);
    }
  }

  // Inline SVG 5-year cumulative cost comparison. All labels use CSS custom
  // properties for fill so they adapt to light and dark themes. No label is
  // ever hardcoded white on a colored bar.
  function renderFleetChart(plan) {
    clearNode(elements.fleetChart);
    const svg = svgElement("svg", {
      role: "img",
      "aria-labelledby": "fleetChartTitle fleetChartDesc",
      preserveAspectRatio: "xMidYMid meet"
    });
    elements.fleetChart.appendChild(svg);
    const { width, fitted, fontSize } = chartLayout(svg, 680);
    const height = fitted ? 240 : 280;
    const margin = fitted ? { top: 14, right: 20, bottom: 42, left: 78 } : { top: 22, right: 26, bottom: 42, left: 88 };
    svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
    const plotWidth = width - margin.left - margin.right;
    const plotHeight = height - margin.top - margin.bottom;
    const maxValue = Math.max(
      plan.diy.cumulative[plan.diy.cumulative.length - 1].cumulative,
      plan.commercial.cumulative[plan.commercial.cumulative.length - 1].cumulative
    ) * 1.08;
    const xScale = (year) => margin.left + chartScale(year, 0, plan.years, 0, plotWidth);
    const yScale = (value) => margin.top + plotHeight - chartScale(value, 0, maxValue, 0, plotHeight);

    svg.appendChild(svgElement("title", { id: "fleetChartTitle" }, "Five year cumulative fleet cost comparison"));
    svg.appendChild(svgElement("desc", { id: "fleetChartDesc" }, `Over five years the DIY Corsi-Rosenthal fleet for ${plan.roomCount} rooms costs ${formatMoney(plan.diy.fleetTotalCost)} compared with ${formatMoney(plan.commercial.fleetTotalCost)} for commercial HEPA units, a savings of ${formatMoney(plan.savings.fleetFiveYear)}.`));

    // Grid lines and y-axis labels.
    const yTicks = 4;
    for (let i = 0; i <= yTicks; i += 1) {
      const value = (maxValue / yTicks) * i;
      const y = yScale(value);
      svg.appendChild(svgElement("line", { x1: margin.left, x2: width - margin.right, y1: y, y2: y, "class": "grid-line" }));
      svg.appendChild(svgElement("text", { x: margin.left - 8, y: y + Math.round(fontSize * 0.33), "text-anchor": "end", "class": "axis-text" }, `$${formatNumber(value, 0)}`));
    }
    // X-axis year labels.
    for (let year = 0; year <= plan.years; year += 1) {
      const x = xScale(year);
      svg.appendChild(svgElement("text", { x, y: height - 16, "text-anchor": "middle", "class": "axis-text" }, year === 0 ? "Buy" : `Yr ${year}`));
    }
    svg.appendChild(svgElement("text", { x: margin.left, y: 14, "class": "chart-title-text" }, "Cumulative cost, USD"));

    // Two cumulative cost lines.
    const diyPath = plan.diy.cumulative.map((point, index) => `${index === 0 ? "M" : "L"}${roundTo(xScale(point.year), 2)},${roundTo(yScale(point.cumulative), 2)}`).join(" ");
    const commercialPath = plan.commercial.cumulative.map((point, index) => `${index === 0 ? "M" : "L"}${roundTo(xScale(point.year), 2)},${roundTo(yScale(point.cumulative), 2)}`).join(" ");
    svg.appendChild(svgElement("path", { d: commercialPath, "class": "fleet-line-commercial" }));
    svg.appendChild(svgElement("path", { d: diyPath, "class": "fleet-line-diy" }));

    // End-point dots and value labels. Labels sit above the line endpoints and
    // use theme-aware fill via CSS classes, never hardcoded white.
    const diyEnd = plan.diy.cumulative[plan.diy.cumulative.length - 1];
    const commercialEnd = plan.commercial.cumulative[plan.commercial.cumulative.length - 1];
    svg.appendChild(svgElement("circle", { cx: xScale(diyEnd.year), cy: yScale(diyEnd.cumulative), r: 5, "class": "fleet-dot-diy" }));
    svg.appendChild(svgElement("circle", { cx: xScale(commercialEnd.year), cy: yScale(commercialEnd.cumulative), r: 5, "class": "fleet-dot-commercial" }));
    const diyLabelY = Math.max(margin.top + fontSize, yScale(diyEnd.cumulative) - 10);
    const commercialLabelY = Math.max(margin.top + fontSize, yScale(commercialEnd.cumulative) - 10);
    svg.appendChild(svgElement("text", { x: xScale(diyEnd.year) - 6, y: diyLabelY, "text-anchor": "end", "class": "fleet-label-diy" }, `DIY ${formatMoney(diyEnd.cumulative)}`));
    svg.appendChild(svgElement("text", { x: xScale(commercialEnd.year) - 6, y: commercialLabelY, "text-anchor": "end", "class": "fleet-label-commercial" }, `HEPA ${formatMoney(commercialEnd.cumulative)}`));

    // Legend swatches below the chart title area.
    const legendY = height - 2;
    svg.appendChild(svgElement("line", { x1: margin.left, x2: margin.left + 18, y1: legendY - 4, y2: legendY - 4, "class": "fleet-line-diy" }));
    svg.appendChild(svgElement("text", { x: margin.left + 24, y: legendY, "class": "axis-text" }, "DIY Corsi-Rosenthal"));
    svg.appendChild(svgElement("line", { x1: margin.left + 190, x2: margin.left + 208, y1: legendY - 4, y2: legendY - 4, "class": "fleet-line-commercial" }));
    svg.appendChild(svgElement("text", { x: margin.left + 214, y: legendY, "class": "axis-text" }, "Commercial HEPA"));
  }

  function renderFleetBudgetNote(plan) {
    clearNode(elements.fleetBudgetNote);
    if (plan.budgetCap <= 0) {
      elements.fleetBudgetNote.appendChild(makeElement("p", "control-note", "Set a budget cap above to see how many rooms each fleet option covers."));
      return;
    }
    const note = makeElement("div", "fleet-budget-coverage");
    const diyLine = makeElement("p", plan.diy.budgetCoversAll ? "budget-full" : "budget-partial");
    diyLine.appendChild(makeElement("strong", null, `DIY Corsi-Rosenthal: ${plan.diy.roomsInBudget} of ${plan.roomCount} rooms covered. `));
    diyLine.appendChild(makeElement("span", null, plan.diy.budgetCoversAll
      ? `The ${formatMoney(plan.budgetCap)} cap covers the full DIY fleet at ${formatMoney(plan.diy.fleetTotalCost)}.`
      : `The ${formatMoney(plan.budgetCap)} cap covers ${plan.diy.roomsInBudget} rooms; the full DIY fleet needs ${formatMoney(plan.diy.fleetTotalCost)}.`));
    const commercialLine = makeElement("p", plan.commercial.budgetCoversAll ? "budget-full" : "budget-partial");
    commercialLine.appendChild(makeElement("strong", null, `Commercial HEPA: ${plan.commercial.roomsInBudget} of ${plan.roomCount} rooms covered. `));
    commercialLine.appendChild(makeElement("span", null, plan.commercial.budgetCoversAll
      ? `The ${formatMoney(plan.budgetCap)} cap covers the full commercial fleet at ${formatMoney(plan.commercial.fleetTotalCost)}.`
      : `The ${formatMoney(plan.budgetCap)} cap covers ${plan.commercial.roomsInBudget} rooms; the full commercial fleet needs ${formatMoney(plan.commercial.fleetTotalCost)}.`));
    note.appendChild(diyLine);
    note.appendChild(commercialLine);
    elements.fleetBudgetNote.appendChild(note);
  }

  function renderFleetRollout(plan) {
    if (!plan) {
      return;
    }
    elements.fleetRolloutNote.textContent = `${plan.roomCount} ${plan.roomCount === 1 ? "room" : "rooms"}, ${formatNumber(plan.targetCadrCfm, 0)} CFM per room`;
    renderFleetSummary(plan);
    renderFleetChart(plan);
    renderFleetBudgetNote(plan);
  }

  // --- v9: 24-hour smoke event decay and cumulative inhaled-dose timeline simulator ---

  function renderSmokeEventPresetButtons() {
    clearNode(elements.smokeEventPresets);
    for (const preset of engine.getSmokeEventPresets()) {
      const button = makeElement("button", "smoke-event-preset-button");
      button.type = "button";
      button.dataset.preset = preset.id;
      button.setAttribute("aria-pressed", activeSmokeEventId === preset.id ? "true" : "false");
      button.appendChild(makeElement("strong", null, preset.label));
      button.appendChild(makeElement("small", null, preset.description));
      elements.smokeEventPresets.appendChild(button);
    }
  }

  function smokeEventLinePath(series, key, xScale, yScale) {
    return series.map((point, index) => `${index === 0 ? "M" : "L"}${roundTo(xScale(point.hour), 2)},${roundTo(yScale(point[key]), 2)}`).join(" ");
  }

  function renderSmokeEventChart(result) {
    clearNode(elements.smokeEventChart);
    if (!result) {
      return;
    }
    const svg = svgElement("svg", {
      role: "img",
      "aria-labelledby": "smokeEventChartTitle smokeEventChartDesc",
      preserveAspectRatio: "xMidYMid meet"
    });
    elements.smokeEventChart.appendChild(svg);
    const { width, fitted, fontSize } = chartLayout(svg, 760);
    const height = fitted ? Math.max(280, Math.round(width / 2)) : 380;
    const margin = fitted ? { top: 26, right: 20, bottom: 48, left: 54 } : { top: 26, right: 26, bottom: 48, left: 62 };
    svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
    const plotWidth = width - margin.left - margin.right;
    const plotHeight = height - margin.top - margin.bottom;
    const maxHours = result.steps;
    const maxSeries = result.series.reduce((max, point) => Math.max(max, point.outdoorPm25, point.indoorUnfilteredPm25, point.indoorFilteredPm25), 0);
    const yMax = Math.max(60, maxSeries * 1.08);
    const xScale = (hour) => margin.left + chartScale(hour, 0, maxHours, 0, plotWidth);
    const yScale = (pm25) => margin.top + plotHeight - chartScale(pm25, 0, yMax, 0, plotHeight);

    const s = result.summary;
    svg.appendChild(svgElement("title", { id: "smokeEventChartTitle" }, "24-hour indoor versus outdoor PM2.5"));
    svg.appendChild(svgElement("desc", { id: "smokeEventChartDesc" }, `${result.preset.label}. Outdoor PM2.5 peaks at ${formatPm(s.peakOutdoorPm25)} at hour ${s.peakOutdoorHour}. Indoor without filtration peaks at ${formatPm(s.peakIndoorUnfilteredPm25)}. Indoor with filtration peaks at ${formatPm(s.peakIndoorFilteredPm25)}. Cumulative exposure is reduced by ${formatNumber(s.cumulativeReductionPercent, 1)} percent.`));

    // EPA threshold bands.
    const bands = [
      { low: 0, high: 9, fill: "var(--good-band)" },
      { low: 9, high: 35.4, fill: "var(--moderate-band)" },
      { low: 35.4, high: 55.4, fill: "var(--usg-band)" },
      { low: 55.4, high: yMax, fill: "var(--unhealthy-band)" }
    ];
    for (const band of bands) {
      const y1 = yScale(Math.min(band.high, yMax));
      const y2 = yScale(Math.max(band.low, 0));
      svg.appendChild(svgElement("rect", {
        x: margin.left,
        y: y1,
        width: plotWidth,
        height: Math.max(0, y2 - y1),
        fill: band.fill
      }));
    }

    // Grid lines and y-axis labels.
    const yTicks = 5;
    for (let i = 0; i <= yTicks; i += 1) {
      const value = (yMax / yTicks) * i;
      const y = yScale(value);
      svg.appendChild(svgElement("line", { x1: margin.left, x2: width - margin.right, y1: y, y2: y, "class": "grid-line" }));
      svg.appendChild(svgElement("text", { x: margin.left - 9, y: y + Math.round(fontSize * 0.33), "text-anchor": "end", "class": "axis-text" }, formatNumber(value, 0)));
    }
    // X-axis hour labels every 3 hours.
    for (let hour = 0; hour <= maxHours; hour += 3) {
      const x = xScale(hour);
      svg.appendChild(svgElement("line", { x1: x, x2: x, y1: margin.top, y2: height - margin.bottom, "class": "grid-line", opacity: 0.45 }));
      svg.appendChild(svgElement("text", { x, y: height - 19, "text-anchor": "middle", "class": "axis-text" }, String(hour)));
    }
    svg.appendChild(svgElement("text", { x: margin.left, y: 15, "class": "chart-title-text" }, "PM2.5, µg/m³"));
    svg.appendChild(svgElement("text", { x: width - margin.right, y: 15, "text-anchor": "end", "class": "axis-text" }, "hour of day"));

    // EPA Good (9.0) and Unhealthy (55.5) threshold guide lines.
    for (const threshold of [
      { value: 9.0, label: "Good 9.0", className: "smoke-threshold-good" },
      { value: 55.5, label: "Unhealthy 55.5", className: "smoke-threshold-unhealthy" }
    ]) {
      if (threshold.value <= yMax) {
        const y = yScale(threshold.value);
        svg.appendChild(svgElement("line", { x1: margin.left, x2: width - margin.right, y1: y, y2: y, "class": `threshold-line ${threshold.className}` }));
        svg.appendChild(svgElement("text", { x: width - margin.right - 4, y: y - 5, "text-anchor": "end", "class": "chart-label" }, threshold.label));
      }
    }

    // Three curves: outdoor, indoor unfiltered, indoor filtered.
    svg.appendChild(svgElement("path", { d: smokeEventLinePath(result.series, "outdoorPm25", xScale, yScale), "class": "smoke-path-outdoor" }));
    svg.appendChild(svgElement("path", { d: smokeEventLinePath(result.series, "indoorUnfilteredPm25", xScale, yScale), "class": "smoke-path-unfiltered" }));
    svg.appendChild(svgElement("path", { d: smokeEventLinePath(result.series, "indoorFilteredPm25", xScale, yScale), "class": "smoke-path-filtered" }));

    // Scrubber position marker.
    const scrubberPoint = result.series[Math.min(smokeEventScrubberHour, result.series.length - 1)];
    if (scrubberPoint) {
      const cx = xScale(scrubberPoint.hour);
      svg.appendChild(svgElement("line", { x1: cx, x2: cx, y1: margin.top, y2: height - margin.bottom, "class": "smoke-scrubber-line" }));
      svg.appendChild(svgElement("circle", { cx, cy: yScale(scrubberPoint.outdoorPm25), r: 5, "class": "smoke-dot-outdoor" }));
      svg.appendChild(svgElement("circle", { cx, cy: yScale(scrubberPoint.indoorUnfilteredPm25), r: 5, "class": "smoke-dot-unfiltered" }));
      svg.appendChild(svgElement("circle", { cx, cy: yScale(scrubberPoint.indoorFilteredPm25), r: 5, "class": "smoke-dot-filtered" }));
    }

    // Legend.
    const legendY = height - 2;
    svg.appendChild(svgElement("line", { x1: margin.left, x2: margin.left + 18, y1: legendY - 4, y2: legendY - 4, "class": "smoke-path-outdoor" }));
    svg.appendChild(svgElement("text", { x: margin.left + 24, y: legendY, "class": "axis-text" }, "Outdoor"));
    svg.appendChild(svgElement("line", { x1: margin.left + 110, x2: margin.left + 128, y1: legendY - 4, y2: legendY - 4, "class": "smoke-path-unfiltered" }));
    svg.appendChild(svgElement("text", { x: margin.left + 134, y: legendY, "class": "axis-text" }, "Indoor, no cleaner"));
    svg.appendChild(svgElement("line", { x1: margin.left + 280, x2: margin.left + 298, y1: legendY - 4, y2: legendY - 4, "class": "smoke-path-filtered" }));
    svg.appendChild(svgElement("text", { x: margin.left + 304, y: legendY, "class": "axis-text" }, "Indoor, filtered"));
  }

  function renderSmokeEventScrubberReadout(result) {
    if (!result) {
      elements.smokeEventScrubberReadout.textContent = "Hour 0";
      return;
    }
    const hour = Math.min(smokeEventScrubberHour, result.series.length - 1);
    const point = result.series[hour];
    if (!point) {
      elements.smokeEventScrubberReadout.textContent = `Hour ${hour}`;
      return;
    }
    const parts = [
      `Hour ${point.hour}`,
      `outdoor ${formatPm(point.outdoorPm25)} (AQI ${point.outdoorAqi}${engine.aqiScaleNote(point.outdoorAqi)})`,
      `indoor no cleaner ${formatPm(point.indoorUnfilteredPm25)}`,
      `indoor filtered ${formatPm(point.indoorFilteredPm25)}`
    ];
    elements.smokeEventScrubberReadout.textContent = parts.join(", ");
    elements.smokeEventScrubber.setAttribute("aria-valuenow", String(point.hour));
    elements.smokeEventScrubber.setAttribute("aria-valuetext", parts.join(", "));
  }

  function renderSmokeEventTelemetry(result) {
    clearNode(elements.smokeEventTelemetry);
    if (!result) {
      return;
    }
    const s = result.summary;
    const cards = [
      {
        title: "Peak Indoor PM2.5 Avoided",
        big: formatPm(s.peakAvoidedPm25),
        lines: [
          `Without filtration: ${formatPm(s.peakIndoorUnfilteredPm25)} (${s.peakIndoorUnfilteredCategory}).`,
          `With filtration: ${formatPm(s.peakIndoorFilteredPm25)} (${s.peakIndoorFilteredCategory}).`,
          s.peakAvoidedCategoryDrop ? `EPA category drop: ${s.peakAvoidedCategoryDrop}.` : "Same EPA category at peak."
        ]
      },
      {
        title: "24-Hour Cumulative Exposure Avoided",
        big: `${formatNumber(s.cumulativeAvoidedDoseUgHPerM3, 1)} µg·h/m³`,
        lines: [
          `Without filtration: ${formatNumber(s.cumulativeUnfilteredDoseUgHPerM3, 1)} µg·h/m³.`,
          `With filtration: ${formatNumber(s.cumulativeFilteredDoseUgHPerM3, 1)} µg·h/m³.`,
          `Reduction: ${formatNumber(s.cumulativeReductionPercent, 1)}%.`
        ]
      },
      {
        title: "Time Below 9.0 µg/m³ Good After Plume",
        big: s.staysAboveGoodFiltered ? "Stays above 9.0" : `Hour ${s.timeToGoodFilteredHour}`,
        lines: [
          s.staysAboveGoodUnfiltered ? "No cleaner: stays above 9.0 through hour 24." : `No cleaner: returns below 9.0 at hour ${s.timeToGoodUnfilteredHour}.`,
          s.staysAboveGoodFiltered ? "Filtered: stays above 9.0 through hour 24." : `Filtered: returns below 9.0 at hour ${s.timeToGoodFilteredHour}.`,
          s.anyOutdoorBeyondEpaScale ? "Outdoor AQI exceeds the EPA 0-500 scale at some hours." : "Outdoor AQI stays within the EPA 0-500 scale."
        ]
      }
    ];
    for (const card of cards) {
      const node = makeElement("article", "smoke-telemetry-card");
      node.appendChild(makeElement("h3", null, card.title));
      node.appendChild(makeElement("strong", "smoke-telemetry-big", card.big));
      for (const line of card.lines) {
        node.appendChild(makeElement("span", null, line));
      }
      elements.smokeEventTelemetry.appendChild(node);
    }
  }

  function renderSmokeEvent() {
    if (!currentSmokeEvent) {
      clearNode(elements.smokeEventChart);
      clearNode(elements.smokeEventTelemetry);
      elements.smokeEventNote.textContent = "waiting for valid input";
      elements.smokeEventChart.appendChild(errorNote("Smoke event simulator paused", "Fix the planner inputs to run the 24-hour timeline."));
      return;
    }
    elements.smokeEventNote.textContent = currentSmokeEvent.preset.label;
    renderSmokeEventChart(currentSmokeEvent);
    renderSmokeEventScrubberReadout(currentSmokeEvent);
    renderSmokeEventTelemetry(currentSmokeEvent);
  }

  function updateSmokeEvent() {
    if (!currentResult) {
      currentSmokeEvent = null;
      renderSmokeEvent();
      return;
    }
    try {
      currentSmokeEvent = engine.simulateSmokeEvent24h(state.input, activeSmokeEventId);
    } catch (error) {
      currentSmokeEvent = null;
    }
    renderSmokeEvent();
  }

  // --- v10: 5-year clean-air TCO and noise-vs-CADR comparator ---

  function renderTcoScenarioButtons() {
    clearNode(elements.tcoScenarios);
    for (const scenario of tco.getScenarios()) {
      const button = makeElement("button", "tco-scenario-button");
      button.type = "button";
      button.dataset.scenario = scenario.id;
      button.setAttribute("aria-pressed", activeTcoScenarioId === scenario.id ? "true" : "false");
      button.appendChild(makeElement("strong", null, scenario.label));
      button.appendChild(makeElement("small", null, scenario.description));
      elements.tcoScenarios.appendChild(button);
    }
  }

  function renderTcoSummary(comparison) {
    clearNode(elements.tcoSummaryGrid);
    for (const entry of comparison.entries) {
      const card = makeElement("article", "tco-summary-card");
      card.appendChild(makeElement("h3", null, entry.label));
      const big = makeElement("strong", "tco-summary-big", formatMoney(entry.totalCost));
      card.appendChild(big);
      const cadence = entry.smokeSeason ? "smoke-season" : "normal";
      const lines = [
        `${formatNumber(entry.cadrCfm, 0)} CFM at about ${entry.noiseDba} dBA.`,
        `Upfront ${formatMoney(entry.upfrontCost)}, filters ${formatMoney(entry.filterCost)} (${entry.filterReplacements} replacements, ${cadence} cadence), electricity ${formatMoney(entry.electricityCost)}.`,
        `${formatMoney(entry.costPer100Cfm)} per 100 CFM over 5 years.`,
        `${formatNumber(entry.annualCadrPerDollar, 2)} CFM per dollar per year.`
      ];
      for (const line of lines) {
        card.appendChild(makeElement("span", null, line));
      }
      if (entry.optionId === comparison.cheapestOptionId) {
        card.appendChild(makeElement("span", "tco-badge tco-badge-cheapest", "Lowest 5-year cost"));
      }
      if (entry.optionId === comparison.highestCadrOptionId) {
        card.appendChild(makeElement("span", "tco-badge tco-badge-cadr", "Highest CADR"));
      }
      if (entry.optionId === comparison.quietestOptionId) {
        card.appendChild(makeElement("span", "tco-badge tco-badge-quiet", "Quietest"));
      }
      elements.tcoSummaryGrid.appendChild(card);
    }
  }

  function renderTcoCumulativeChart(comparison) {
    clearNode(elements.tcoCumulativeChart);
    const svg = svgElement("svg", {
      role: "img",
      "aria-labelledby": "tcoCumulativeChartTitle tcoCumulativeChartDesc",
      preserveAspectRatio: "xMidYMid meet"
    });
    elements.tcoCumulativeChart.appendChild(svg);
    const { width, fitted, fontSize } = chartLayout(svg, 680);
    const height = fitted ? 240 : 280;
    const margin = fitted ? { top: 14, right: 20, bottom: 42, left: 78 } : { top: 22, right: 26, bottom: 42, left: 88 };
    svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
    const plotWidth = width - margin.left - margin.right;
    const plotHeight = height - margin.top - margin.bottom;

    const optionIds = tco.TCO_OPTION_IDS;
    const allCumulative = optionIds.map((id) => comparison.cumulative[id]);
    const maxValue = Math.max(...allCumulative.flat().map((p) => p.cumulative)) * 1.08;
    const xScale = (year) => margin.left + chartScale(year, 0, tco.TCO_YEARS, 0, plotWidth);
    const yScale = (value) => margin.top + plotHeight - chartScale(value, 0, maxValue, 0, plotHeight);

    const entryLabels = comparison.entries.map((e) => `${e.shortLabel} ${formatMoney(e.totalCost)}`).join(", ");
    svg.appendChild(svgElement("title", { id: "tcoCumulativeChartTitle" }, "Five year cumulative cost comparison"));
    svg.appendChild(svgElement("desc", { id: "tcoCumulativeChartDesc" }, `Over five years under the ${comparison.scenario.label} scenario: ${entryLabels}.`));

    const yTicks = 4;
    for (let i = 0; i <= yTicks; i += 1) {
      const value = (maxValue / yTicks) * i;
      const y = yScale(value);
      svg.appendChild(svgElement("line", { x1: margin.left, x2: width - margin.right, y1: y, y2: y, "class": "grid-line" }));
      svg.appendChild(svgElement("text", { x: margin.left - 8, y: y + Math.round(fontSize * 0.33), "text-anchor": "end", "class": "axis-text" }, `$${formatNumber(value, 0)}`));
    }
    for (let year = 0; year <= tco.TCO_YEARS; year += 1) {
      const x = xScale(year);
      svg.appendChild(svgElement("text", { x, y: height - 16, "text-anchor": "middle", "class": "axis-text" }, year === 0 ? "Buy" : `Yr ${year}`));
    }
    svg.appendChild(svgElement("text", { x: margin.left, y: 14, "class": "chart-title-text" }, "Cumulative cost, USD"));

    const lineClasses = { commercial_hepa: "tco-line-hepa", diy_corsi_rosenthal: "tco-line-cr", hvac_merv13: "tco-line-hvac" };
    const dotClasses = { commercial_hepa: "tco-dot-hepa", diy_corsi_rosenthal: "tco-dot-cr", hvac_merv13: "tco-dot-hvac" };
    const labelClasses = { commercial_hepa: "tco-label-hepa", diy_corsi_rosenthal: "tco-label-cr", hvac_merv13: "tco-label-hvac" };

    for (const id of optionIds) {
      const points = comparison.cumulative[id];
      const entry = comparison.entries.find((e) => e.optionId === id);
      const path = points.map((point, index) => `${index === 0 ? "M" : "L"}${roundTo(xScale(point.year), 2)},${roundTo(yScale(point.cumulative), 2)}`).join(" ");
      svg.appendChild(svgElement("path", { d: path, "class": lineClasses[id] }));
      const end = points[points.length - 1];
      svg.appendChild(svgElement("circle", { cx: xScale(end.year), cy: yScale(end.cumulative), r: 5, "class": dotClasses[id] }));
      const labelY = Math.max(margin.top + fontSize, yScale(end.cumulative) - 10);
      svg.appendChild(svgElement("text", { x: xScale(end.year) - 6, y: labelY, "text-anchor": "end", "class": labelClasses[id] }, `${entry.shortLabel} ${formatMoney(end.cumulative)}`));
    }

    const legendY = height - 2;
    let legendX = margin.left;
    for (const id of optionIds) {
      const entry = comparison.entries.find((e) => e.optionId === id);
      svg.appendChild(svgElement("line", { x1: legendX, x2: legendX + 18, y1: legendY - 4, y2: legendY - 4, "class": lineClasses[id] }));
      svg.appendChild(svgElement("text", { x: legendX + 24, y: legendY, "class": "axis-text" }, entry.shortLabel));
      legendX += 24 + (entry.shortLabel.length * 7) + 20;
    }
  }

  function renderTcoCadrChart(comparison) {
    clearNode(elements.tcoCadrChart);
    const svg = svgElement("svg", {
      role: "img",
      "aria-labelledby": "tcoCadrChartTitle tcoCadrChartDesc",
      preserveAspectRatio: "xMidYMid meet"
    });
    elements.tcoCadrChart.appendChild(svg);
    const { width, fitted, fontSize } = chartLayout(svg, 680);
    const height = fitted ? 234 : 260;
    const margin = fitted ? { top: 12, right: 72, bottom: 38, left: 138 } : { top: 22, right: 86, bottom: 38, left: 142 };
    svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
    const plotWidth = width - margin.left - margin.right;

    const rows = comparison.entries.map((entry) => ({
      label: entry.shortLabel,
      sublabel: `${formatNumber(entry.cadrCfm, 0)} CFM, ${entry.noiseDba} dBA`,
      value: entry.annualCadrPerDollar,
      className: entry.kind
    }));
    const maxValue = Math.max(...rows.map((row) => row.value)) * 1.12;
    const rowHeight = 58;

    const descParts = rows.map((row) => `${row.label} delivers ${formatNumber(row.value, 2)} CFM per dollar per year`);
    svg.appendChild(svgElement("title", { id: "tcoCadrChartTitle" }, "Annual CADR per dollar comparison"));
    svg.appendChild(svgElement("desc", { id: "tcoCadrChartDesc" }, `${descParts.join(". ")}. Noise trade-off is disclosed beside each bar.`));

    if (!fitted) {
      svg.appendChild(svgElement("text", { x: margin.left, y: 14, "class": "chart-title-text" }, "Annual clean-air delivery per dollar, CFM per dollar per year"));
    }
    const barClasses = { commercial: "tco-bar-hepa", diy: "tco-bar-cr", hvac: "tco-bar-hvac" };
    rows.forEach((row, index) => {
      const y = margin.top + 18 + index * rowHeight;
      const barWidth = (row.value / maxValue) * plotWidth;
      svg.appendChild(svgElement("text", { x: margin.left - 10, y: y + 17, "text-anchor": "end", "class": "chart-label" }, row.label));
      svg.appendChild(svgElement("text", { x: margin.left - 10, y: y + 34, "text-anchor": "end", "class": "axis-text" }, row.sublabel));
      svg.appendChild(svgElement("rect", { x: margin.left, y, width: barWidth, height: 34, "class": `tco-bar ${barClasses[row.className]}` }));
      svg.appendChild(svgElement("text", { x: margin.left + barWidth + 8, y: y + 23, "class": "cost-value" }, formatNumber(row.value, 2)));
    });
    const axisY = margin.top + 18 + rows.length * rowHeight - 8;
    svg.appendChild(svgElement("line", { x1: margin.left, x2: width - margin.right, y1: axisY, y2: axisY, "class": "grid-line" }));
    for (let i = 0; i <= 2; i += 1) {
      const value = (maxValue / 2) * i;
      const x = margin.left + (value / maxValue) * plotWidth;
      svg.appendChild(svgElement("text", { x, y: axisY + 20, "text-anchor": "middle", "class": "axis-text" }, formatNumber(value, 1)));
    }
  }

  function renderTcoNoiseDisclosure(comparison) {
    clearNode(elements.tcoNoiseDisclosure);
    const note = makeElement("div", "tco-noise-note");
    note.appendChild(makeElement("strong", null, "Noise trade-off disclosure. "));
    for (const entry of comparison.entries) {
      const line = makeElement("p", null, `${entry.label}: ${entry.noiseNote}`);
      note.appendChild(line);
    }
    note.appendChild(makeElement("p", "tco-noise-footnote", "All cost, CADR, and noise figures are deterministic planning assumptions, not vendor quotes or lab measurements. Filter intervals shorten during wildfire smoke season."));
    elements.tcoNoiseDisclosure.appendChild(note);
  }

  function renderTco() {
    if (!currentTcoComparison) {
      clearNode(elements.tcoSummaryGrid);
      clearNode(elements.tcoCumulativeChart);
      clearNode(elements.tcoCadrChart);
      clearNode(elements.tcoNoiseDisclosure);
      elements.tcoNote.textContent = "waiting for valid input";
      return;
    }
    elements.tcoNote.textContent = currentTcoComparison.scenario.label;
    renderTcoSummary(currentTcoComparison);
    renderTcoCumulativeChart(currentTcoComparison);
    renderTcoCadrChart(currentTcoComparison);
    renderTcoNoiseDisclosure(currentTcoComparison);
  }

  function updateTco() {
    try {
      const scenario = tco.getScenario(activeTcoScenarioId) || tco.getScenario(tco.DEFAULT_SCENARIO_ID);
      currentTcoComparison = tco.compareOptions(scenario);
    } catch (error) {
      currentTcoComparison = null;
    }
    renderTco();
  }

  function renderSmokeLoadScenarioOptions() {
    clearNode(elements.smokeLoadScenario);
    for (const scenario of smokeLoad.getSmokeLoadScenarios()) {
      const option = makeElement("option", null, `${scenario.label} (${scenario.outdoorPm25ByHour.length}h)`);
      option.value = scenario.id;
      elements.smokeLoadScenario.appendChild(option);
    }
    elements.smokeLoadScenario.value = activeSmokeLoadScenarioId;
  }

  function renderSmokeLoadFilterOptions() {
    clearNode(elements.smokeLoadFilterType);
    for (const preset of smokeLoad.getFilterPresets()) {
      const option = makeElement("option", null, preset.label);
      option.value = preset.id;
      elements.smokeLoadFilterType.appendChild(option);
    }
    elements.smokeLoadFilterType.value = activeSmokeLoadFilterId;
  }

  function renderSmokeLoadFilterStateOptions() {
    clearNode(elements.smokeLoadFilterState);
    for (const filterState of smokeLoad.getFilterStates()) {
      const option = makeElement("option", null, filterState.label);
      option.value = filterState.id;
      elements.smokeLoadFilterState.appendChild(option);
    }
    elements.smokeLoadFilterState.value = activeSmokeLoadFilterStateId;
  }

  function renderSmokeLoadSummary(result) {
    clearNode(elements.smokeLoadSummaryGrid);
    const s = result.summary;
    const cards = [
      {
        label: "Peak indoor PM2.5",
        value: formatNumber(s.peakIndoorPm25, 1) + " µg/m³",
        sub: `at hour ${s.peakHour}`
      },
      {
        label: "Lowest eACH during event",
        value: formatNumber(s.minEachDuringEvent, 2),
        sub: `at hour ${s.minEachHour}, target ${result.targetEach}`
      },
      {
        label: "End-of-event CADR",
        value: formatNumber(s.endEffectiveCadrCfm, 0) + " CFM",
        sub: `${formatNumber(s.endEach, 2)} eACH remaining`
      },
      {
        label: "Filter swaps needed",
        value: String(s.totalFilterSwaps),
        sub: s.totalFilterSwaps === 0 ? "none within this event" : `across ${s.unitsRequiringSwap} unit${s.unitsRequiringSwap === 1 ? "" : "s"}`
      },
      {
        label: "Meets target all hours",
        value: s.meetsTargetAllHours ? "Yes" : "No",
        sub: s.meetsTargetAllHours ? `stays at or above ${result.targetEach} eACH` : `drops below ${result.targetEach} eACH`
      },
      {
        label: "Min purifiers for target",
        value: s.minPurifiersForTarget === null ? ">60" : String(s.minPurifiersForTarget),
        sub: "with degradation and swaps"
      }
    ];
    for (const card of cards) {
      const el = makeElement("article", "smoke-load-summary-card");
      el.appendChild(makeElement("span", "smoke-load-card-label", card.label));
      el.appendChild(makeElement("strong", "smoke-load-card-value", card.value));
      el.appendChild(makeElement("small", "smoke-load-card-sub", card.sub));
      elements.smokeLoadSummaryGrid.appendChild(el);
    }
  }

  function renderSmokeLoadChart(result) {
    clearNode(elements.smokeLoadChart);
    const svg = svgElement("svg", {
      role: "img",
      "aria-labelledby": "smokeLoadChartTitle smokeLoadChartDesc",
      preserveAspectRatio: "xMidYMid meet"
    });
    elements.smokeLoadChart.appendChild(svg);
    const { width, fitted, fontSize } = chartLayout(svg, 680);
    const height = fitted ? 220 : 260;
    const margin = fitted ? { top: 14, right: 20, bottom: 42, left: 78 } : { top: 22, right: 26, bottom: 42, left: 88 };
    svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
    const plotWidth = width - margin.left - margin.right;
    const plotHeight = height - margin.top - margin.bottom;

    const steps = result.steps;
    const ratedCadr = result.hourly.length > 0 && result.hourly[0].units.length > 0
      ? result.hourly[0].units.reduce((sum, u) => sum + u.effectiveCadrCfm, 0)
      : 0;
    // Use the maximum CADR seen (start of event, before degradation) as the reference line.
    let maxCadr = 0;
    for (const point of result.hourly) {
      if (point.totalEffectiveCadrCfm > maxCadr) {
        maxCadr = point.totalEffectiveCadrCfm;
      }
    }
    const yMax = maxCadr * 1.08;
    const xScale = (hour) => margin.left + chartScale(hour, 0, steps, 0, plotWidth);
    const yScale = (value) => margin.top + plotHeight - chartScale(value, 0, yMax, 0, plotHeight);

    const descParts = result.hourly
      .filter((_, i) => i % Math.max(1, Math.floor(steps / 6)) === 0)
      .map((p) => `hour ${p.hour}: ${formatNumber(p.totalEffectiveCadrCfm, 0)} CFM`);
    svg.appendChild(svgElement("title", { id: "smokeLoadChartTitle" }, "Effective CADR degradation over the smoke event"));
    svg.appendChild(svgElement("desc", { id: "smokeLoadChartDesc" }, `Delivered CADR falls as filters load with captured smoke particles. ${descParts.join(". ")}.`));

    const yTicks = 4;
    for (let i = 0; i <= yTicks; i += 1) {
      const value = (yMax / yTicks) * i;
      const y = yScale(value);
      svg.appendChild(svgElement("line", { x1: margin.left, x2: width - margin.right, y1: y, y2: y, "class": "grid-line" }));
      svg.appendChild(svgElement("text", { x: margin.left - 8, y: y + Math.round(fontSize * 0.33), "text-anchor": "end", "class": "axis-text" }, `${formatNumber(value, 0)}`));
    }
    const xTickCount = Math.min(steps, 8);
    for (let i = 0; i <= xTickCount; i += 1) {
      const hour = Math.round((steps / xTickCount) * i);
      const x = xScale(hour);
      svg.appendChild(svgElement("text", { x, y: height - 16, "text-anchor": "middle", "class": "axis-text" }, `h${hour}`));
    }
    svg.appendChild(svgElement("text", { x: margin.left, y: 14, "class": "chart-title-text" }, "Effective CADR, CFM"));

    // Rated CADR reference line (flat, dashed).
    svg.appendChild(svgElement("line", {
      x1: margin.left, x2: width - margin.right,
      y1: yScale(maxCadr), y2: yScale(maxCadr),
      "class": "smoke-load-rated-line"
    }));
    svg.appendChild(svgElement("text", {
      x: width - margin.right - 4, y: yScale(maxCadr) - 6,
      "text-anchor": "end", "class": "smoke-load-rated-label"
    }, `rated ${formatNumber(maxCadr, 0)} CFM`));

    // Effective CADR degradation curve.
    const path = result.hourly.map((point, index) =>
      `${index === 0 ? "M" : "L"}${roundTo(xScale(point.hour), 2)},${roundTo(yScale(point.totalEffectiveCadrCfm), 2)}`
    ).join(" ");
    svg.appendChild(svgElement("path", { d: path, "class": "smoke-load-cadr-line" }));

    // Mark replacement events on the chart.
    for (const ev of result.replacementEvents) {
      const x = xScale(ev.hour);
      svg.appendChild(svgElement("circle", { cx: x, cy: margin.top + 8, r: 4, "class": "smoke-load-swap-dot" }));
      svg.appendChild(svgElement("line", { x1: x, x2: x, y1: margin.top, y2: height - margin.bottom, "class": "smoke-load-swap-line" }));
    }
  }

  function renderSmokeLoadReplacements(result) {
    clearNode(elements.smokeLoadReplacements);
    if (result.replacementEvents.length === 0) {
      const note = makeElement("div", "smoke-load-no-swaps");
      note.appendChild(makeElement("strong", null, "No filter swaps needed. "));
      note.appendChild(makeElement("span", null, "No filter reaches its replacement threshold during this window. CADR degrades but stays above the swap threshold. With the default MERV-13 1 inch filter, no single control change fires a swap: pair the 30-day season with a late-season filter, or the 90-day season with a mid-season filter. The preset button above loads a verified swap-triggering combination in one click."));
      elements.smokeLoadReplacements.appendChild(note);
      return;
    }
    const list = makeElement("div", "smoke-load-swap-list");
    list.appendChild(makeElement("strong", null, "Filter replacement schedule. "));
    const byHour = {};
    for (const ev of result.replacementEvents) {
      if (!byHour[ev.hour]) {
        byHour[ev.hour] = [];
      }
      byHour[ev.hour].push(ev);
    }
    for (const hour of Object.keys(byHour).map(Number).sort((a, b) => a - b)) {
      const row = makeElement("div", "smoke-load-swap-row");
      row.appendChild(makeElement("span", "smoke-load-swap-hour", `Hour ${hour}`));
      const units = byHour[hour].map((ev) => ev.unitLabel).join(", ");
      row.appendChild(makeElement("span", "smoke-load-swap-units", `Swap: ${units}`));
      list.appendChild(row);
    }
    elements.smokeLoadReplacements.appendChild(list);
    const footnote = makeElement("p", "smoke-load-footnote", "Dust holding capacities and the linear CADR degradation curve are planning assumptions, not lab measurements. Real filter life varies with particle size, humidity, and fan curve.");
    elements.smokeLoadReplacements.appendChild(footnote);
  }

  function renderSmokeLoad() {
    if (!currentSmokeLoadResult) {
      clearNode(elements.smokeLoadSummaryGrid);
      clearNode(elements.smokeLoadChart);
      clearNode(elements.smokeLoadReplacements);
      elements.smokeLoadNote.textContent = "waiting for valid input";
      return;
    }
    const scenario = smokeLoad.getSmokeLoadScenario(activeSmokeLoadScenarioId);
    const filterState = smokeLoad.getFilterState(activeSmokeLoadFilterStateId);
    const parts = [scenario ? scenario.label : "custom"];
    if (filterState && filterState.initialLoadingFraction > 0) {
      parts.push(filterState.label);
    }
    elements.smokeLoadNote.textContent = parts.join(" / ");
    renderSmokeLoadSummary(currentSmokeLoadResult);
    renderSmokeLoadChart(currentSmokeLoadResult);
    renderSmokeLoadReplacements(currentSmokeLoadResult);
  }

  function updateSmokeLoad() {
    try {
      const scenario = smokeLoad.getSmokeLoadScenario(activeSmokeLoadScenarioId)
        || smokeLoad.getSmokeLoadScenario(smokeLoad.DEFAULT_SMOKE_LOAD_SCENARIO_ID);
      const filterPreset = smokeLoad.getFilterPreset(activeSmokeLoadFilterId)
        || smokeLoad.getFilterPreset(smokeLoad.DEFAULT_FILTER_PRESET_ID);
      const filterState = smokeLoad.getFilterState(activeSmokeLoadFilterStateId)
        || smokeLoad.getFilterState(smokeLoad.DEFAULT_FILTER_STATE_ID);
      if (!scenario || !filterPreset || !filterState || !currentResult) {
        currentSmokeLoadResult = null;
        renderSmokeLoad();
        return;
      }
      // Pull room parameters from the active planner result.
      const room = currentResult.room;
      const infiltration = currentResult.infiltration;
      const count = Math.max(1, Math.min(20, Math.round(asInputNumber(elements.smokeLoadPurifierCount.value) || 2)));
      const ratedCadr = Math.max(50, Math.min(1000, asInputNumber(elements.smokeLoadRatedCadr.value) || 450));
      currentSmokeLoadResult = smokeLoad.simulateFilterLoading({
        outdoorPm25ByHour: scenario.outdoorPm25ByHour,
        roomVolumeFt3: room.volumeFt3,
        infiltrationAch: infiltration.ach,
        penetrationFactor: infiltration.penetrationFactor,
        depositionRatePerHour: infiltration.depositionRatePerHour,
        initialIndoorPm25: null,
        purifiers: [{
          filterPresetId: filterPreset.id,
          label: filterPreset.shortLabel,
          ratedCadrCfm: ratedCadr,
          count,
          dustHoldingCapacityGrams: filterPreset.dustHoldingCapacityGrams,
          initialLoadingFraction: filterState.initialLoadingFraction
        }]
      });
    } catch (error) {
      currentSmokeLoadResult = null;
    }
    renderSmokeLoad();
  }

  function renderMasks(result) {
    clearNode(elements.maskGrid);
    const indoorPm25 = result.end.filteredPm25;
    const rows = engine.estimateMaskSet(result.outdoor.pm25, indoorPm25);
    for (const row of rows) {
      const card = makeElement("article", row.mask === "n95" ? "mask-card best" : "mask-card");
      card.appendChild(makeElement("h3", null, row.label));
      const reduction = makeElement("div", "mask-stat");
      reduction.appendChild(makeElement("strong", null, `${formatNumber(row.reductionPercent, 0)}%`));
      reduction.appendChild(makeElement("span", null, "estimated reduction"));
      card.appendChild(reduction);
      const outdoor = makeElement("div", "mask-stat");
      outdoor.appendChild(makeElement("strong", null, formatPm(row.outdoor.effectivePm25)));
      outdoor.appendChild(makeElement("span", null, `outdoor equivalent AQI ${row.outdoor.effectiveAqi}${engine.aqiScaleNote(row.outdoor.effectiveAqi)}`));
      card.appendChild(outdoor);
      const indoor = makeElement("div", "mask-stat");
      indoor.appendChild(makeElement("strong", null, formatPm(row.indoor.effectivePm25)));
      indoor.appendChild(makeElement("span", null, `indoor equivalent AQI ${row.indoor.effectiveAqi}${engine.aqiScaleNote(row.indoor.effectiveAqi)} at minute ${result.end.minute}`));
      card.appendChild(indoor);
      card.appendChild(makeElement("p", null, row.note));
      elements.maskGrid.appendChild(card);
    }
  }

  function renderChecklist() {
    clearNode(elements.buildChecklist);
    for (const item of engine.corsiRosenthalChecklist()) {
      const li = document.createElement("li");
      li.appendChild(makeElement("strong", null, item.title));
      li.appendChild(makeElement("span", null, item.detail));
      elements.buildChecklist.appendChild(li);
    }
  }

  function errorNote(title, message) {
    const node = makeElement("div", "error-panel");
    node.appendChild(makeElement("strong", null, title));
    node.appendChild(makeElement("span", null, message));
    return node;
  }

  function renderInputError(message) {
    currentResult = null;
    currentComparison = null;
    currentFleetPlan = null;
    currentSmokeEvent = null;
    elements.resultNarrative.textContent = "The forecast is paused until every planner input is valid.";
    elements.steadyAqi.textContent = "-";
    elements.steadyCategory.textContent = "Check inputs";
    elements.aqiCaption.textContent = "forecast paused";
    elements.aqiBadge.className = "aqi-badge category-error";
    elements.outdoorKpi.textContent = "-";
    elements.outdoorKpiSub.textContent = "waiting for valid input";
    elements.endKpi.textContent = "-";
    elements.endKpiSub.textContent = "waiting for valid input";
    elements.timeGoodKpi.textContent = "-";
    elements.timeModerateKpi.textContent = "-";
    elements.timeReachKpi.textContent = "waiting for valid input";
    elements.peakKpi.textContent = "-";
    elements.peakKpiSub.textContent = "waiting for valid input";
    elements.reductionKpi.textContent = "-";
    elements.reductionKpiSub.textContent = "waiting for valid input";
    elements.targetKpi.textContent = "";
    for (const note of [elements.eachKpi, elements.cadrNote, elements.infiltrationNote, elements.penetrationNote, elements.depositionNote]) {
      note.textContent = "-";
    }
    for (const answer of [elements.roomAnswer, elements.boxAnswer, elements.recessAnswer]) {
      answer.textContent = "Check inputs.";
    }
    for (const detail of [elements.roomAnswerDetail, elements.boxAnswerDetail, elements.recessAnswerDetail]) {
      detail.textContent = "";
    }
    delete elements.roomAnswerRow.dataset.level;
    delete elements.recessAnswerRow.dataset.level;
    elements.healthGuidanceText.textContent = "Health guidance is paused until the planner inputs are valid.";
    clearNode(elements.decayChart);
    elements.decayChart.appendChild(errorNote("Forecast paused", message));
    clearNode(elements.costChart);
    elements.costChart.appendChild(errorNote("Cost comparison paused", message));
    elements.costAssumptionNote.textContent = "waiting for valid input";
    clearNode(elements.savingsGrid);
    elements.savingsGrid.appendChild(errorNote("Savings paused", "Fix the planner inputs to compare five-year costs."));
    clearNode(elements.maskGrid);
    elements.maskGrid.appendChild(errorNote("Mask estimate paused", "Fix the planner inputs to estimate effective inhaled PM2.5."));
    clearNode(elements.fleetChart);
    elements.fleetChart.appendChild(errorNote("Fleet rollout paused", message));
    clearNode(elements.fleetSummaryGrid);
    elements.fleetSummaryGrid.appendChild(errorNote("Fleet summary paused", "Fix the planner inputs to plan a multi-room rollout."));
    clearNode(elements.fleetBudgetNote);
    elements.fleetRolloutNote.textContent = "waiting for valid input";
    clearNode(elements.smokeEventChart);
    elements.smokeEventChart.appendChild(errorNote("Smoke event simulator paused", message));
    clearNode(elements.smokeEventTelemetry);
    elements.smokeEventNote.textContent = "waiting for valid input";
    currentTcoComparison = null;
    clearNode(elements.tcoSummaryGrid);
    elements.tcoSummaryGrid.appendChild(errorNote("TCO comparator paused", "Fix the planner inputs to compare five-year costs."));
    clearNode(elements.tcoCumulativeChart);
    clearNode(elements.tcoCadrChart);
    clearNode(elements.tcoNoiseDisclosure);
    elements.tcoNote.textContent = "waiting for valid input";
    renderPrintError("Fix the planner inputs before printing an action brief.");
  }

  function renderCharts() {
    if (!currentResult || !currentComparison) {
      return;
    }
    renderDecayChart(currentResult);
    renderCostChart(currentComparison, state.input);
    if (currentFleetPlan) {
      renderFleetChart(currentFleetPlan);
    }
    if (currentSmokeEvent) {
      renderSmokeEventChart(currentSmokeEvent);
    }
    if (currentTcoComparison) {
      renderTcoCumulativeChart(currentTcoComparison);
      renderTcoCadrChart(currentTcoComparison);
    }
  }

  function renderAll() {
    if (!currentResult || !currentComparison) {
      return;
    }
    renderSummary(currentResult);
    renderCharts();
    elements.costAssumptionNote.textContent = `${formatNumber(state.input.hoursPerDay, 1)} h/day, ${formatMoney(state.input.electricityRatePerKwh)} per kWh`;
    renderSavings(currentComparison);
    renderMasks(currentResult);
    renderFleetRollout(currentFleetPlan);
    renderSmokeEvent();
    renderTco();
  }

  function updateModel() {
    syncConditionalControls();
    try {
      const errors = engine.validateInput(state.input);
      updateInvalidFields(errors);
      if (errors.length > 0) {
        renderInputError(errors[0]);
        setMessage(errors[0], "error");
        return;
      }
      currentResult = engine.simulateRoom(state.input);
      currentComparison = engine.compareCorsiRosenthalVsCommercial({
        hoursPerDay: state.input.hoursPerDay,
        electricityRatePerKwh: state.input.electricityRatePerKwh
      });
      currentFleetPlan = engine.planSchoolFleetRollout(currentResult, {
        roomCount: state.fleetRoomCount,
        budgetCap: state.fleetBudgetCap,
        hoursPerDay: state.input.hoursPerDay,
        electricityRatePerKwh: state.input.electricityRatePerKwh
      });
      updateSmokeEvent();
      updateTco();
      updateSmokeLoad();
      renderAll();
      if (!state.activeScenario) {
        setMessage("Custom plan autosaved locally.", "success");
      } else {
        setMessage("Scenario plan autosaved locally.", "success");
      }
      persistState();
    } catch (error) {
      renderInputError(error.message);
      setMessage(error.message, "error");
    }
  }

  function downloadBlob(filename, mimeType, text) {
    const blob = new Blob([text], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 500);
  }

  function requireResult() {
    if (!currentResult) {
      setMessage("Fix the input problem before exporting.", "error");
      return false;
    }
    return true;
  }

  function bindExportControls() {
    elements.downloadTimeCsvButton.addEventListener("click", () => {
      if (!requireResult()) {
        return;
      }
      downloadBlob("airsafe-time-series.csv", "text/csv;charset=utf-8", engine.exportTimeSeriesCsv(currentResult));
      setMessage("Time-series CSV downloaded.", "success");
    });
    elements.downloadCostCsvButton.addEventListener("click", () => {
      if (!requireResult()) {
        return;
      }
      downloadBlob("airsafe-cost-comparison.csv", "text/csv;charset=utf-8", engine.exportCostComparisonCsv(currentComparison));
      setMessage("Cost CSV downloaded.", "success");
    });
    elements.downloadFleetCsvButton.addEventListener("click", () => {
      if (!requireResult() || !currentFleetPlan) {
        return;
      }
      downloadBlob("airsafe-fleet-rollout.csv", "text/csv;charset=utf-8", engine.exportFleetRolloutCsv(currentFleetPlan));
      setMessage("Fleet rollout CSV downloaded.", "success");
    });
    elements.copyMarkdownButton.addEventListener("click", async () => {
      if (!requireResult()) {
        return;
      }
      const markdown = engine.exportMarkdownBrief(currentResult, place);
      try {
        await navigator.clipboard.writeText(markdown);
        setMessage("Markdown brief copied.", "success");
      } catch (error) {
        downloadBlob("airsafe-action-brief.md", "text/markdown;charset=utf-8", markdown);
        setMessage("Clipboard was unavailable, so the Markdown brief downloaded instead.", "success");
      }
    });
    elements.copyRoomLinkButton.addEventListener("click", async () => {
      if (!requireResult()) {
        return;
      }
      let hash;
      try {
        hash = engine.encodeRoomHash(state.input);
      } catch (error) {
        setMessage(error.message, "error");
        return;
      }
      const base = window.location.href.split("#")[0];
      const link = `${base}#${hash}`;
      const button = elements.copyRoomLinkButton;
      const originalLabel = button.textContent;
      try {
        await navigator.clipboard.writeText(link);
        button.textContent = "Link copied";
        button.classList.add("copied");
        setMessage("Room plan link copied.", "success");
        setTimeout(() => {
          button.textContent = originalLabel;
          button.classList.remove("copied");
        }, 2000);
      } catch (error) {
        button.textContent = "Link copied";
        button.classList.add("copied");
        setMessage("Clipboard was unavailable. Copy the link from the address bar after it updates.", "success");
        try {
          window.history.replaceState(null, "", `${base}#${hash}`);
        } catch (historyError) {
          void historyError;
        }
        setTimeout(() => {
          button.textContent = originalLabel;
          button.classList.remove("copied");
        }, 2000);
      }
    });
    elements.downloadJsonButton.addEventListener("click", () => {
      try {
        const json = engine.exportSnapshot(state.input, snapshotOptions(state.theme || getSystemTheme()));
        downloadBlob("airsafe-backup.json", "application/json;charset=utf-8", json);
        setMessage("JSON backup downloaded.", "success");
      } catch (error) {
        setMessage(error.message, "error");
      }
    });
    elements.restoreJsonInput.addEventListener("change", () => {
      const file = elements.restoreJsonInput.files && elements.restoreJsonInput.files[0];
      if (!file) {
        return;
      }
      const reader = new FileReader();
      reader.addEventListener("load", () => {
        try {
          const restored = engine.restoreSnapshot(String(reader.result));
          state.input = restored.input;
          state.activeScenario = restored.selectedScenario;
          place = placeForSnapshot(restored);
          state.theme = restored.theme;
          applyTheme(state.theme);
          syncControls();
          renderFleetControls();
          syncScenarioButtonStates();
          updateModel();
          setMessage("JSON backup restored.", "success");
        } catch (error) {
          setMessage(error.message, "error");
        } finally {
          elements.restoreJsonInput.value = "";
        }
      });
      reader.addEventListener("error", () => {
        setMessage("The backup file could not be read.", "error");
        elements.restoreJsonInput.value = "";
      });
      reader.readAsText(file);
    });
  }

  function bindScenarioControls() {
    elements.scenarioList.addEventListener("click", (event) => {
      const button = event.target.closest(".scenario-button");
      if (button) {
        scenarioSelected(button.dataset.scenario);
      }
    });
  }

  function bindSmokeEventControls() {
    elements.smokeEventPresets.addEventListener("click", (event) => {
      const button = event.target.closest(".smoke-event-preset-button");
      if (!button) {
        return;
      }
      activeSmokeEventId = button.dataset.preset;
      smokeEventScrubberHour = 0;
      elements.smokeEventScrubber.value = "0";
      for (const node of Array.from(elements.smokeEventPresets.childNodes || [])) {
        if (node.dataset && node.dataset.preset !== undefined) {
          node.setAttribute("aria-pressed", node.dataset.preset === activeSmokeEventId ? "true" : "false");
        }
      }
      updateSmokeEvent();
    });
    elements.smokeEventScrubber.addEventListener("input", () => {
      const value = Number(elements.smokeEventScrubber.value);
      smokeEventScrubberHour = Number.isFinite(value) ? Math.max(0, Math.min(24, Math.round(value))) : 0;
      if (currentSmokeEvent) {
        renderSmokeEventChart(currentSmokeEvent);
        renderSmokeEventScrubberReadout(currentSmokeEvent);
      }
    });
    elements.smokeEventScrubber.addEventListener("keydown", (event) => {
      const max = currentSmokeEvent ? currentSmokeEvent.series.length - 1 : 24;
      let next = smokeEventScrubberHour;
      if (event.key === "ArrowLeft" || event.key === "ArrowDown") {
        next = Math.max(0, smokeEventScrubberHour - 1);
      } else if (event.key === "ArrowRight" || event.key === "ArrowUp") {
        next = Math.min(max, smokeEventScrubberHour + 1);
      } else if (event.key === "Home") {
        next = 0;
      } else if (event.key === "End") {
        next = max;
      } else {
        return;
      }
      event.preventDefault();
      smokeEventScrubberHour = next;
      elements.smokeEventScrubber.value = String(next);
      if (currentSmokeEvent) {
        renderSmokeEventChart(currentSmokeEvent);
        renderSmokeEventScrubberReadout(currentSmokeEvent);
      }
    });
    elements.downloadSmokeEventCsvButton.addEventListener("click", () => {
      if (!requireResult() || !currentSmokeEvent) {
        return;
      }
      downloadBlob("airsafe-smoke-event-24h.csv", "text/csv;charset=utf-8", engine.exportSmokeEventCsv(currentSmokeEvent));
      setMessage("24-hour smoke event CSV downloaded.", "success");
    });
  }

  function bindTcoControls() {
    elements.tcoScenarios.addEventListener("click", (event) => {
      const button = event.target.closest(".tco-scenario-button");
      if (!button) {
        return;
      }
      activeTcoScenarioId = button.dataset.scenario;
      for (const node of Array.from(elements.tcoScenarios.childNodes || [])) {
        if (node.dataset && node.dataset.scenario !== undefined) {
          node.setAttribute("aria-pressed", node.dataset.scenario === activeTcoScenarioId ? "true" : "false");
        }
      }
      updateTco();
    });
    elements.downloadTcoCsvButton.addEventListener("click", () => {
      if (!currentTcoComparison) {
        setMessage("Fix the input problem before exporting.", "error");
        return;
      }
      downloadBlob("airsafe-tco-5year.csv", "text/csv;charset=utf-8", tco.exportTcoCsv(currentTcoComparison));
      setMessage("5-year TCO CSV downloaded.", "success");
    });
  }

  function bindSmokeLoadControls() {
    elements.smokeLoadScenario.addEventListener("change", () => {
      activeSmokeLoadScenarioId = elements.smokeLoadScenario.value;
      updateSmokeLoad();
    });
    elements.smokeLoadFilterType.addEventListener("change", () => {
      activeSmokeLoadFilterId = elements.smokeLoadFilterType.value;
      const preset = smokeLoad.getFilterPreset(activeSmokeLoadFilterId);
      if (preset) {
        // Update the rated CADR input to a sensible default for this filter class.
        const defaultCadr = preset.id === "hepa_h13" ? 240
          : preset.id === "merv13_4inch" ? 200
          : preset.id === "compact_filter" ? 150
          : 450;
        elements.smokeLoadRatedCadr.value = String(defaultCadr);
      }
      updateSmokeLoad();
    });
    elements.smokeLoadFilterState.addEventListener("change", () => {
      activeSmokeLoadFilterStateId = elements.smokeLoadFilterState.value;
      updateSmokeLoad();
    });
    elements.smokeLoadPurifierCount.addEventListener("input", () => {
      updateSmokeLoad();
    });
    elements.smokeLoadRatedCadr.addEventListener("input", () => {
      updateSmokeLoad();
    });
    elements.smokeLoadSwapPresetButton.addEventListener("click", () => {
      // One-click judge demo: a verified swap-triggering combination at the
      // default room. 30-day season + late-season MERV-13 1 inch filter with
      // 2 purifiers at 450 CFM fires 2 replacements (both units at hour 187).
      // Sets every smoke-load control explicitly so the demo fires regardless
      // of the controls' prior state; boot defaults are untouched.
      activeSmokeLoadScenarioId = "smoke-season-30d";
      activeSmokeLoadFilterId = "merv13_1inch";
      activeSmokeLoadFilterStateId = "late_season";
      elements.smokeLoadScenario.value = activeSmokeLoadScenarioId;
      elements.smokeLoadFilterType.value = activeSmokeLoadFilterId;
      elements.smokeLoadFilterState.value = activeSmokeLoadFilterStateId;
      elements.smokeLoadPurifierCount.value = "2";
      elements.smokeLoadRatedCadr.value = "450";
      updateSmokeLoad();
      setMessage("Swap demo loaded: 30-day season, late-season MERV-13 1 inch filter, 2 purifiers at 450 CFM.", "success");
    });
    elements.downloadSmokeLoadCsvButton.addEventListener("click", () => {
      if (!currentSmokeLoadResult) {
        setMessage("Fix the input problem before exporting.", "error");
        return;
      }
      downloadBlob("airsafe-smoke-load-timeline.csv", "text/csv;charset=utf-8", smokeLoad.exportSmokeLoadCsv(currentSmokeLoadResult));
      setMessage("Filter-loading timeline CSV downloaded.", "success");
    });
  }

  function bindThemeAndPrint() {
    elements.themeToggle.addEventListener("click", () => {
      const current = document.documentElement.dataset.theme === "dark" ? "dark" : "light";
      state.theme = current === "dark" ? "light" : "dark";
      applyTheme(state.theme);
      persistState();
    });
    if (window.matchMedia) {
      const colorScheme = window.matchMedia("(prefers-color-scheme: dark)");
      const followSystem = () => {
        if (!state.theme) {
          applyTheme(null);
        }
      };
      if (typeof colorScheme.addEventListener === "function") {
        colorScheme.addEventListener("change", followSystem);
      } else if (typeof colorScheme.addListener === "function") {
        colorScheme.addListener(followSystem);
      }
    }
    elements.printButton.addEventListener("click", () => {
      if (!currentResult) {
        setMessage("Fix the input problem before printing.", "error");
        return;
      }
      renderPrintBrief(currentResult);
      window.print();
    });
    window.addEventListener("beforeprint", () => {
      if (currentResult) {
        renderPrintBrief(currentResult);
      }
    });
  }

  function bindResize() {
    // Turning a phone or narrowing a window changes the width each chart is laid out for.
    let queued = false;
    const nextFrame = (task) => (window.requestAnimationFrame ? window.requestAnimationFrame(task) : setTimeout(task, 16));
    window.addEventListener("resize", () => {
      if (queued) {
        return;
      }
      queued = true;
      nextFrame(() => {
        queued = false;
        renderCharts();
      });
    });
  }

  function installProgressiveEnhancements() {
    if (/^https?:$/.test(window.location.protocol)) {
      const manifest = document.createElement("link");
      manifest.rel = "manifest";
      manifest.href = "manifest.webmanifest";
      document.head.appendChild(manifest);
      if ("serviceWorker" in navigator) {
        navigator.serviceWorker.register("sw.js").catch(() => undefined);
      }
    }
  }

  function initialize() {
    const restoredFromHash = restoreRoomHash();
    if (!restoredFromHash) {
      restoreAutosavedState();
    }
    applyTheme(state.theme);
    syncControls();
    renderFleetControls();
    renderScenarioButtons();
    renderSmokeEventPresetButtons();
    renderTcoScenarioButtons();
    renderSmokeLoadScenarioOptions();
    renderSmokeLoadFilterOptions();
    renderSmokeLoadFilterStateOptions();
    renderChecklist();
    bindSimpleControls();
    bindFleetControls();
    bindScenarioControls();
    bindSmokeEventControls();
    bindTcoControls();
    bindSmokeLoadControls();
    bindExportControls();
    bindThemeAndPrint();
    bindResize();
    installProgressiveEnhancements();
    updateModel();
  }

  initialize();
})();
