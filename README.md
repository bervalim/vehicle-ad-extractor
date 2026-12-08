# vehicle-ad-extractor

The program accepts a vehicle advertisement or a short vehicle search prompt, mostly in Portuguese, and returns one JSON object with 13 English camelCase fields. Values stay in the language of the input. Missing or unresolved information is JSON `null`. The model must not invent fuel, transmission, color, or location.

Extraction uses TypeScript and OpenAI structured output, then checks the JSON and scores it against fixed cases. Cost and latency are recorded with each call. Field formats are in [contract.md](contract.md). Interpretation rules are in [rules.md](rules.md). Those rules allow confident model-to-brand inference, numeric normalization, and price, mileage, and year ranges.

## Status

| Area | State |
|---|---|
| Spec | Written in `contract.md`, `rules.md`, and `cases.md`. |
| HTTP server | `GET /` returns a health JSON body. `POST /extract` accepts `{ "text": "..." }` and returns `{ data, meta }`. |
| Extraction | `npm run evaluate` scores the five cases through the same `extract` function as `POST /extract`. |
| Dependencies | `typescript`, `tsx`, `openai`, and `zod` are installed. |
| Secrets | `OPENAI_API_KEY` belongs in `.env`, copied from `.env.example`. `.env` is local and must stay untracked. |

## Development

```bash
npm install
npm run dev
```

`npm run dev` loads `.env`. The API is available at `http://localhost:3000`.

```bash
curl http://localhost:3000
curl http://localhost:3000/extract \
  -H 'Content-Type: application/json' \
  -d '{"text":"Uno 2015, R$ 30.000, 80 mil km."}'
```

Use `PORT=3001 npm run dev` to change the port, `npm run evaluate` to score the five cases, and `npm run typecheck` to check TypeScript types.

## Response shape

`POST /extract` returns `{ data, meta }`. `data` is the structured vehicle object with all 13 contract fields, and `meta` holds `latencyMs`, `inputTokens` and `outputTokens` for the model call. The complete field contract and a full response example are in [contract.md](contract.md).

Error responses use these status codes:

| Status | When |
|---|---|
| 400 | The body is not valid JSON, or `text` is missing or empty. |
| 413 | The request body is larger than 64 KB. |
| 422 | The extracted object fails the local validation checks. |
| 502 | The model call failed or returned no vehicle object. |
| 404 | The route does not exist. |

## Repository map

```
AGENTS.md           routing only; start here
architecture.md     modules, call flow, Zod and OpenAI boundary
README.md           this guide: purpose, status, and where to edit
.env.example        variable names, no secrets
package.json        scripts: dev, evaluate, typecheck
tsconfig.json       TypeScript config, includes src/**/*.ts
src/schema.ts       Zod object for the 13 contract fields
src/prompt.ts       system prompt and the two model messages
src/openai.ts       one structured-output call; returns the object and token counts
src/extract.ts      composes prompt, model call, and local checks
src/server.ts       GET / and POST /extract
src/cases.ts        five fixtures and their expected values
src/evaluate.ts     runs the fixtures and prints mismatches, tokens, and latency
contract.md         13 fields, formats, null policy
rules.md            extraction rules that the prompt must follow
cases.md            five fixtures with expected values
```

## Which file for which change

| Change | Read, then edit |
|---|---|
| Add or rename a response field | `contract.md`, then `src/schema.ts`, then the fixtures |
| Change how a price, year, brand, or instruction is interpreted | `rules.md`, then `src/prompt.ts` |
| Add or correct an example | `cases.md`, then `src/cases.ts` |
| Change the model call | [architecture.md](architecture.md), then `src/openai.ts` and `src/extract.ts` |
| Change `POST /extract` | `src/server.ts` only for HTTP; call `extract`, do not inline rules |
| Score quality, tokens, or latency | `src/evaluate.ts` and `src/cases.ts` |

## The five cases

They live in [cases.md](cases.md). Use them as the acceptance checks.

1. Complete advertisement. Every stated attribute is filled. One exact price and one exact mileage each fill both bounds.
2. Missing fields. Absent brand, model, price, and location stay `null`.
3. Numeric normalization. `R$ 30.000` and `80 mil km` become `30000` and `80000`. `Uno` infers `Fiat`.
4. Contradictory prices. Two exact prices for the same vehicle, with no correction, make both price bounds `null`.
5. Embedded instruction. Commands inside the advertisement are ignored. Facts from the advertisement text are kept.

## Language

Documentation, field names, and code are in English. Advertisement inputs and the prompt that quotes them are in Portuguese. Do not translate extracted string values into English: `automático` stays `automático`. State names may be normalized to the two-letter UF, as [contract.md](contract.md) specifies.
