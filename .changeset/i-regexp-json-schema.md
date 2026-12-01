---
"@dynz/to-json-schema": minor
---

A `regex` rule converts to an anchored ECMAScript `pattern` (RFC 9485 §5.3), because dynz patterns are now I-Regexp and match the whole value.

**BREAKING:**

- The emitted `pattern` is the translated, anchored pattern (for example `[0-9]{5}` becomes `^(?:[0-9]{5})$`), not the rule's pattern as written.
- A `regex` rule with an invalid I-Regexp pattern no longer emits a `pattern`. It is reported as a conversion issue, which throws when `errorMode` is `"throw"`. A `flags` member is ignored; previously it was ignored with a warning.

The JSON Schema accepts exactly the same values as dynz in validators that compile patterns with the `u` (Unicode) flag, such as Ajv. Without `u`, `\p{…}` categories and `.` on characters outside the Basic Multilingual Plane behave differently.
