---
"@dynz/to-json-schema": patch
---

The JSON Schema for a `file()` field now includes `contentEncoding: "base64"`, so it is `{ type: "string", contentEncoding: "base64" }`, plus `contentMediaType` when the field has a static `mime_type` rule. Tools need the encoding to know how to read `contentMediaType` on a string. This describes a file sent inside a JSON document; multipart uploads (OpenAPI `format: binary`) are not covered. Validators don't check `contentEncoding` by default, so they accept the same values as before.
