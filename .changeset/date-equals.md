---
"dynz": minor
"@dynz/to-json-schema": minor
---

`equals` and `not_equals` on `date` fields, and `equals` passes when its parameter can't be resolved.

- `d.date()` has new `.equals(date, code?)` and `.notEquals(date, code?)` methods, also inside `when()`. They accept a `Date`, a reference or a transformer. Two dates are equal when they denote the same instant, also when the input strings use different time-zone offsets.
- `@dynz/to-json-schema` reports `equals` / `not_equals` on a date as having no JSON Schema equivalent, like the other date comparisons, instead of emitting a `const`.

**Behavior change:** `equals` now passes when its parameter can't be resolved, like every other rule: the referenced field is empty, not included, or has a value that can't be converted to the field's type, or a resource reference has no data (for example, the lookup's outcome is `not_found`). Before, it failed with "does not equal undefined". A schema that relied on that failure now passes:

- **Password confirmation where both fields are optional.** To keep rejecting a confirmation while the password is empty, make the password field (or the confirmation field) required.
- **`equals(resourceRef(...))` when the lookup finds nothing.** To reject input in that case, condition on the resource's outcome, for example with `setIncluded` or a rule under `when()`.
