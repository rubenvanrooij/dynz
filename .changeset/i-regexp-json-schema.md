---
"@dynz/to-json-schema": minor
---

A `regex` rule with `syntax: "i-regexp"` converts to an anchored ECMAScript `pattern` (RFC 9485 §5.3), so the JSON Schema accepts the same values as dynz. An invalid I-Regexp pattern is reported as a conversion issue instead of being emitted.
