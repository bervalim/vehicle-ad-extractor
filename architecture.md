# Architecture

Target shape for vehicle-ad extraction. The pieces below are the intended modules. Until a file exists under `src/`, that step is not built. The only running code today is `src/server.ts`, which answers `GET /` and does not call a model.

Read [contract.md](contract.md) for the response fields and [rules.md](rules.md) for extraction behavior. This file describes where that behavior lives in the program.

## Flow

```
POST /extract  { "text": "<advertisement or search prompt>" }
        │
        ▼
   prompt          system: extraction rules
                   user:   raw text, treated as data
        │
        ▼
   OpenAI          Responses API, structured output, strict JSON Schema
        │
        ▼
   Zod             parse the model JSON with the same schema
        │
        ▼
   local checks    bounds ordering and formats the schema cannot express
        │
        ▼
   JSON            { data: <13 fields>, meta: { latencyMs, tokens } }
```

The same path runs the fixtures in [cases.md](cases.md). A failing case is fixed in the prompt or in a local check, then the fixtures are run again.

## Modules

| File | Responsibility |
|---|---|
| `src/schema.ts` | The 13 fields, once. This Zod object is the contract in code. |
| `src/prompt.ts` | System prompt derived from [rules.md](rules.md). It does not call the API. |
| `src/openai.ts` | One model call. Returns the parsed object and token usage. |
| `src/extract.ts` | Composes prompt, call, Zod parse, and local checks. Measures latency. |
| `src/server.ts` | HTTP only. Parses the request body, calls extract, writes the response. |
| `src/cases.ts` | The five fixtures: input text and expected field values. |
| `src/evaluate.ts` | Runs the fixtures and reports field mismatches, tokens, and latency. |

`src/server.ts` must not contain brand inference, numeric normalization, or prompt text.

## Structured output

Define the object with Zod. Pass it through the SDK helper so the call sends JSON Schema, not the Zod object:

```ts
import { zodTextFormat } from "openai/helpers/zod";

const response = await client.responses.parse({
  model,
  input: [
    { role: "system", content: systemPrompt },
    { role: "user", content: advertisementText },
  ],
  text: { format: zodTextFormat(VehicleAd, "vehicle_ad") },
});

const data = response.output_parsed;
```

`zodTextFormat` converts the schema, sets `strict: true`, and parses the reply with the same Zod object.

Schema constraints that match the contract:

- The root is a `z.object` with all 13 keys required.
- A missing value is `z.string().nullable()` or `z.number().nullable()`. `.optional()` drops the key, which breaks the contract.
- Field descriptions the model should see go in `.describe()`. TypeScript comments are not sent.
- Refinements are not sent to the model. Use them only in the local check step.

Local checks, after a successful parse:

- When both ends of a bound pair are numbers, the minimum is less than or equal to the maximum (`year`, `price`, `km`).
- `state`, when present, is a two-letter uppercase UF.
- Years, when present, are four-digit integers.
- Prices and kilometer readings are non-negative.

## What the model decides

The prompt carries the rules that are not types: model-to-brand inference, Brazilian number formats, `mil` expansion, one-sided bounds, contradictory exact prices, last-vehicle selection, and ignoring instructions embedded in the advertisement.

Do not add a parallel regex extractor for those rules. A second parser hides whether the structured call is following [rules.md](rules.md).

## Response

```json
{
  "data": {
    "brand": "Fiat",
    "model": "Uno",
    "yearMin": 2015,
    "yearMax": 2015,
    "priceMin": 30000,
    "priceMax": 30000,
    "kmMin": 80000,
    "kmMax": 80000,
    "fuelType": null,
    "transmission": null,
    "color": null,
    "city": null,
    "state": null
  },
  "meta": { "latencyMs": 0, "inputTokens": 0, "outputTokens": 0 }
}
```

`data` always contains the 13 contract keys. `meta` is transport information and is not part of the extraction contract.

## Evaluation

`src/evaluate.ts` loads `src/cases.ts`, calls the same `extract` function as the HTTP route, and compares each field to the expected value. It prints mismatches and the token and latency totals. Changing a rule means updating [rules.md](rules.md), the prompt, and any fixture in [cases.md](cases.md) that the rule affects.
