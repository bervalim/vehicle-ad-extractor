import { cases } from "./cases.js";
import { extract } from "./extract.js";
import type { VehicleAd } from "./schema.js";

const fields = [
  "brand",
  "model",
  "yearMin",
  "yearMax",
  "priceMin",
  "priceMax",
  "kmMin",
  "kmMax",
  "fuelType",
  "transmission",
  "color",
  "city",
  "state",
] as const satisfies readonly (keyof VehicleAd)[];

function mismatches(actual: VehicleAd, expected: VehicleAd): string[] {
  return fields.flatMap((field) =>
    actual[field] === expected[field]
      ? []
      : [`${field}: expected ${JSON.stringify(expected[field])}, got ${JSON.stringify(actual[field])}`],
  );
}

let failed = 0;
let inputTokens = 0;
let outputTokens = 0;
let latencyMs = 0;

for (const extractionCase of cases) {
  try {
    const result = await extract(extractionCase.input);
    inputTokens += result.meta.inputTokens;
    outputTokens += result.meta.outputTokens;
    latencyMs += result.meta.latencyMs;

    const diffs = mismatches(result.data, extractionCase.expected);
    if (diffs.length === 0) {
      console.log(`ok   ${extractionCase.name}  ${result.meta.latencyMs}ms`);
      continue;
    }

    failed += 1;
    console.error(`FAIL ${extractionCase.name}  ${result.meta.latencyMs}ms`);
    for (const diff of diffs) {
      console.error(`     ${diff}`);
    }
  } catch (error) {
    failed += 1;
    const message = error instanceof Error ? error.message : String(error);
    console.error(`FAIL ${extractionCase.name}`);
    console.error(`     ${message}`);
  }
}

console.log(
  `${cases.length - failed}/${cases.length} passed  tokens in ${inputTokens} out ${outputTokens}  latency ${latencyMs}ms`,
);

process.exitCode = failed === 0 ? 0 : 1;
