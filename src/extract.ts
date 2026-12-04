import { extractWithModel } from "./openai.js";
import { extractionInput } from "./prompt.js";
import type { VehicleAd } from "./schema.js";

const brazilianStates = new Set([
  "AC", "AL", "AP", "AM", "BA", "CE", "DF", "ES", "GO", "MA", "MT", "MS", "MG",
  "PA", "PB", "PR", "PE", "PI", "RJ", "RN", "RS", "RO", "RR", "SC", "SP", "SE", "TO",
]);

const textFields = ["brand", "model", "fuelType", "transmission", "color", "city", "state"] as const;

export type ExtractionResult = {
  data: VehicleAd;
  meta: {
    latencyMs: number;
    inputTokens: number;
    outputTokens: number;
  };
};

export class VehicleAdValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "VehicleAdValidationError";
  }
}

function fail(message: string): never {
  throw new VehicleAdValidationError(message);
}

function assertText(field: string, value: string | null): void {
  if (value === null) {
    return;
  }
  if (value.trim() === "" || value === "null") {
    fail(`${field} must be a non-empty string.`);
  }
}

function assertYear(field: string, value: number | null): void {
  if (value !== null && (value < 1000 || value > 9999)) {
    fail(`${field} must be a four-digit year.`);
  }
}

function assertNonNegative(field: string, value: number | null): void {
  if (value !== null && value < 0) {
    fail(`${field} must be non-negative.`);
  }
}

function assertOrdered(label: string, min: number | null, max: number | null): void {
  if (min !== null && max !== null && min > max) {
    fail(`${label} minimum must not exceed the maximum.`);
  }
}

/** Checks the formats the JSON Schema does not send to the model. */
export function assertVehicleAd(data: VehicleAd): void {
  for (const field of textFields) {
    assertText(field, data[field]);
  }
  if (data.state !== null && !brazilianStates.has(data.state)) {
    fail("state must be a two-letter uppercase UF abbreviation.");
  }

  assertYear("yearMin", data.yearMin);
  assertYear("yearMax", data.yearMax);
  assertNonNegative("priceMin", data.priceMin);
  assertNonNegative("priceMax", data.priceMax);
  assertNonNegative("kmMin", data.kmMin);
  assertNonNegative("kmMax", data.kmMax);
  assertOrdered("year", data.yearMin, data.yearMax);
  assertOrdered("price", data.priceMin, data.priceMax);
  assertOrdered("km", data.kmMin, data.kmMax);
}

export async function extract(advertisementText: string): Promise<ExtractionResult> {
  if (advertisementText.trim() === "") {
    throw new VehicleAdValidationError("Advertisement text is empty.");
  }

  const started = performance.now();
  const modelResult = await extractWithModel(extractionInput(advertisementText));
  assertVehicleAd(modelResult.data);

  return {
    data: modelResult.data,
    meta: {
      latencyMs: Math.round(performance.now() - started),
      inputTokens: modelResult.inputTokens,
      outputTokens: modelResult.outputTokens,
    },
  };
}
