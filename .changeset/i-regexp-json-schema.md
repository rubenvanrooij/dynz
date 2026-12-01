---
"@dynz/to-json-schema": minor
---

A `regex` rule converts to an anchored ECMAScript `pattern` (RFC 9485 §5.3), because dynz patterns are now I-Regexp and match the whole value. The JSON Schema accepts the same values as dynz. An invalid pattern, or a rule with `flags`, is reported as a conversion issue instead of being emitted.
