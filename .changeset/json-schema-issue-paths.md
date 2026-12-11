---
"@dynz/to-json-schema": patch
---

Conversion warnings and errors now say which field they are about. Each message starts with the field's path in dynz notation (`$.travel.kilometers`, `$.extras.[]`), the same paths `findSchemaByPath()` takes and `validate()` errors use. This applies to `console.warn` messages under `errorMode: "warn"` and to the `Error.message` under `errorMode: "throw"`.
