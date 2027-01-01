#!/usr/bin/env node
/**
 * Sweep the default AirSafe classroom (24x30x9 ft) across 3 room leakiness
 * envelopes (tight, average, leaky) and 9 outdoor AQI levels (50 to 400) = 27 cases,
 * counting how many cases need at most 2 DIY Corsi-Rosenthal boxes (401 CFM EPA smoke rating)
 * and the worst-case box count.
 *
 * Usage:
 *   node scripts/aqi-sweep.mjs
 *   node scripts/aqi-sweep.mjs --json
 */
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import path from "node:path";

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const engine = require(path.join(__dirname, "..", "src", "air_engine.js"));

export const ENVELOPES = ["tight", "average", "leaky"];
export const AQI_LEVELS = [50, 100, 150, 165, 200, 250, 300, 350, 400];

export function runAqiSweep() {
  const base = engine.defaultInput();
  const rows = [];
  const twoBoxesByEnvelope = { tight: 0, average: 0, leaky: 0 };

  for (const envelope of ENVELOPES) {
    for (const outdoorAqi of AQI_LEVELS) {
      const noClean = engine.simulateRoom({
        ...base,
        envelope,
        outdoorAqi,
        cleaners: []
      });
      const twoBoxes = engine.simulateRoom({
        ...base,
        envelope,
        outdoorAqi,
        cleaners: [{ ...base.cleaners[0], count: 2 }]
      });
      const boxesNeeded = noClean.boxPlan.boxesNeeded;
      const twoBoxesEnough = boxesNeeded <= 2;
      if (twoBoxesEnough) {
        twoBoxesByEnvelope[envelope] += 1;
      }
      rows.push({
        envelope,
        outdoorAqi,
        outdoorPm25: Number(noClean.outdoor.pm25.toFixed(2)),
        unfilteredSteadyAqi: noClean.steadyState.aqi,
        twoBoxSteadyAqi: twoBoxes.steadyState.aqi,
        twoBoxSteadyPm25: Number(twoBoxes.steadyState.pm25.toFixed(2)),
        boxesNeeded,
        twoBoxesEnough
      });
    }
  }

  const twoBoxesEnoughCount = rows.filter((r) => r.twoBoxesEnough).length;
  const maxBoxesNeeded = Math.max(...rows.map((r) => r.boxesNeeded));
  const extremeEvent = engine.simulateSmokeEvent24h(base, "extreme-smoke-day");

  return {
    envelopes: ENVELOPES,
    aqiLevels: AQI_LEVELS,
    summary: {
      totalCases: rows.length,
      twoBoxesEnoughCount,
      twoBoxesByEnvelope,
      maxBoxesNeeded,
      extremeSmokeReductionPercent: Number(extremeEvent.summary.cumulativeReductionPercent.toFixed(1)),
      extremeSmokeStaysAboveGood: extremeEvent.summary.staysAboveGoodFiltered
    },
    rows
  };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const data = runAqiSweep();
  if (process.argv.includes("--json")) {
    console.log(JSON.stringify(data, null, 2));
  } else {
    const s = data.summary;
    console.log(`AirSafe 27-case sweep (3 room envelopes x 9 outdoor AQI levels 50..400)`);
    console.log(`Two boxes enough: ${s.twoBoxesEnoughCount} of ${s.totalCases} (tight ${s.twoBoxesByEnvelope.tight}/9, average ${s.twoBoxesByEnvelope.average}/9, leaky ${s.twoBoxesByEnvelope.leaky}/9)`);
    console.log(`Max boxes needed: ${s.maxBoxesNeeded} (leaky room at AQI 400)`);
    console.log(`Extreme Smoke Day 24h (2 boxes): ${s.extremeSmokeReductionPercent}% dose removed, staysAboveGood=${s.extremeSmokeStaysAboveGood}`);
    console.log("");
    console.log("Envelope | " + AQI_LEVELS.map((a) => String(a).padStart(4)).join(" "));
    for (const env of ENVELOPES) {
      const cells = AQI_LEVELS.map((a) => {
        const r = data.rows.find((x) => x.envelope === env && x.outdoorAqi === a);
        return String(r.boxesNeeded).padStart(4);
      }).join(" ");
      console.log(`${env.padEnd(8)} | ${cells}`);
    }
  }
}
