import { z } from "zod/v4";

/**
 * The 13 contract fields. Every key is required. A missing value is `null`,
 * never an omitted key. Descriptions are sent with the structured-output schema.
 * Bounds ordering, four-digit years, non-negative amounts, and UF shape are
 * checked after parsing, because those refinements are not sent to the model.
 */
export const VehicleAd = z.object({
  brand: z
    .string()
    .nullable()
    .describe(
      "Vehicle manufacturer explicitly stated or confidently inferred from the selected model, such as Fiat for Uno. Null when no brand is stated and no confident mapping exists.",
    ),
  model: z
    .string()
    .nullable()
    .describe(
      "Selected vehicle model. When several vehicles appear, use only the last one. Null when no model can be identified confidently.",
    ),
  yearMin: z
    .number()
    .int()
    .nullable()
    .describe(
      "Lower manufacture or model year bound. A four-digit integer. A single year fills both year bounds. Null when no lower bound is supported.",
    ),
  yearMax: z
    .number()
    .int()
    .nullable()
    .describe(
      "Upper manufacture or model year bound. A four-digit integer, greater than or equal to yearMin when both are present. Null when no upper bound is supported.",
    ),
  priceMin: z
    .number()
    .nullable()
    .describe(
      "Lower price bound in Brazilian reais, non-negative. An exact price fills both price bounds. Null when no lower price bound is supported, including contradictory exact prices.",
    ),
  priceMax: z
    .number()
    .nullable()
    .describe(
      "Upper price bound in Brazilian reais, non-negative, greater than or equal to priceMin when both are present. Null when no upper price bound is supported.",
    ),
  kmMin: z
    .number()
    .int()
    .nullable()
    .describe(
      "Lower odometer bound in kilometers, non-negative integer. An exact reading fills both kilometer bounds. Null when mileage is absent.",
    ),
  kmMax: z
    .number()
    .int()
    .nullable()
    .describe(
      "Upper odometer bound in kilometers, non-negative integer, greater than or equal to kmMin when both are present. Null when mileage is absent.",
    ),
  fuelType: z
    .string()
    .nullable()
    .describe(
      "Fuel type or energy source explicitly stated in the text. Null when absent, ambiguous, or conflicting. Do not infer it from the model.",
    ),
  transmission: z
    .string()
    .nullable()
    .describe(
      "Transmission type explicitly stated in the text. Null when absent, ambiguous, or conflicting. Do not infer it from the model.",
    ),
  color: z
    .string()
    .nullable()
    .describe(
      "Exterior color explicitly stated in the text. Null when absent, ambiguous, or conflicting. An interior color alone is not enough.",
    ),
  city: z
    .string()
    .nullable()
    .describe(
      "City explicitly stated as the vehicle location or the requested city. Null when absent, ambiguous, or conflicting. Do not infer it from a telephone area code.",
    ),
  state: z
    .string()
    .nullable()
    .describe(
      "Brazilian state as a two-letter uppercase UF abbreviation. A stated full state name may be normalized to that abbreviation. Null when absent, ambiguous, or invalid. Do not infer it from the city.",
    ),
});

export type VehicleAd = z.infer<typeof VehicleAd>;
