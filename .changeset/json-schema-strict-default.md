---
"@dynz/to-json-schema": minor
---

`toStandardJsonSchema` now defaults to `strict: false` and returns the plain JSON Schema of the dynz schema: an optional property keeps its own type and is left out of `required`, and objects get no `additionalProperties: false`. That is the schema OpenAPI documents, request validators and MCP tool input expect.

For LLM structured outputs (OpenAI `strict: true`, Anthropic's native structured output), pass `strict: true`. Its output is unchanged.

**BREAKING:** calls without a `strict` option return a different schema. To keep the previous output, pass `{ strict: true }`.
