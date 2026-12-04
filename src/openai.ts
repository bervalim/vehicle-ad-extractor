import OpenAI from "openai";
import { zodTextFormat } from "openai/helpers/zod";
import type { ExtractionMessage } from "./prompt.js";
import { VehicleAd } from "./schema.js";

const model = process.env.OPENAI_MODEL ?? "gpt-4.1-mini";

export type ModelExtraction = {
  data: VehicleAd;
  inputTokens: number;
  outputTokens: number;
};

export class ModelOutputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ModelOutputError";
  }
}

const client = new OpenAI();

/** One structured-output call. The messages come from extractionInput. */
export async function extractWithModel(messages: ExtractionMessage[]): Promise<ModelExtraction> {
  const response = await client.responses.parse({
    model,
    input: messages,
    text: {
      format: zodTextFormat(VehicleAd, "vehicle_ad"),
    },
  });

  if (!response.output_parsed) {
    throw new ModelOutputError("The model returned no vehicle object.");
  }

  return {
    data: response.output_parsed,
    inputTokens: response.usage?.input_tokens ?? 0,
    outputTokens: response.usage?.output_tokens ?? 0,
  };
}
