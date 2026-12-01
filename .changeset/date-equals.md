---
"dynz": minor
"@dynz/to-json-schema": minor
---

`equals` and `not_equals` on `date` fields.

- `d.date()` has new `.equals(date, code?)` and `.notEquals(date, code?)` methods, also inside `when()`. They accept a `Date`, a reference or a transformer.
- Two dates are equal when they denote the same instant, also when the input strings use different time-zone offsets.
- On a date field, an `equals` rule whose parameter can't be resolved (for example, an empty referenced field) passes, like the other date rules.
- `@dynz/to-json-schema` reports `equals` / `not_equals` on a date as having no JSON Schema equivalent, like the other date comparisons, instead of emitting a `const`.
