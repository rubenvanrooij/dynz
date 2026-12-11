---
"dynz": patch
---

`setMutable(false)` no longer reports a change when only the order of object members differs.

The check now compares values structurally instead of comparing their `JSON.stringify` text: objects are equal when they have the same members with equal values in any order, arrays when they have equal elements in the same order, and values of a `date` field when they denote the same instant. The check follows the schema, so a date resubmitted in another RFC 3339 spelling (`2024-03-01` and `2024-03-01T00:00:00Z`), or as a string where the current value is a `Date`, is not a change; this works for dates inside objects, arrays and discriminated unions too. This also applies to the plain value of private fields. As before, members whose value is `undefined` are ignored and `NaN` equals `NaN`.
