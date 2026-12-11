---
"@dynz/to-json-schema": patch
---

The JSON Schema for a `date()` field now accepts both forms dynz accepts: a date-time with an offset (`"2020-05-14T10:00:00Z"`) and a full-date (`"2020-05-14"`). It is `{ type: "string", anyOf: [{ format: "date-time" }, { format: "date" }] }`. Before, it was `format: "date-time"` only, so a validator that checks formats rejected `"2020-05-14"` although dynz accepts it. Under `strict`, the `type: "string"` sits on each `anyOf` branch instead of the node, because Anthropic structured outputs reject `type` next to `anyOf`.
