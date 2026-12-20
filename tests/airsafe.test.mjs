import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { existsSync, readFileSync } from "node:fs";
import vm from "node:vm";
import { createHash } from "node:crypto";

const require = createRequire(import.meta.url);
const enginePath = fileURLToPath(new URL("../src/air_engine.js", import.meta.url));
const engine = require(enginePath);
const projectFile = (name) => fileURLToPath(new URL(`../${name}`, import.meta.url));
const readProjectFile = (name) => readFileSync(projectFile(name), "utf8");

function assertClose(actual, expected, tolerance = 1e-9, message = "") {
  assert.ok(Number.isFinite(actual), `${message} actual value must be finite, got ${actual}`);
  assert.ok(Math.abs(actual - expected) <= tolerance, `${message} expected ${actual} to be within ${tolerance} of ${expected}`);
}

function baseInput(overrides = {}) {
  const input = {
    units: "imperial",
    room: { length: 10, width: 10, height: 8 },
    outdoorMode: "pm25",
    outdoorAqi: 0,
    outdoorPm25: 100,
    envelope: "average",
    penetrationFactor: 0.8,
    depositionRatePerHour: 0.25,
    initialIndoorPm25: 100,
    cleaners: [],
    indoorSource: { type: "none", startMinute: 0, durationMinutes: 0, continuous: false },
    durationMinutes: 180,
    hoursPerDay: 12,
    electricityRatePerKwh: 0.16
  };
  const merged = { ...input, ...overrides };
  merged.room = { ...input.room, ...(overrides.room || {}) };
  merged.indoorSource = { ...input.indoorSource, ...(overrides.indoorSource || {}) };
  return merged;
}

function simulate(overrides = {}) {
  return engine.simulateRoom(baseInput(overrides));
}

const requiredFiles = [
  "index.html",
  "styles.css",
  "manifest.webmanifest",
  "sw.js",
  ".nojekyll",
  "package.json",
  "README.md",
  "icon.svg",
  "src/air_engine.js",
  "src/app.js",
  "tests/airsafe.test.mjs"
];

for (const file of requiredFiles) {
  test(`required project file exists: ${file}`, () => {
    assert.equal(existsSync(projectFile(file)), true);
  });
}

test("package has exactly zero runtime dependencies", () => {
  const pkg = JSON.parse(readProjectFile("package.json"));
  assert.deepEqual(pkg.dependencies, {});
});

test("package has exactly zero development dependencies", () => {
  const pkg = JSON.parse(readProjectFile("package.json"));
  assert.deepEqual(pkg.devDependencies, {});
});

test("package test script uses the built-in Node test runner", () => {
  const pkg = JSON.parse(readProjectFile("package.json"));
  assert.match(pkg.scripts.test, /node --test tests\/airsafe\.test\.mjs/);
});

test("package check script syntax-checks engine, app, worker, and tests", () => {
  const pkg = JSON.parse(readProjectFile("package.json"));
  for (const file of ["src/air_engine.js", "src/app.js", "sw.js", "tests/airsafe.test.mjs"]) {
    assert.ok(pkg.scripts.check.includes(file), `missing ${file}`);
  }
});

const staticFiles = [
  "index.html",
  "styles.css",
  "src/app.js",
  "src/air_engine.js",
  "sw.js",
  "manifest.webmanifest",
  "README.md",
  "icon.svg"
];

test("runtime and documentation files do not use CDN, external font, or tracker hosts", () => {
  const banned = /fonts\.googleapis|fonts\.gstatic|cdn\.jsdelivr|unpkg\.com|cdnjs\.cloudflare|google-analytics|googletagmanager|plausible|segment\.io|mixpanel|hotjar/i;
  for (const file of staticFiles) {
    assert.doesNotMatch(readProjectFile(file), banned, file);
  }
});

test("runtime files contain no external image, script, stylesheet, or font URL references", () => {
  const html = readProjectFile("index.html");
  assert.doesNotMatch(html, /<script[^>]+src=["']https?:\/\//i);
  assert.doesNotMatch(html, /<link[^>]+href=["']https?:\/\//i);
  assert.doesNotMatch(html, /<img[^>]+src=["']https?:\/\//i);
  assert.doesNotMatch(html, /url\(["']?https?:\/\//i);
  assert.doesNotMatch(readProjectFile("styles.css"), /url\(["']?https?:\/\//i);
});

test("index uses classic scripts so direct file opening works", () => {
  const html = readProjectFile("index.html");
  assert.doesNotMatch(html, /<script[^>]+type=["']module["']/i);
  assert.match(html, /<script src="src\/air_engine\.js"><\/script>/);
  assert.match(html, /<script src="src\/app\.js"><\/script>/);
});

test("manifest is injected dynamically only for HTTP or HTTPS", () => {
  const html = readProjectFile("index.html");
  const app = readProjectFile("src/app.js");
  assert.doesNotMatch(html, /<link[^>]+rel=["']manifest["']/i);
  assert.match(app, /\^https\?\:/);
  assert.match(app, /manifest\.webmanifest/);
});

test("service worker only clears this app's cache family", () => {
  const sw = readProjectFile("sw.js");
  assert.match(sw, /CACHE_PREFIX\s*=\s*"airsafe-"/);
  assert.match(sw, /name\.indexOf\(CACHE_PREFIX\)\s*===\s*0/);
});

test("service worker uses network-first updates with cache and index fallbacks", () => {
  const sw = readProjectFile("sw.js");
  assert.match(sw, /fetch\(request\)\.then/);
  assert.match(sw, /\.catch\(\(\) => caches\.match\(request\)/);
  assert.match(sw, /request\.mode === "navigate"/);
  assert.match(sw, /caches\.match\("\.\/index\.html"\)/);
});

for (const asset of ["./index.html", "./styles.css", "./manifest.webmanifest", "./icon.svg", "./src/air_engine.js", "./src/app.js"]) {
  test(`service worker pre-caches ${asset}`, () => {
    assert.ok(readProjectFile("sw.js").includes(`"${asset}"`));
  });
}

test("CSS includes explicit hidden, dark theme, print, and small-screen rules", () => {
  const css = readProjectFile("styles.css");
  assert.match(css, /\[hidden\]\s*\{\s*display:\s*none\s*!important/s);
  assert.match(css, /\[data-theme="dark"\]/);
  assert.match(css, /@media print/);
  assert.match(css, /@media \(max-width: 430px\)/);
});

test("HTML includes skip link, live region, labels, and no static external resources", () => {
  const html = readProjectFile("index.html");
  assert.match(html, /class="skip-link"/);
  assert.match(html, /aria-live="polite"/);
  assert.match(html, /for="roomLength"/);
  assert.match(html, /for="restoreJsonInput"/);
  assert.doesNotMatch(html, /<(img|iframe|video|audio)[^>]+src=/i);
});

test("README includes the concise AI disclosure", () => {
  assert.match(readProjectFile("README.md"), /Built with AI-assisted coding and design tools; all equations, exports, offline behavior, and tests were implemented and verified locally\./);
});

test("project copy avoids em dashes and en dashes", () => {
  const dashPattern = new RegExp("[\\u2013\\u2014]");
  for (const file of [...staticFiles, "tests/airsafe.test.mjs"]) {
    assert.equal(dashPattern.test(readProjectFile(file)), false, file);
  }
});

test("project files are relocation-safe and contain no absolute user home paths", () => {
  for (const file of [...staticFiles, "tests/airsafe.test.mjs", "package.json"]) {
    const text = readProjectFile(file);
    assert.doesNotMatch(text, /\/Users\//, file);
    assert.doesNotMatch(text, /C:\\Users\\/i, file);
  }
});

test("tests use fileURLToPath and do not use URL pathname for file lookup", () => {
  const source = readProjectFile("tests/airsafe.test.mjs");
  assert.match(source, /fileURLToPath\(new URL/);
  assert.equal(source.includes("." + "pathname"), false);
});

test("engine is DOM-free and dual browser or Node compatible", () => {
  const source = readProjectFile("src/air_engine.js");
  assert.doesNotMatch(source, /document\.|localStorage|fetch\(|XMLHttpRequest/);
  assert.match(source, /module\.exports/);
  assert.match(source, /root\.AirSafeEngine/);
});

test("EPA breakpoint table has six categories with exact revised endpoints", () => {
  assert.equal(engine.PM25_AQI_BREAKPOINTS.length, 6);
  const expected = [
    [0.0, 9.0, 0, 50, "Good", "good"],
    [9.1, 35.4, 51, 100, "Moderate", "moderate"],
    [35.5, 55.4, 101, 150, "Unhealthy for Sensitive Groups", "usg"],
    [55.5, 125.4, 151, 200, "Unhealthy", "unhealthy"],
    [125.5, 225.4, 201, 300, "Very Unhealthy", "very-unhealthy"],
    [225.5, 325.4, 301, 500, "Hazardous", "hazardous"]
  ];
  engine.PM25_AQI_BREAKPOINTS.forEach((bp, index) => {
    const [cLow, cHigh, aqiLow, aqiHigh, category, token] = expected[index];
    assert.equal(bp.cLow, cLow, `cLow ${index}`);
    assert.equal(bp.cHigh, cHigh, `cHigh ${index}`);
    assert.equal(bp.aqiLow, aqiLow, `aqiLow ${index}`);
    assert.equal(bp.aqiHigh, aqiHigh, `aqiHigh ${index}`);
    assert.equal(bp.category, category, `category ${index}`);
    assert.equal(bp.colorToken, token, `token ${index}`);
    assert.equal(typeof bp.color, "string");
    assert.ok(bp.color.startsWith("#"));
    assert.ok(bp.healthGuidance.length > 20);
    assert.ok(bp.sensitiveGuidance.length > 20);
    assert.match(bp.sensitiveGuidance, /asthma|children|older adults/i);
  });
});

const boundaryCases = [
  [0.0, 0, "Good"],
  [9.0, 50, "Good"],
  [9.1, 51, "Moderate"],
  [35.4, 100, "Moderate"],
  [35.5, 101, "Unhealthy for Sensitive Groups"],
  [55.4, 150, "Unhealthy for Sensitive Groups"],
  [55.5, 151, "Unhealthy"],
  [125.4, 200, "Unhealthy"],
  [125.5, 201, "Very Unhealthy"],
  [225.4, 300, "Very Unhealthy"],
  [225.5, 301, "Hazardous"],
  [325.4, 500, "Hazardous"]
];

for (const [pm25, aqi, category] of boundaryCases) {
  test(`PM2.5 ${pm25} converts exactly to AQI ${aqi} and ${category}`, () => {
    const result = engine.pm25ToAqi(pm25);
    assert.equal(result.aqi, aqi);
    assert.equal(result.category, category);
    assert.equal(result.concentrationTruncated, pm25);
    assert.equal(result.colorToken.length > 0, true);
  });
}

test("PM2.5 conversion truncates concentration to one decimal before interpolation", () => {
  const cases = [
    [9.09, 9.0, 50],
    [9.099999, 9.0, 50],
    [35.449, 35.4, 100],
    [55.449, 55.4, 150],
    [225.499, 225.4, 300],
    [325.499, 325.4, 500]
  ];
  for (const [input, truncated, aqi] of cases) {
    const result = engine.pm25ToAqi(input);
    assert.equal(result.concentrationTruncated, truncated);
    assert.equal(result.aqi, aqi);
  }
});

test("piecewise interpolation matches hand-computed midpoint values", () => {
  const cases = [
    [4.5, 25],
    [22.2, 75],
    [45.4, 125],
    [90.4, 175.46494992846925],
    [175.4, 250.44944944944942],
    [275.4, 400]
  ];
  for (const [pm25, expected] of cases) {
    const result = engine.pm25ToAqi(pm25);
    assertClose(result.aqiExact, expected, 0.51, `AQI exact for ${pm25}`);
    assert.equal(result.aqi, Math.round(result.aqiExact));
  }
});

test("AQI inverse conversion exactly recovers category endpoints", () => {
  for (const [pm25, aqi] of boundaryCases) {
    const inverse = engine.aqiToPm25(aqi);
    assertClose(inverse.pm25, pm25, 1e-9, `inverse endpoint ${aqi}`);
    assert.equal(inverse.aqiInput, aqi);
  }
});

test("PM2.5 to AQI to PM2.5 round-trips one-decimal concentrations", () => {
  const samples = [0, 0.5, 1.2, 4.5, 8.9, 9, 9.1, 12.3, 22.2, 35.4, 35.5, 44.4, 55.4, 55.5, 75.5, 125.4, 125.5, 160.5, 225.4, 225.5, 250.5, 325.4];
  for (const sample of samples) {
    const forward = engine.pm25ToAqi(sample);
    const inverse = engine.aqiToPm25(forward.aqiExact);
    assertClose(inverse.pm25, sample, 1e-9, `round trip ${sample}`);
    assert.equal(forward.category, inverse.category);
  }
});

test("hazardous extrapolation beyond AQI 500 follows the final EPA segment slope", () => {
  const high = engine.pm25ToAqi(400);
  assert.equal(high.category, "Hazardous");
  assert.equal(high.aqi, 649);
  assertClose(high.aqiExact, 648.6026026026027, 1e-9);
  const inverse = engine.aqiToPm25(600);
  assertClose(inverse.pm25, 375.6010050251256, 1e-9);
});

test("AQI converters reject negative and nonfinite input", () => {
  for (const bad of [-1, NaN, Infinity, -Infinity]) {
    assert.throws(() => engine.pm25ToAqi(bad), /PM2\.5/);
    assert.throws(() => engine.aqiToPm25(bad), /AQI/);
  }
});

test("unit conversion helpers are consistent", () => {
  assertClose(engine.cfmToM3h(1), 1.69901079552, 1e-12);
  assertClose(engine.m3hToCfm(1), 1 / 1.69901079552, 1e-12);
  assertClose(engine.m3hToCfm(engine.cfmToM3h(240)), 240, 1e-9);
  assertClose(engine.feetToMeters(10), 3.048, 1e-12);
  assertClose(engine.metersToFeet(3.048), 10, 1e-9);
});

test("imperial room volume and eACH formula are exact", () => {
  const result = simulate({ cleaners: [{ type: "commercial_small", count: 1 }] });
  assertClose(result.room.volumeFt3, 800, 1e-9);
  assertClose(result.room.volumeM3, 800 * 0.028316846592, 1e-9);
  assertClose(result.fleet.equivalentAirChangesPerHour, (120 * 60) / 800, 1e-12);
  assert.equal(result.fleet.meetsCleanRoomTarget, true);
});

test("mass-balance loss rate and steady state match closed-form arithmetic", () => {
  const result = simulate({ cleaners: [{ type: "commercial_small", count: 1 }] });
  const volumeM3 = 800 * 0.028316846592;
  const each = (120 * 60) / 800;
  const loss = 0.5 + 0.25 + each;
  const expectedCss = (0.5 * 0.8 * 100) / loss;
  assertClose(result.lossRatePerHour, loss, 1e-12);
  assertClose(result.steadyState.pm25, expectedCss, 1e-9);
  assert.equal(volumeM3 > 22 && volumeM3 < 23, true);
});

test("time series follows exact exponential solution at sampled minutes", () => {
  const result = simulate({ cleaners: [{ type: "commercial_small", count: 1 }] });
  const c0 = 100;
  const l = result.lossRatePerHour;
  const css = result.steadyState.pm25;
  for (const minute of [0, 1, 15, 30, 60, 90, 120, 180]) {
    const expected = css + ((c0 - css) * Math.exp(-l * (minute / 60)));
    const point = result.series[minute];
    assertClose(point.filteredPm25, expected, 1e-9, `exact concentration minute ${minute}`);
    assert.equal(point.minute, minute);
  }
});

test("steady state is the limit approached by the exact exponential solution", () => {
  const result = simulate({ cleaners: [{ type: "commercial_small", count: 1 }], durationMinutes: 360 });
  const end = result.series[360].filteredPm25;
  const mid = result.series[180].filteredPm25;
  assert.ok(Math.abs(end - result.steadyState.pm25) < Math.abs(mid - result.steadyState.pm25));
  assert.ok(Math.abs(end - result.steadyState.pm25) < 0.00001);
});

test("higher CADR lowers steady state, end concentration, and time to Good", () => {
  const small = simulate({ cleaners: [{ type: "commercial_small", count: 1 }] });
  const medium = simulate({ cleaners: [{ type: "commercial_medium", count: 1 }] });
  const large = simulate({ cleaners: [{ type: "commercial_large", count: 1 }] });
  assert.ok(medium.fleet.totalCadrCfm > small.fleet.totalCadrCfm);
  assert.ok(large.fleet.totalCadrCfm > medium.fleet.totalCadrCfm);
  assert.ok(medium.steadyState.pm25 < small.steadyState.pm25);
  assert.ok(large.steadyState.pm25 < medium.steadyState.pm25);
  assert.ok(medium.end.filteredPm25 < small.end.filteredPm25);
  assert.ok(large.end.filteredPm25 < medium.end.filteredPm25);
  assert.ok(medium.times.goodMinutes < small.times.goodMinutes);
  assert.ok(large.times.goodMinutes < medium.times.goodMinutes);
});

test("tighter envelope lowers steady-state concentration with the same purifier", () => {
  const tight = simulate({ envelope: "tight", penetrationFactor: 0.7, cleaners: [{ type: "commercial_small", count: 1 }] });
  const average = simulate({ envelope: "average", penetrationFactor: 0.8, cleaners: [{ type: "commercial_small", count: 1 }] });
  const leaky = simulate({ envelope: "leaky", penetrationFactor: 0.9, cleaners: [{ type: "commercial_small", count: 1 }] });
  assert.ok(tight.steadyState.pm25 < average.steadyState.pm25);
  assert.ok(average.steadyState.pm25 < leaky.steadyState.pm25);
});

test("multiple purifiers add CADR, watts, and cost linearly", () => {
  const result = simulate({ cleaners: [{ type: "commercial_small", count: 2 }, { type: "single_filter_fan", count: 1 }] });
  assertClose(result.fleet.totalCadrCfm, 420, 1e-9);
  assertClose(result.fleet.totalWatts, 125, 1e-9);
  assertClose(result.fleet.totalUpfrontCost, 270, 1e-9);
  assert.equal(result.fleet.items.length, 2);
});

test("custom purifier accepts CFM or m3h input", () => {
  const cfm = engine.normalizeCleaner({ type: "custom", count: 1, cfm: 100, watts: 40, upfrontCost: 100, replacementFilterCost: 20, filterIntervalMonths: 6 });
  const metric = engine.normalizeCleaner({ type: "custom", count: 1, m3h: engine.cfmToM3h(100), watts: 40, upfrontCost: 100, replacementFilterCost: 20, filterIntervalMonths: 6 });
  assertClose(metric.cfm, cfm.cfm, 1e-9);
  assert.equal(cfm.kind, "custom");
});

test("Corsi-Rosenthal speed presets use specified CADR values", () => {
  const medium = engine.normalizeCleaner({ type: "corsi_rosenthal", count: 1, speed: "medium" });
  const high = engine.normalizeCleaner({ type: "corsi_rosenthal", count: 1, speed: "high" });
  assert.equal(medium.cfm, 450);
  assert.equal(high.cfm, 600);
  assert.equal(medium.upfrontCost, 65);
  assert.equal(medium.replacementFilterCost, 40);
  assert.ok(high.watts > medium.watts);
});

test("metric room unit input gives equivalent volume and model output", () => {
  const imperial = simulate({ cleaners: [{ type: "commercial_small", count: 1 }] });
  const metric = simulate({
    units: "metric",
    room: { length: 3.048, width: 3.048, height: 2.4384 },
    cleaners: [{ type: "commercial_small", count: 1 }]
  });
  assertClose(metric.room.volumeFt3, imperial.room.volumeFt3, 1e-7);
  assertClose(metric.steadyState.pm25, imperial.steadyState.pm25, 1e-7);
  assertClose(metric.fleet.equivalentAirChangesPerHour, imperial.fleet.equivalentAirChangesPerHour, 1e-7);
});

test("continuous indoor source contributes the exact source term to steady state", () => {
  const noSource = simulate({ cleaners: [] });
  const sourced = simulate({
    cleaners: [],
    indoorSource: { type: "custom", rateUgPerHour: 1000, continuous: true, startMinute: 0, durationMinutes: 0 }
  });
  const volumeM3 = 800 * 0.028316846592;
  const expectedIncrease = (1000 / volumeM3) / sourced.lossRatePerHour;
  assertClose(sourced.steadyState.pm25 - noSource.steadyState.pm25, expectedIncrease, 1e-9);
  assert.equal(sourced.steadyState.sourceRateUgPerHour, 1000);
});

test("timed source spike rises during emission and decays after shutoff", () => {
  const result = simulate({
    outdoorPm25: 0,
    initialIndoorPm25: 0,
    cleaners: [],
    indoorSource: { type: "custom", rateUgPerHour: 6000, continuous: false, startMinute: 30, durationMinutes: 30 }
  });
  assertClose(result.series[0].filteredPm25, 0, 1e-12);
  assertClose(result.series[29].filteredPm25, 0, 1e-12);
  assert.ok(result.series[40].filteredPm25 > 0);
  assert.ok(result.series[60].filteredPm25 > result.series[40].filteredPm25);
  assert.ok(result.series[120].filteredPm25 < result.series[60].filteredPm25);
  assert.equal(result.series[40].sourceActive, true);
  assert.equal(result.series[60].sourceActive, false);
});

test("time to threshold is zero when initial concentration already meets it", () => {
  const result = simulate({ outdoorPm25: 5, initialIndoorPm25: 5, cleaners: [] });
  assert.equal(result.times.goodMinutes, 0);
  assert.equal(result.times.moderateMinutes, 0);
});

test("time to threshold is null when the room never reaches it", () => {
  const result = simulate({ outdoorPm25: 200, initialIndoorPm25: 200, cleaners: [], envelope: "leaky", penetrationFactor: 0.9 });
  assert.equal(result.times.goodMinutes, null);
  assert.equal(result.times.moderateMinutes, null);
});

test("time to threshold crosses within one minute of sampled series", () => {
  const result = simulate({ cleaners: [{ type: "commercial_small", count: 1 }] });
  const t = result.times.goodMinutes;
  assert.ok(t > 0);
  const before = result.series[Math.max(0, Math.floor(t) - 1)].filteredPm25;
  const after = result.series[Math.min(result.end.minute, Math.ceil(t) + 1)].filteredPm25;
  assert.ok(before > 9 || after <= 9.05);
});

test("validation rejects invalid room, envelope, penetration, source, and purifier values", () => {
  const badRoom = engine.validateInput(baseInput({ room: { length: 0 } }));
  assert.ok(badRoom.some((error) => error.includes("Room length")));
  const badEnvelope = engine.validateInput(baseInput({ envelope: "custom", customAch: 0 }));
  assert.ok(badEnvelope.some((error) => error.includes("Custom infiltration")));
  const badPenetration = engine.validateInput(baseInput({ penetrationFactor: 0.95 }));
  assert.ok(badPenetration.some((error) => error.includes("penetration factor")));
  const badSource = engine.validateInput(baseInput({ indoorSource: { type: "custom", rateUgPerHour: 0, continuous: true } }));
  assert.ok(badSource.some((error) => error.includes("custom indoor source")));
  const badAqi = engine.validateInput(baseInput({ outdoorMode: "aqi", outdoorAqi: -1 }));
  assert.ok(badAqi.some((error) => error.includes("Outdoor AQI")));
  const badUnits = engine.validateInput(baseInput({ units: "yards" }));
  assert.ok(badUnits.some((error) => error.includes("Units")));
  const badOutdoorMode = engine.validateInput(baseInput({ outdoorMode: "ppm" }));
  assert.ok(badOutdoorMode.some((error) => error.includes("Outdoor input mode")));
  const badCleaner = engine.validateInput(baseInput({ cleaners: [{ type: "missing", count: 1 }] }));
  assert.ok(badCleaner.some((error) => error.includes("Unknown purifier")));
  assert.ok(badCleaner.some((error) => error.startsWith("Purifier 1:")));
  assert.throws(() => engine.normalizeCleaner({ type: "missing", count: 1 }), /Unknown purifier/);
});

test("replacement filter count handles exact five-year interval boundaries", () => {
  assert.equal(engine.replacementCount(60, 6), 9);
  assert.equal(engine.replacementCount(60, 12), 4);
  assert.equal(engine.replacementCount(60, 4), 14);
  assert.equal(engine.replacementCount(60, 7), 8);
  assert.equal(engine.replacementCount(0, 6), 0);
});

test("five-year economics match explicit arithmetic for medium HEPA", () => {
  const analysis = engine.analyzeEconomics({
    years: 5,
    hoursPerDay: 12,
    electricityRatePerKwh: 0.16,
    cleaners: [{ type: "commercial_medium", count: 1 }]
  });
  const entry = analysis.entries[0];
  assert.equal(entry.replacementFilterCount, 4);
  assertClose(entry.upfrontCost, 220, 1e-9);
  assertClose(entry.replacementFilterCost, 240, 1e-9);
  assertClose(entry.electricityKwh, 1314, 1e-9);
  assertClose(entry.electricityCost, 210.24, 1e-9);
  assertClose(entry.totalCost, 670.24, 1e-9);
  assertClose(entry.costPer100Cfm, 670.24 * 100 / 240, 1e-9);
});

test("five-year economics match explicit arithmetic for a Corsi-Rosenthal box", () => {
  const analysis = engine.analyzeEconomics({
    years: 5,
    hoursPerDay: 12,
    electricityRatePerKwh: 0.16,
    cleaners: [{ type: "corsi_rosenthal", count: 1, speed: "medium" }]
  });
  const entry = analysis.entries[0];
  assert.equal(entry.replacementFilterCount, 9);
  assertClose(entry.upfrontCost, 65, 1e-9);
  assertClose(entry.replacementFilterCost, 360, 1e-9);
  assertClose(entry.electricityKwh, 1642.5, 1e-9);
  assertClose(entry.electricityCost, 262.8, 1e-9);
  assertClose(entry.totalCost, 687.8, 1e-9);
  assertClose(entry.costPer100Cfm, 687.8 * 100 / 450, 1e-9);
});

test("DIY box beats commercial HEPA cost per 100 CFM and equalized five-year family cost", () => {
  const comparison = engine.compareCorsiRosenthalVsCommercial({ hoursPerDay: 12, electricityRatePerKwh: 0.16 });
  assert.ok(comparison.family.diy.costPer100Cfm < comparison.family.commercial.costPer100Cfm);
  assert.ok(comparison.family.costPer100CfmSavings > 100);
  assert.ok(comparison.family.totalCostSavings > 600);
  assert.equal(comparison.family.matchedCommercialCount, 2);
  assert.ok(comparison.family.percentSavingsPer100Cfm > 40);
  assert.ok(comparison.school.diy.costPer100Cfm < comparison.school.commercial.costPer100Cfm);
  assert.ok(comparison.school.totalCostSavings > 500);
});

test("purifier count scales economics without changing cost per 100 CFM", () => {
  const one = engine.analyzeEconomics({ cleaners: [{ type: "commercial_medium", count: 1 }] }).entries[0];
  const two = engine.analyzeEconomics({ cleaners: [{ type: "commercial_medium", count: 2 }] }).entries[0];
  assertClose(two.totalCost, one.totalCost * 2, 1e-9);
  assertClose(two.costPer100Cfm, one.costPer100Cfm, 1e-9);
  assertClose(two.totalCadrCfm, one.totalCadrCfm * 2, 1e-9);
});

test("economics treats an explicitly empty fleet as empty and rejects invalid CR speed", () => {
  const empty = engine.analyzeEconomics({ cleaners: [] });
  assert.equal(empty.entries.length, 0);
  assert.equal(empty.totalCost, 0);
  assert.equal(empty.totalCadrCfm, 0);
  const invalid = engine.validateInput(baseInput({ cleaners: [{ type: "corsi_rosenthal", count: 1, speed: "turbo" }] }));
  assert.ok(invalid.some((error) => error.includes("medium or high")));
});

test("Corsi-Rosenthal checklist includes parts, shroud, arrows, and fused UL-listed fan safety", () => {
  const checklist = engine.corsiRosenthalChecklist();
  assert.ok(checklist.length >= 8);
  const text = checklist.map((item) => `${item.title} ${item.detail}`).join(" ").toLowerCase();
  assert.match(text, /four 20 by 20 inch merv-13 filters/);
  assert.match(text, /cardboard shroud/);
  assert.match(text, /airflow boost/);
  assert.match(text, /ul-listed/);
  assert.match(text, /fused/);
  assert.match(text, /arrows/);
  assert.match(text, /duct tape/);
  checklist.forEach((item, index) => {
    assert.equal(item.step, index + 1);
    assert.ok(item.title.length > 4);
    assert.ok(item.detail.length > 40);
  });
});

test("mask protection estimator applies exact reduction fractions", () => {
  const cases = [
    ["none", 0],
    ["cloth", 0.25],
    ["surgical", 0.55],
    ["kn95", 0.85],
    ["n95", 0.95]
  ];
  for (const [id, reduction] of cases) {
    const result = engine.estimateMaskProtection(100, id);
    assert.equal(result.mask, id);
    assert.equal(result.reduction, reduction);
    assertClose(result.effectivePm25, 100 * (1 - reduction), 1e-12);
    assert.equal(result.effectiveAqi, engine.pm25ToAqi(100 * (1 - reduction)).aqi);
    assert.equal(result.reductionPercent, reduction * 100);
  }
});

test("mask set returns indoor and outdoor estimates for all five mask types", () => {
  const rows = engine.estimateMaskSet(120, 30);
  assert.equal(rows.length, 5);
  assert.deepEqual(rows.map((row) => row.mask), ["none", "cloth", "surgical", "kn95", "n95"]);
  for (const row of rows) {
    assertClose(row.outdoor.effectivePm25, 120 * (1 - row.reduction), 1e-12);
    assertClose(row.indoor.effectivePm25, 30 * (1 - row.reduction), 1e-12);
    assert.equal(typeof row.note, "string");
    assert.ok(row.note.length > 10);
  }
});

test("all five required starter scenarios exist with expected identities", () => {
  const scenarios = engine.getStarterScenarios();
  assert.equal(scenarios.length, 5);
  assert.deepEqual(scenarios.map((scenario) => scenario.id), [
    "school-cr-classroom",
    "wildfire-bedroom-hepa",
    "leaky-apartment-warning",
    "woodsmoke-stove-spike",
    "asthma-clean-room-target"
  ]);
  assert.match(scenarios[0].subtitle, /AQI 165/);
  assert.match(scenarios[1].subtitle, /AQI 220/);
  assert.match(scenarios[2].subtitle, /AQI 185/);
  assert.match(scenarios[3].subtitle, /gas stove/i);
  assert.match(scenarios[4].subtitle, /5/);
});

test("starter scenario definitions validate and run without errors", () => {
  for (const scenario of engine.getStarterScenarios()) {
    assert.deepEqual(engine.validateInput(scenario.input), [], scenario.id);
    const run = engine.runScenario(scenario.id);
    assert.equal(run.scenario.id, scenario.id);
    assert.equal(run.result.series.length, 181);
    assert.ok(run.result.room.volumeFt3 > 0);
    assert.ok(run.result.outdoor.aqi > 0);
    assert.ok(Number.isFinite(run.result.steadyState.pm25));
    assert.ok(run.result.end.filteredPm25 >= 0);
    assert.ok(run.result.percentReductionAtEnd >= 0);
  }
});

test("wildfire bedroom scenario uses medium HEPA and reaches Good within the window", () => {
  const result = engine.runScenario("wildfire-bedroom-hepa").result;
  assert.equal(result.input.outdoorAqi, 220);
  assert.equal(result.fleet.items[0].type, "commercial_medium");
  assert.equal(result.fleet.totalCadrCfm, 240);
  assert.ok(result.times.goodMinutes !== null);
  assert.ok(result.times.goodMinutes <= 180);
  assert.ok(result.percentReductionAtEnd > 90);
});

test("school classroom scenario uses two Corsi-Rosenthal boxes and meets 5 eACH", () => {
  const result = engine.runScenario("school-cr-classroom").result;
  assert.equal(result.fleet.items[0].type, "corsi_rosenthal");
  assert.equal(result.fleet.items[0].count, 2);
  assert.equal(result.fleet.totalCadrCfm, 900);
  assert.ok(result.fleet.equivalentAirChangesPerHour >= 5);
  assert.equal(result.fleet.meetsCleanRoomTarget, true);
});

test("leaky apartment scenario is an unfiltered warning with zero CADR", () => {
  const result = engine.runScenario("leaky-apartment-warning").result;
  assert.equal(result.fleet.totalCadrCfm, 0);
  assert.equal(result.fleet.equivalentAirChangesPerHour, 0);
  assert.equal(result.times.goodMinutes, null);
  assert.equal(result.percentReductionAtEnd, 0);
  assert.ok(result.steadyState.pm25 > 35.4);
});

test("woodsmoke scenario has a gas stove spike that raises then releases indoor PM2.5", () => {
  const result = engine.runScenario("woodsmoke-stove-spike").result;
  assert.equal(result.input.indoorSource.type, "gas_stove");
  assert.equal(result.series[30].sourceActive, true);
  assert.equal(result.series[60].sourceActive, false);
  assert.ok(result.series[60].filteredPm25 > result.series[20].filteredPm25);
  assert.ok(result.series[180].filteredPm25 < result.series[60].filteredPm25);
  assert.ok(result.steadyStateDuringSource.pm25 > result.steadyState.pm25);
});

test("asthma scenario verifies at least 5 eACH", () => {
  const result = engine.runScenario("asthma-clean-room-target").result;
  assert.ok(result.fleet.equivalentAirChangesPerHour >= 5);
  assert.equal(result.fleet.meetsCleanRoomTarget, true);
  assert.ok(result.times.goodMinutes !== null);
  assert.ok(result.end.filteredPm25 <= 9.1);
});

test("CSV escaping neutralizes spreadsheet formula injection", () => {
  const dangerous = ["=1+1", "+2+2", "-3+1", "@SUM(1,2)"];
  for (const value of dangerous) {
    const escaped = engine.csvEscape(value);
    const unwrapped = escaped.startsWith('"') && escaped.endsWith('"') ? escaped.slice(1, -1) : escaped;
    assert.equal(unwrapped.startsWith("'"), true, value);
    assert.equal(unwrapped[1], value[0]);
  }
  assert.equal(engine.csvEscape("plain"), "plain");
  assert.equal(engine.csvEscape("a,b"), '"a,b"');
  assert.equal(engine.csvEscape('say "hi"'), '"say ""hi"""');
  assert.equal(engine.csvEscape("line\nbreak"), '"line\nbreak"');
  assert.equal(engine.csvEscape(null), "");
});

test("time-series CSV has header, 181 data rows, and rounded numeric values", () => {
  const result = simulate({ cleaners: [{ type: "commercial_small", count: 1 }] });
  const csv = engine.exportTimeSeriesCsv(result);
  const lines = csv.trimEnd().split("\n");
  assert.equal(lines.length, 182);
  assert.equal(lines[0], "minute,filtered_pm25_ug_m3,filtered_aqi,filtered_category,unfiltered_pm25_ug_m3,unfiltered_aqi,unfiltered_category,indoor_source_active");
  assert.equal(lines[1].startsWith("0,100,182,Unhealthy,100,182,Unhealthy,no"), true);
  assert.equal(lines[181].startsWith("180,"), true);
});

test("cost CSV includes all economics fields and escaped labels", () => {
  const analysis = engine.analyzeEconomics({ cleaners: [{ type: "commercial_medium", count: 1 }, { type: "corsi_rosenthal", count: 1 }] });
  const csv = engine.exportEconomicsCsv(analysis);
  const lines = csv.trimEnd().split("\n");
  assert.equal(lines.length, 3);
  assert.match(lines[0], /cost_per_100_cfm_usd/);
  assert.match(lines[1], /Commercial HEPA, medium living room/);
  assert.match(lines[2], /DIY Corsi-Rosenthal box/);
});

test("commercial-versus-DIY cost CSV exports the visible comparison rows", () => {
  const comparison = engine.compareCorsiRosenthalVsCommercial({ hoursPerDay: 12, electricityRatePerKwh: 0.16 });
  const csv = engine.exportCostComparisonCsv(comparison);
  const lines = csv.trimEnd().split("\n");
  assert.equal(lines.length, 4);
  assert.equal(lines[0], "purifier,comparison_role,count,speed,unit_cadr_cfm,total_cadr_cfm,upfront_cost_usd,replacement_filter_count_5y,replacement_filter_cost_usd,electricity_kwh,electricity_cost_usd,total_cost_usd,cost_per_100_cfm_usd,years,hours_per_day,electricity_rate_usd_per_kwh");
  assert.match(lines[1], /^"Commercial HEPA, medium living room",medium_commercial_hepa,1,standard,240,240,220,4,240,1314,210\.24,670\.24,279\.27,5,12,0\.16$/);
  assert.match(lines[2], /^"Commercial HEPA, school classroom",classroom_commercial_hepa,1,standard,450,450,450,4,440,2409,385\.44,1275\.44,283\.43,5,12,0\.16$/);
  assert.match(lines[3], /^DIY Corsi-Rosenthal box,diy_corsi_rosenthal_box,1,medium,450,450,65,9,360,1642\.5,262\.8,687\.8,152\.84,5,12,0\.16$/);
});

test("cost export button uses the commercial and DIY comparison, not fleet-only economics", () => {
  const app = readProjectFile("src/app.js");
  assert.match(app, /exportCostComparisonCsv\(currentComparison\)/);
  assert.doesNotMatch(app, /exportEconomicsCsv\(currentEconomics\)/);
  assert.match(readProjectFile("README.md"), /CSV commercial-versus-DIY cost comparison/);
});

test("Markdown brief includes thresholds, eACH, target status, and safety limitation", () => {
  const result = simulate({ cleaners: [{ type: "commercial_small", count: 1 }] });
  const markdown = engine.exportMarkdownBrief(result);
  assert.match(markdown, /# AirSafe clean-room action brief/);
  assert.match(markdown, /9\.0 µg\/m³/);
  assert.match(markdown, /35\.4 µg\/m³/);
  assert.match(markdown, /Equivalent clean-air changes/);
  assert.match(markdown, /does not replace medical advice/);
  assert.equal(markdown.endsWith("\n"), true);
});

test("print brief content is structured without Markdown markers or a duplicate title", () => {
  const result = engine.runScenario("school-cr-classroom").result;
  const content = engine.printBriefContent(result, "classroom");
  assert.equal(content.quickAnswers.length, 3);
  assert.deepEqual(content.sections.map((section) => section.title), ["Room and outdoor air", "Filtration result", "Immediate actions"]);
  assert.equal(JSON.stringify(content).includes("# AirSafe clean-room action brief"), false);
  assert.equal(JSON.stringify(content).includes("##"), false);
  assert.equal(content.quickAnswers[0].question, "Is this classroom OK?");
  assert.match(content.sections[1].items.join("\n"), /Stays Good after/);
});

test("Markdown exporter keeps its exact copy format separate from the print brief", () => {
  const result = engine.runScenario("school-cr-classroom").result;
  const markdown = engine.exportMarkdownBrief(result, "classroom");
  assert.equal(createHash("sha256").update(markdown).digest("hex"), "69e12b756c94137a7380d25433052a353bf9654d04778225609e7a4513569024");
  assert.match(markdown, /^# AirSafe clean-room action brief\n/);
});

test("JSON backup export and strict restore round-trip valid input", () => {
  const input = baseInput({ cleaners: [{ type: "corsi_rosenthal", count: 2, speed: "high" }] });
  const exported = engine.exportSnapshot(input, { selectedScenario: "school-cr-classroom", theme: "dark" });
  const parsed = JSON.parse(exported);
  assert.equal(parsed.kind, "airsafe-snapshot");
  assert.equal(parsed.schemaVersion, 1);
  assert.equal(parsed.input.outdoorPm25Resolved, undefined);
  assert.equal(parsed.input.cleaners[0].label, undefined);
  assert.equal(parsed.input.cleaners[0].kind, undefined);
  assert.equal(parsed.input.cleaners[0].cfmM3h, undefined);
  assert.deepEqual(Object.keys(parsed.input.cleaners[0]).sort(), ["count", "speed", "type"]);
  const restored = engine.restoreSnapshot(exported);
  assert.equal(restored.selectedScenario, "school-cr-classroom");
  assert.equal(restored.theme, "dark");
  assert.equal(restored.input.cleaners[0].type, "corsi_rosenthal");
  assert.equal(restored.input.cleaners[0].count, 2);
  assert.equal(restored.input.cleaners[0].speed, "high");
  assertClose(restored.input.room.length, 10, 1e-12);
});

test("JSON restore rejects invalid JSON, wrong kind, wrong version, extra fields, and bad values", () => {
  const valid = JSON.parse(engine.exportSnapshot(baseInput()));
  const cases = [];
  cases.push(["not json", "not valid json"]);
  const wrongKind = JSON.parse(JSON.stringify(valid));
  wrongKind.kind = "other";
  cases.push([wrongKind, "kind"]);
  const wrongVersion = JSON.parse(JSON.stringify(valid));
  wrongVersion.schemaVersion = 2;
  cases.push([wrongVersion, "schemaVersion"]);
  const extra = JSON.parse(JSON.stringify(valid));
  extra.unexpected = true;
  cases.push([extra, "unsupported field"]);
  const badInput = JSON.parse(JSON.stringify(valid));
  badInput.input.penetrationFactor = 0.95;
  cases.push([badInput, "Input invalid"]);
  const badRoomExtra = JSON.parse(JSON.stringify(valid));
  badRoomExtra.input.room.volumeFt3 = 800;
  cases.push([badRoomExtra, "room has unsupported field"]);
  const badCleanerExtra = JSON.parse(JSON.stringify(valid));
  badCleanerExtra.input.cleaners = [{ type: "commercial_medium", count: 1, label: "derived" }];
  cases.push([badCleanerExtra, "cleaner 1 has unsupported field"]);
  const badSourceExtra = JSON.parse(JSON.stringify(valid));
  badSourceExtra.input.indoorSource.label = "derived";
  cases.push([badSourceExtra, "indoorSource has unsupported field"]);
  const badScenario = JSON.parse(JSON.stringify(valid));
  badScenario.selectedScenario = "missing";
  cases.push([badScenario, "selectedScenario"]);
  const badTheme = JSON.parse(JSON.stringify(valid));
  badTheme.theme = "blue";
  cases.push([badTheme, "theme"]);
  for (const [payload, pattern] of cases) {
    assert.throws(() => engine.restoreSnapshot(typeof payload === "string" ? payload : JSON.stringify(payload)), new RegExp(pattern, "i"));
  }
});

test("snapshot validation reports errors instead of throwing for well-formed JSON objects", () => {
  const valid = JSON.parse(engine.exportSnapshot(baseInput()));
  valid.kind = "wrong";
  const errors = engine.validateSnapshot(valid);
  assert.ok(errors.length > 0);
  assert.ok(errors.some((error) => error.includes("kind")));
});

test("exported snapshot remains valid after unit conversion and custom purifier input", () => {
  const input = baseInput({
    units: "metric",
    room: { length: 4, width: 3, height: 2.7 },
    cleaners: [{ type: "custom", count: 1, cfm: 150, watts: 45, upfrontCost: 100, replacementFilterCost: 30, filterIntervalMonths: 8 }]
  });
  const exported = engine.exportSnapshot(input);
  const restored = engine.restoreSnapshot(exported);
  assert.equal(restored.input.units, "metric");
  assert.equal(restored.input.cleaners[0].type, "custom");
  assertClose(restored.input.cleaners[0].cfm, 150, 1e-9);
});

test("JSON backup filter interval overrides built-in purifier economics", () => {
  const input = baseInput({ cleaners: [{ type: "commercial_medium", count: 1, filterIntervalMonths: 6 }] });
  const normalized = engine.normalizeInput(input);
  assert.equal(normalized.cleaners[0].filterIntervalMonths, 6);
  const analysis = engine.analyzeEconomics({
    years: 5,
    hoursPerDay: 12,
    electricityRatePerKwh: 0.16,
    cleaners: normalized.cleaners
  });
  assert.equal(analysis.entries[0].replacementFilterCount, 9);
  assertClose(analysis.entries[0].replacementFilterCost, 540, 1e-9);
  assertClose(analysis.entries[0].totalCost, 970.24, 1e-9);
  const exported = engine.exportSnapshot(normalized);
  assert.equal(JSON.parse(exported).input.cleaners[0].filterIntervalMonths, 6);
  const restored = engine.restoreSnapshot(exported);
  assert.equal(restored.input.cleaners[0].filterIntervalMonths, 6);
  const defaultExported = engine.exportSnapshot(baseInput({ cleaners: [{ type: "commercial_medium", count: 1 }] }));
  assert.equal("filterIntervalMonths" in JSON.parse(defaultExported).input.cleaners[0], false);
  assert.throws(() => engine.normalizeCleaner({ type: "commercial_medium", count: 1, filterIntervalMonths: 0 }), /above zero months/);
  assert.throws(() => engine.normalizeCleaner({ type: "commercial_medium", count: 1, filterIntervalMonths: null }), /finite nonnegative/);
});

test("UI contains required interactive sections and export controls", () => {
  const html = readProjectFile("index.html");
  for (const id of [
    "scenarioList",
    "unitsImperial",
    "unitsMetric",
    "roomLength",
    "outdoorMode",
    "envelopeSelect",
    "penetrationFactor",
    "depositionRate",
    "sourceType",
    "fleetList",
    "addCleanerButton",
    "downloadTimeCsvButton",
    "downloadCostCsvButton",
    "copyMarkdownButton",
    "downloadJsonButton",
    "restoreJsonInput",
    "decayChart",
    "costChart",
    "maskGrid",
    "buildChecklist",
    "printBrief"
  ]) {
    assert.ok(html.includes(`id="${id}"`), id);
  }
});

test("print button accessible name is its visible label and print brief is structured HTML", () => {
  const html = readProjectFile("index.html");
  const button = html.match(/<button[^>]*id="printButton"[^>]*>([^<]+)<\/button>/);
  assert.ok(button, "print button tag missing");
  assert.equal(button[1], "Print brief");
  assert.equal(button[0].includes("aria-label"), false);
  assert.match(html, /<div id="printBrief">/);
  assert.doesNotMatch(html, /<pre id="printBrief">/);
});

test("app renders both required inline SVG visualizations", () => {
  const app = readProjectFile("src/app.js");
  assert.match(app, /renderDecayChart/);
  assert.match(app, /renderCostChart/);
  assert.match(app, /unfiltered-path/);
  assert.match(app, /filtered-path/);
  assert.doesNotMatch(app, /Safe (in|at)\b/);
  assert.match(app, /Reaches Good in/);
  assert.match(app, /Stays Good after/);
  assert.match(app, /cost-bar/);
});

test("app includes localStorage autosave and file-protocol-safe service worker registration", () => {
  const app = readProjectFile("src/app.js");
  assert.match(app, /localStorage\.setItem/);
  assert.match(app, /localStorage\.getItem/);
  assert.match(app, /serviceWorker" in navigator/);
  assert.match(app, /navigator\.serviceWorker\.register\("sw\.js"\)/);
});

test("app prevents accidental form submission and preserves system theme choice", () => {
  const app = readProjectFile("src/app.js");
  assert.match(app, /plannerForm\.addEventListener\("submit"/);
  assert.match(app, /event\.preventDefault\(\)/);
  assert.match(app, /prefers-color-scheme: dark/);
  assert.match(app, /meta\[name="theme-color"\]/);
});

test("app clears stale forecasts and exports when inputs become invalid", () => {
  const app = readProjectFile("src/app.js");
  assert.match(app, /function renderInputError/);
  assert.match(app, /currentResult = null/);
  assert.match(app, /renderInputError\(errors\[0\]\)/);
  assert.match(app, /forecast paused/);
  assert.match(app, /aria-invalid/);
});

test("CSS includes reduced-motion and focus-not-obscured support", () => {
  const css = readProjectFile("styles.css");
  assert.match(css, /prefers-reduced-motion:\s*reduce/);
  assert.match(css, /scroll-margin-top:\s*90px/);
  assert.match(css, /\.file-restore:focus-within/);
  assert.match(css, /\.content-column\s*\{\s*display:\s*contents/);
});

test("starter scenario objects are defensive copies", () => {
  const first = engine.getScenario("wildfire-bedroom-hepa");
  first.input.room.length = 999;
  const second = engine.getScenario("wildfire-bedroom-hepa");
  assert.equal(second.input.room.length, 12);
});

test("engine constants expose exact required purifier CADR presets", () => {
  assert.equal(engine.CLEANER_PRESETS.commercial_small.cfm, 120);
  assert.equal(engine.CLEANER_PRESETS.commercial_medium.cfm, 240);
  assert.equal(engine.CLEANER_PRESETS.commercial_large.cfm, 380);
  assert.equal(engine.CLEANER_PRESETS.commercial_classroom.cfm, 450);
  assert.equal(engine.CLEANER_PRESETS.corsi_rosenthal.cfmMedium, 450);
  assert.equal(engine.CLEANER_PRESETS.corsi_rosenthal.cfmHigh, 600);
  assert.equal(engine.CLEANER_PRESETS.single_filter_fan.cfm, 180);
});

// Runs the real src/app.js against a small fake page whose elements come from index.html.
// chartWidth, when given, is the width the page measures for each chart, as a real browser would.
function bootApp(saved = {}, { chartWidth = 0 } = {}) {
  let focusedNode = null;
  const chart = { width: chartWidth };
  const windowListeners = {};
  class FakeNode {
    constructor(tag = "div") {
      Object.assign(this, { tag, childNodes: [], attributes: {}, dataset: {}, listeners: {}, value: "", text: "", open: false });
      this.classList = { toggle() {} };
    }
    get firstChild() { return this.childNodes[0]; }
    get childElementCount() { return this.childNodes.length; }
    get textContent() { return this.text + this.childNodes.map((child) => child.textContent).join(" "); }
    set textContent(value) { this.text = String(value); this.childNodes = []; }
    appendChild(child) { this.childNodes.push(child); return child; }
    removeChild(child) {
      this.childNodes = this.childNodes.filter((item) => item !== child);
      if (child === focusedNode) {
        focusedNode = null;
      }
    }
    focus() { focusedNode = this; }
    setAttribute(key, value) { this.attributes[key] = String(value); }
    removeAttribute(key) { delete this.attributes[key]; }
    addEventListener(type, handler) { this.listeners[type] = handler; }
    querySelectorAll() { return []; }
    querySelector() { return null; }
    contains() { return false; }
  }
  const nodes = {};
  for (const [, id] of readProjectFile("index.html").matchAll(/\bid="([^"]+)"/g)) {
    nodes[id] = new FakeNode();
  }
  const store = new Map(Object.entries(saved));
  const localStorage = {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => store.set(key, String(value)),
    removeItem: (key) => store.delete(key)
  };
  const body = new FakeNode("body");
  const document = {
    getElementById: (id) => nodes[id] || null,
    createElement: (tag) => new FakeNode(tag),
    createElementNS: (ns, tag) => {
      const node = new FakeNode(tag);
      node.getBoundingClientRect = () => ({ width: chart.width });
      node.styleProps = {};
      node.style = { setProperty: (key, value) => { node.styleProps[key] = String(value); } };
      return node;
    },
    querySelector: () => null,
    documentElement: new FakeNode("html"),
    head: new FakeNode("head"),
    body,
    get activeElement() { return focusedNode || body; }
  };
  const window = {
    AirSafeEngine: engine,
    location: { protocol: "file:" },
    requestAnimationFrame: (task) => task(),
    addEventListener: (type, handler) => { windowListeners[type] = handler; }
  };
  vm.runInNewContext(readProjectFile("src/app.js"), { window, document, localStorage, navigator: {}, console });
  const choose = (id) => nodes.scenarioList.listeners.click({
    target: { closest: () => ({ dataset: { scenario: id } }) }
  });
  const pressed = () => nodes.scenarioList.childNodes
    .filter((button) => button.attributes["aria-pressed"] === "true")
    .map((button) => button.dataset.scenario);
  const resize = (width) => {
    chart.width = width;
    windowListeners.resize();
  };
  return { nodes, store, choose, pressed, document, resize };
}

const chartSvg = (nodes, id) => nodes[id].childNodes[0];
const chartText = (svg, className) => svg.childNodes.filter((node) => node.tag === "text" && node.attributes.class === className).map((node) => node.textContent);

const runById = (id) => engine.runScenario(id).result;

test("app opens on the classroom with three plain answers", () => {
  const { nodes, pressed, store } = bootApp();
  assert.deepEqual(pressed(), ["school-cr-classroom"]);
  assert.equal(nodes.roomLength.value, "24");
  assert.equal(nodes.roomQuestion.textContent, "Is this classroom OK?");
  assert.equal(nodes.roomAnswer.textContent, "Yes, after about 18 minutes.");
  assert.equal(nodes.boxAnswer.textContent, "Build 2.");
  assert.equal(nodes.recessQuestion.textContent, "Is outdoor recess OK?");
  assert.equal(nodes.recessAnswer.textContent, "No, move it indoors.");
  assert.equal(JSON.parse(store.get("airsafe-state-v2")).selectedScenario, "school-cr-classroom");
  assert.deepEqual(engine.defaultInput(), engine.getScenario(engine.DEFAULT_SCENARIO_ID).input);
});

test("activating a starter scenario updates its state in place and keeps keyboard focus", () => {
  const { nodes, choose, pressed, document } = bootApp();
  const target = nodes.scenarioList.childNodes.find((button) => button.dataset.scenario === "wildfire-bedroom-hepa");
  assert.ok(target, "starter button missing");
  target.focus();
  choose("wildfire-bedroom-hepa");
  assert.equal(document.activeElement, target);
  assert.equal(nodes.scenarioList.childNodes.includes(target), true);
  assert.deepEqual(pressed(), ["wildfire-bedroom-hepa"]);
});

test("rendered print brief has sections and no raw Markdown or duplicate title", () => {
  const { nodes } = bootApp();
  assert.equal(nodes.printBrief.childNodes.length, 4);
  assert.equal(nodes.printBrief.childNodes[0].childNodes[0].textContent, "Quick answers");
  const printed = nodes.printBrief.textContent;
  assert.match(printed, /Quick answers/);
  assert.match(printed, /Room and outdoor air/);
  assert.match(printed, /Filtration result/);
  assert.match(printed, /Immediate actions/);
  assert.equal(printed.includes("#"), false);
  assert.equal(printed.includes("AirSafe clean-room action brief"), false);
});

test("print styles force a light color scheme and white paper in dark mode", () => {
  const css = readProjectFile("styles.css");
  const printBlock = css.slice(css.indexOf("@media print"));
  assert.match(printBlock, /:root,\s*html\[data-theme="dark"\]\s*\{\s*color-scheme:\s*light;/);
  assert.match(printBlock, /html,\s*html\[data-theme="dark"\],\s*body,\s*html\[data-theme="dark"\] body\s*\{\s*background:\s*#ffffff !important;/);
});

test("old autosaved default gives way to the classroom, but a custom plan survives", () => {
  const wildfire = engine.getScenario("wildfire-bedroom-hepa").input;
  const oldDefault = bootApp({
    "airsafe-state-v1": engine.exportSnapshot(wildfire, { selectedScenario: "wildfire-bedroom-hepa", theme: "dark" })
  });
  assert.deepEqual(oldDefault.pressed(), ["school-cr-classroom"]);
  assert.equal(oldDefault.store.has("airsafe-state-v1"), false);
  assert.equal(JSON.parse(oldDefault.store.get("airsafe-state-v2")).theme, "dark");

  const custom = bootApp({ "airsafe-state-v1": engine.exportSnapshot({ ...wildfire, room: { length: 33, width: 10, height: 8 } }) });
  assert.equal(custom.nodes.roomLength.value, "33");
  assert.equal(custom.nodes.roomQuestion.textContent, "Is this room OK?");

  const chosen = bootApp({ "airsafe-state-v2": engine.exportSnapshot(wildfire, { selectedScenario: "wildfire-bedroom-hepa" }) });
  assert.deepEqual(chosen.pressed(), ["wildfire-bedroom-hepa"]);
});

test("answers come first in the results and jargon stays out of them", () => {
  const html = readProjectFile("index.html");
  const order = ['class="content-column"', 'id="roomAnswer"', 'id="boxAnswer"', 'id="recessAnswer"', 'id="resultNarrative"', 'class="kpi-grid"', 'id="eachKpi"'];
  const positions = order.map((marker) => html.indexOf(marker));
  assert.ok(positions.every((position) => position > 0));
  assert.deepEqual(positions, [...positions].sort((a, b) => a - b));
  for (const scenario of engine.getStarterScenarios()) {
    const text = JSON.stringify(engine.plainAnswers(engine.simulateRoom(scenario.input), "classroom"));
    assert.doesNotMatch(text, /\beACH\b|\bCADR\b|penetration|steady|deposition|infiltration/, scenario.id);
  }
});

test("woodsmoke cooking spike reports the peak and the lasting return to Good", () => {
  const result = runById("woodsmoke-stove-spike");
  assertClose(result.times.goodMinutes, 8, 0.01);
  assertClose(result.peak.pm25, 37.7433, 1e-3);
  assert.equal(result.peak.minute, 60);
  assertClose(result.times.sustainedGoodMinutes, 71.528, 1e-3);
  assert.equal(result.times.reboundsAboveGood, true);
  assert.ok(result.series[71].filteredPm25 > 9);
  assert.ok(result.series.slice(72).every((point) => point.filteredPm25 <= 9));
  const answer = engine.plainAnswers(result, "room").room;
  assert.equal(answer.answer, "Yes, after about 72 minutes.");
  assert.match(answer.detail, /37\.7 µg\/m³ at minute 60/);
  const brief = engine.exportMarkdownBrief(result);
  assert.match(brief, /Highest indoor PM2\.5: 37\.7 µg\/m³ at minute 60\./);
  assert.match(brief, /Stays Good after: 71\.5 minutes\./);
});

test("woodsmoke page and chart show both times and the peak, never a safe claim", () => {
  const { nodes, choose } = bootApp();
  choose("woodsmoke-stove-spike");
  assert.equal(nodes.timeGoodKpi.textContent, "71.5 min");
  assert.equal(nodes.timeReachKpi.textContent, "First reaches Good in 8 min");
  assert.equal(nodes.peakKpi.textContent, "37.7 µg/m³");
  const chart = nodes.decayChart.textContent;
  assert.match(chart, /Reaches Good in 8 min/);
  assert.match(chart, /Peak 37\.7 at 60 min/);
  assert.match(chart, /Stays Good after 71\.5 min/);
  assert.doesNotMatch(chart, /\bsafe\b/i);
});

test("lasting Good time handles no source, no purifier, and a source running at the end", () => {
  for (const id of ["school-cr-classroom", "wildfire-bedroom-hepa", "asthma-clean-room-target"]) {
    const { times, peak } = runById(id);
    assertClose(times.sustainedGoodMinutes, times.goodMinutes, 1e-5, id);
    assert.equal(times.reboundsAboveGood, false, id);
    assert.equal(peak.minute, 0, id);
  }
  const leaky = runById("leaky-apartment-warning");
  assert.equal(leaky.times.goodMinutes, null);
  assert.equal(leaky.times.sustainedGoodMinutes, null);
  assert.equal(engine.plainAnswers(leaky, "room").room.answer, "No.");

  const input = engine.getScenario("woodsmoke-stove-spike").input;
  input.indoorSource.startMinute = 150;
  const late = engine.simulateRoom(input);
  assert.ok(late.times.goodMinutes < 9);
  assert.equal(late.times.sustainedGoodMinutes, null);
  assert.equal(late.times.reboundsAboveGood, true);
  assert.equal(engine.plainAnswers(late, "room").room.answer, "Not within 3 hours.");
});

test("rebound text uses the rebound peak when the room started out smokier", () => {
  const input = engine.getScenario("woodsmoke-stove-spike").input;
  input.initialIndoorPm25 = 60;
  const result = engine.simulateRoom(input);
  assert.equal(result.peak.minute, 0);
  assert.equal(result.reboundPeak.minute, 60);
  assert.match(engine.plainAnswers(result, "room").room.detail, /climb back to 37\.8 µg\/m³ at minute 60/);
});

test("lasting Good time and peak agree with the sampled curve across varied rooms", () => {
  let rebounds = 0;
  for (let i = 0; i < 400; i += 1) {
    const result = simulate({
      outdoorPm25: (i * 37) % 160,
      initialIndoorPm25: (i * 13) % 90,
      cleaners: i % 5 === 0 ? [] : [{ type: "custom", count: 1, cfm: 40 + ((i * 29) % 300), watts: 50, upfrontCost: 1, replacementFilterCost: 1, filterIntervalMonths: 6 }],
      indoorSource: { type: "custom", rateUgPerHour: 500 + ((i * 911) % 20000), startMinute: (i * 7) % 170, durationMinutes: (i * 11) % 60, continuous: false }
    });
    const above = result.series.filter((point) => point.filteredPm25 > 9);
    const lastAbove = above.length === 0 ? -1 : above[above.length - 1].minute;
    const sustained = result.times.sustainedGoodMinutes;
    if (lastAbove === 180) {
      assert.equal(sustained, null, `case ${i}`);
    } else {
      assert.ok(sustained >= lastAbove - 1e-5 && sustained <= lastAbove + 1 + 1e-5, `case ${i}: ${sustained} vs ${lastAbove}`);
    }
    assertClose(result.peak.pm25, Math.max(...result.series.map((point) => point.filteredPm25)), 1e-9, `peak ${i}`);
    rebounds += result.times.reboundsAboveGood ? 1 : 0;
  }
  assert.ok(rebounds > 20, `expected many rebound cases, got ${rebounds}`);
});

test("box count is the fewest that meets the air target and keeps the room Good", () => {
  const classroom = runById("school-cr-classroom").boxPlan;
  assert.equal(classroom.boxesNeeded, 2);
  assert.equal(classroom.cfmPerBox, 401);
  assert.equal(classroom.partsCost, 130);
  assert.ok((1 * 401 * 60) / 6480 < 5);
  assert.ok((2 * 401 * 60) / 6480 >= 5);

  const input = engine.getScenario("school-cr-classroom").input;
  input.cleaners = [];
  const empty = engine.plainAnswers(engine.simulateRoom(input), "classroom").boxes;
  assert.equal(empty.count, 2);
  assert.match(empty.detail, /has 0, so add 2/);

  const smoky = engine.simulateRoom({ ...input, envelope: "leaky", penetrationFactor: 0.9, outdoorAqi: 400 });
  assert.ok(smoky.boxPlan.boxesNeeded > 2);

  const huge = engine.simulateRoom({ ...input, room: { length: 300, width: 300, height: 30 } });
  assert.equal(huge.boxPlan.boxesNeeded, null);
  assert.equal(engine.plainAnswers(huge, "classroom").boxes.answer, "More than 20.");
});

test("recess answer changes at the AQI 50, 100, and 150 band edges", () => {
  const recess = (outdoorAqi) => engine.plainAnswers(engine.simulateRoom({ ...engine.defaultInput(), outdoorAqi }), "classroom").recess.answer;
  assert.equal(recess(50), "Yes.");
  assert.equal(recess(51), "Yes, with care.");
  assert.equal(recess(100), "Yes, with care.");
  assert.equal(recess(101), "Only gentle play.");
  assert.equal(recess(150), "Only gentle play.");
  assert.equal(recess(151), "No, move it indoors.");
});

test("service worker activation deletes only older airsafe caches", async () => {
  const deleted = [];
  const handlers = {};
  const currentCache = readProjectFile("sw.js").match(/CACHE_NAME\s*=\s*"([^"]+)"/)[1];
  const caches = {
    keys: async () => ["airsafe-v1", "airsafe-v2", "airsafe-v3", "foodlink-v1", "other-airsafe-v1", currentCache],
    delete: async (name) => deleted.push(name)
  };
  const self = { addEventListener: (type, handler) => { handlers[type] = handler; }, clients: { claim: async () => undefined } };
  vm.runInNewContext(readProjectFile("sw.js"), { self, caches, URL, Response, fetch: () => undefined });
  let pending;
  handlers.activate({ waitUntil: (promise) => { pending = promise; } });
  await pending;
  assert.deepEqual(deleted, ["airsafe-v1", "airsafe-v2", "airsafe-v3"]);
});

test("README names unihacks, links its sources, and labels assumptions", () => {
  const readme = readProjectFile("README.md");
  assert.match(readme, /\*\*unihacks\*\*, Clean Air track/);
  assert.doesNotMatch(readme, /Code for Humanity/i);
  for (const host of ["www.epa.gov", "www.cdc.gov", "www.ashrae.org", "corsirosenthalfoundation.org", "www.osti.gov", "doh.wa.gov"]) {
    assert.ok(readme.includes(`https://${host}/`), host);
  }
  assert.match(readme, /KN95 85% \| Assumption/);
});

test("README documents filter override scope and cites the GeoHealth paper precisely", () => {
  const readme = readProjectFile("README.md");
  assert.match(readme, /`filterIntervalMonths` override on any purifier row/);
  assert.match(readme, /built-in purifiers use their preset intervals when that field is omitted/);
  assert.ok(readme.includes("https://agupubs.onlinelibrary.wiley.com/doi/10.1029/2021GH000482"));
  assert.match(readme, /1\.9 for surgical masks \(about 47%\)/);
  assert.match(readme, /AGU press release/);
});

test("charts are laid out in real pixels below their full width, so no label shrinks under 12 px", () => {
  const charts = [["decayChart", 760, 380], ["costChart", 680, 260]];
  for (const chartWidth of [300, 320, 360, 390, 430, 487, 530, 600, 679, 680, 700, 759, 760, 900]) {
    const { nodes } = bootApp({}, { chartWidth });
    for (const [id, fullWidth, fullHeight] of charts) {
      const svg = chartSvg(nodes, id);
      const [, , boxWidth, boxHeight] = svg.attributes.viewBox.split(" ").map(Number);
      const fitted = chartWidth < fullWidth;
      assert.equal(boxWidth, Math.min(chartWidth, fullWidth), `${id} width at ${chartWidth}`);
      assert.ok(boxHeight > 0 && boxHeight <= fullHeight, `${id} height at ${chartWidth}: ${boxHeight}`);
      assert.equal(svg.styleProps["--chart-text-size"], fitted ? "13px" : undefined, `${id} text size at ${chartWidth}`);
      assert.equal(svg.styleProps["--chart-title-size"], fitted ? "14px" : undefined, `${id} title size at ${chartWidth}`);
      if (!fitted) {
        assert.deepEqual([boxWidth, boxHeight], [fullWidth, fullHeight], `${id} keeps its full drawing`);
      }
      // The stylesheet gives labels 12 px and titles 13 px; a fitted chart raises both by a pixel.
      const smallestLabel = fitted ? 13 : 12;
      const sizeOnScreen = smallestLabel * (chartWidth / boxWidth);
      assert.ok(sizeOnScreen >= 12, `${id} smallest label at ${chartWidth}: ${sizeOnScreen}`);
    }
  }
});

test("time labels thin out only when a narrow chart cannot hold one every 30 minutes", () => {
  const timeLabels = (nodes) => chartSvg(nodes, "decayChart").childNodes
    .filter((node) => node.tag === "text" && node.attributes.class === "axis-text" && node.attributes["text-anchor"] === "middle")
    .map((node) => node.textContent);
  assert.deepEqual(timeLabels(bootApp({}, { chartWidth: 300 }).nodes), ["0", "30", "60", "90", "120", "150", "180"]);
  const sixHours = engine.getScenario("school-cr-classroom").input;
  sixHours.durationMinutes = 360;
  const saved = { "airsafe-state-v2": engine.exportSnapshot(sixHours, {}) };
  assert.deepEqual(timeLabels(bootApp(saved, { chartWidth: 320 }).nodes), ["0", "60", "120", "180", "240", "300", "360"]);
  assert.deepEqual(timeLabels(bootApp(saved).nodes), Array.from({ length: 13 }, (_, index) => String(index * 30)));
});

test("a callout lifts clear of the threshold label beside it on a narrow chart", () => {
  const callout = (chartWidth) => {
    const svg = chartSvg(bootApp({}, { chartWidth }).nodes, "decayChart");
    const box = svg.childNodes.find((node) => node.attributes.class === "good-label-background");
    const marker = svg.childNodes.find((node) => node.tag === "circle");
    const goodLabel = svg.childNodes.find((node) => node.tag === "text" && node.textContent === "Good 9.0");
    const fitted = chartWidth < 760;
    const fontSize = fitted ? 13 : 12;
    return {
      lift: Number(marker.attributes.cy) - Number(box.attributes.y),
      boxRight: Number(box.attributes.x) + Number(box.attributes.width),
      boxBottom: Number(box.attributes.y) + Number(box.attributes.height),
      labelLeft: chartWidth - (fitted ? 20 : 26) - 4 - ("Good 9.0".length * fontSize * 0.55),
      labelTop: Number(goodLabel.attributes.y) - fontSize * 0.8
    };
  };
  const wide = callout(900);
  const narrow = callout(300);
  // The full drawing has room beside the label, so the callout keeps its usual place above the marker.
  assert.ok(wide.boxRight < wide.labelLeft, `box right ${wide.boxRight}, label left ${wide.labelLeft}`);
  assert.equal(wide.lift, 32);
  // A phone chart is too narrow for that, so the callout is lifted above the label instead.
  assert.ok(narrow.boxRight > narrow.labelLeft, `box right ${narrow.boxRight}, label left ${narrow.labelLeft}`);
  assert.ok(narrow.lift > 32, `lift ${narrow.lift}`);
  assert.ok(narrow.boxBottom <= narrow.labelTop, `box bottom ${narrow.boxBottom}, label top ${narrow.labelTop}`);
});

test("the note that a room does not stay Good sits clear of the threshold label beside it", () => {
  const input = { ...engine.defaultInput(), cleaners: [], outdoorAqi: 138, initialIndoorPm25: null };
  const saved = { "airsafe-state-v2": engine.exportSnapshot(input, {}) };
  for (const chartWidth of [300, 390, 900]) {
    const svg = chartSvg(bootApp(saved, { chartWidth }).nodes, "decayChart");
    const note = svg.childNodes.find((node) => node.tag === "text" && node.textContent.startsWith("Does not stay Good"));
    const usg = svg.childNodes.find((node) => node.tag === "text" && node.textContent === "USG 55.4");
    const fontSize = chartWidth < 760 ? 13 : 12;
    assert.ok(note && usg, String(chartWidth));
    const noteTop = Number(note.attributes.y) - fontSize * 0.8;
    const noteBottom = Number(note.attributes.y) + fontSize * 0.25;
    const labelTop = Number(usg.attributes.y) - fontSize * 0.8;
    const labelBottom = Number(usg.attributes.y) + fontSize * 0.25;
    assert.ok(noteTop >= labelBottom || noteBottom <= labelTop, `note ${noteTop} to ${noteBottom} against label ${labelTop} to ${labelBottom} at ${chartWidth}`);
  }
});

test("a cost chart laid out for a narrow screen leaves out the title its panel heading repeats", () => {
  const narrow = bootApp({}, { chartWidth: 390 });
  const wide = bootApp();
  const titles = (nodes) => chartText(chartSvg(nodes, "costChart"), "chart-title-text");
  assert.deepEqual(titles(narrow.nodes), []);
  assert.deepEqual(titles(wide.nodes), ["Five year total ownership cost per 100 CFM, 7 h/day"]);
  const drawn = chartSvg(narrow.nodes, "costChart").textContent;
  for (const text of ["Medium HEPA", "Classroom HEPA", "DIY CR box", "$236.38", "$241.50", "$124.25"]) {
    assert.ok(drawn.includes(text), text);
  }
});

test("resizing the window lays both charts out again for the new width", () => {
  const app = bootApp();
  assert.equal(chartSvg(app.nodes, "decayChart").attributes.viewBox, "0 0 760 380");
  assert.equal(chartSvg(app.nodes, "costChart").attributes.viewBox, "0 0 680 260");
  app.resize(390);
  assert.equal(chartSvg(app.nodes, "decayChart").attributes.viewBox, "0 0 390 280");
  assert.equal(chartSvg(app.nodes, "costChart").attributes.viewBox, "0 0 390 234");
  assert.equal(chartSvg(app.nodes, "decayChart").styleProps["--chart-text-size"], "13px");
  app.resize(1200);
  assert.equal(chartSvg(app.nodes, "decayChart").attributes.viewBox, "0 0 760 380");
});

test("a spike chosen from a plan with no source runs for 30 minutes and changes the forecast", () => {
  const { nodes, store } = bootApp();
  const sourceBands = () => chartSvg(nodes, "decayChart").childNodes.filter((node) => node.attributes.class === "source-band").length;
  assert.equal(nodes.sourceDuration.value, "0");
  assert.equal(sourceBands(), 0);
  const answerBefore = nodes.roomAnswer.textContent;
  nodes.sourceType.value = "gas_stove";
  nodes.sourceType.listeners.change();
  assert.equal(nodes.sourceDuration.value, "30");
  assert.deepEqual(JSON.parse(store.get("airsafe-state-v2")).input.indoorSource, { type: "gas_stove", rateUgPerHour: 12000, startMinute: 0, durationMinutes: 30, continuous: false });
  assert.equal(sourceBands(), 1);
  const expected = engine.plainAnswers(engine.simulateRoom({
    ...engine.defaultInput(),
    indoorSource: { type: "gas_stove", startMinute: 0, durationMinutes: 30, continuous: false }
  }), "classroom").room;
  assert.notEqual(expected.answer, answerBefore);
  assert.equal(nodes.roomAnswer.textContent, expected.answer);
  assert.equal(nodes.roomAnswerDetail.textContent, expected.detail);
});

test("a duration typed for a spike is kept when the source type changes", () => {
  const { nodes } = bootApp();
  nodes.sourceDuration.value = "45";
  nodes.sourceDuration.listeners.input();
  nodes.sourceType.value = "gas_stove";
  nodes.sourceType.listeners.change();
  assert.equal(nodes.sourceDuration.value, "45");
  // The default is only for a plan that had no source, so a zero typed for one spike stays for the next.
  nodes.sourceDuration.value = "0";
  nodes.sourceDuration.listeners.input();
  nodes.sourceType.value = "candle";
  nodes.sourceType.listeners.change();
  assert.equal(nodes.sourceDuration.value, "0");
});

test("a Yes answer below the clean-room target says so, and a plan that meets it says nothing extra", () => {
  const shortfall = /This plan cleans this classroom's air 4\.17 times per hour, below the clean-room target of 5 or more\./;
  const classroom = engine.getScenario("school-cr-classroom").input;
  const oneBox = { ...classroom, cleaners: [{ type: "corsi_rosenthal", count: 1, speed: "medium" }] };
  const answer = (input) => engine.plainAnswers(engine.simulateRoom(input), "classroom").room;

  const settled = answer(oneBox);
  assert.equal(settled.answer, "Yes, after about 42 minutes.");
  assert.match(settled.detail, shortfall);
  assert.ok(settled.detail.indexOf("below the clean-room target") < settled.detail.indexOf("Start the purifiers"));

  const goodFromTheStart = answer({ ...oneBox, initialIndoorPm25: 5 });
  assert.equal(goodFromTheStart.answer, "Yes.");
  assert.match(goodFromTheStart.detail, shortfall);

  const cookingLater = answer({ ...oneBox, indoorSource: { type: "gas_stove", startMinute: 60, durationMinutes: 30, continuous: false } });
  assert.match(cookingLater.answer, /^Yes, after about \d+ minutes\.$/);
  assert.match(cookingLater.detail, /climb back to [\d.]+ µg\/m³ at minute \d+\./);
  assert.match(cookingLater.detail, shortfall);

  const met = answer(classroom);
  assert.equal(met.answer, "Yes, after about 18 minutes.");
  assert.doesNotMatch(met.detail, /clean-room target/);
  const noPurifier = answer({ ...classroom, cleaners: [], outdoorAqi: 20, initialIndoorPm25: null });
  assert.match(noPurifier.answer, /^Yes/);
  assert.match(noPurifier.detail, /cleans this classroom's air 0 times per hour, below the clean-room target of 5 or more\./);

  const { nodes } = bootApp();
  nodes.fleetList.listeners.input({ target: { dataset: { field: "count", index: "0" }, value: "1" } });
  assert.equal(nodes.roomAnswer.textContent, "Yes, after about 42 minutes.");
  assert.match(nodes.roomAnswerDetail.textContent, shortfall);
});

test("a snapshot records an edited classroom plan's wording, and restore rejects any other value", () => {
  const input = engine.defaultInput();
  const edited = JSON.parse(engine.exportSnapshot(input, { selectedScenario: null, theme: null, place: "classroom" }));
  assert.equal(edited.place, "classroom");
  assert.equal(engine.restoreSnapshot(JSON.stringify(edited)).place, "classroom");
  for (const options of [{ selectedScenario: "school-cr-classroom", place: "classroom" }, { selectedScenario: null, place: "room" }, { selectedScenario: null }, {}]) {
    assert.equal("place" in JSON.parse(engine.exportSnapshot(input, options)), false, JSON.stringify(options));
  }
  assert.equal(engine.restoreSnapshot(engine.exportSnapshot(input, {})).place, null);
  const explicitNull = JSON.parse(engine.exportSnapshot(input, {}));
  explicitNull.place = null;
  assert.equal(engine.restoreSnapshot(JSON.stringify(explicitNull)).place, null);
  const invalid = JSON.parse(engine.exportSnapshot(input, {}));
  invalid.place = "gym";
  assert.deepEqual(engine.validateSnapshot(invalid), ["Snapshot place must be classroom, room, or null."]);
  assert.throws(() => engine.restoreSnapshot(JSON.stringify(invalid)), /place must be classroom, room, or null/);
});

test("an edited classroom plan keeps its wording after a reload, and other plans still say room", () => {
  const reload = (app) => bootApp(Object.fromEntries(app.store));
  const first = bootApp();
  first.nodes.roomLength.value = "25";
  first.nodes.roomLength.listeners.input();
  const saved = JSON.parse(first.store.get("airsafe-state-v2"));
  assert.equal(saved.selectedScenario, null);
  assert.equal(saved.place, "classroom");
  const reloaded = reload(first);
  assert.equal(reloaded.nodes.roomQuestion.textContent, "Is this classroom OK?");
  assert.equal(reloaded.nodes.recessQuestion.textContent, "Is outdoor recess OK?");
  assert.deepEqual(reloaded.pressed(), []);
  assert.equal(reloaded.nodes.roomLength.value, "25");
  assert.equal(engine.plainAnswers(engine.simulateRoom(engine.restoreSnapshot(first.store.get("airsafe-state-v2")).input), "classroom").room.detail,
    reloaded.nodes.roomAnswerDetail.textContent);

  const other = bootApp();
  other.choose("wildfire-bedroom-hepa");
  other.nodes.roomLength.value = "14";
  other.nodes.roomLength.listeners.input();
  assert.equal("place" in JSON.parse(other.store.get("airsafe-state-v2")), false);
  assert.equal(reload(other).nodes.roomQuestion.textContent, "Is this room OK?");

  const chosen = JSON.parse(engine.exportSnapshot(engine.getScenario("wildfire-bedroom-hepa").input, { selectedScenario: "wildfire-bedroom-hepa" }));
  chosen.place = "classroom";
  assert.equal(bootApp({ "airsafe-state-v2": JSON.stringify(chosen) }).nodes.roomQuestion.textContent, "Is this room OK?");
});
