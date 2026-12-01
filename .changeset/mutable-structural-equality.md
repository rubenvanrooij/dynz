---
"dynz": patch
---

`setMutable(false)` no longer reports a change when only the order of object members differs.

The check now compares values structurally instead of comparing their `JSON.stringify` text: objects are equal when they have the same members with equal values in any order, arrays when they have equal elements in the same order, and dates when they denote the same instant. This also applies to the plain value of private fields. As before, members whose value is `undefined` are ignored and `NaN` equals `NaN`.
