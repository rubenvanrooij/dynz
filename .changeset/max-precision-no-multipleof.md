---
"@dynz/to-json-schema": patch
---

`maxPrecision()` no longer becomes `multipleOf` in the generated JSON Schema. Validators compute `multipleOf` in floating point, so `multipleOf: 0.01` rejected valid values such as `0.07` (`0.07 / 0.01` is `7.000000000000001`). JSON Schema has no exact way to say "at most n decimals", so the converter now emits nothing for the rule and reports it as a conversion issue (a warning by default, an error with `errorMode: "throw"`). The generated schema gets more permissive; dynz still enforces the precision.
