---
"dynz": minor
---

Dates in a schema and in data are RFC 3339 strings, so a schema behaves the same before and after `serialize()`.

- New `parseDateTime(value)`: reads `2024-03-01` (midnight UTC) or a date-time with seconds and an offset (`2024-03-01T12:00:00Z`, `2024-03-01T13:00:00+01:00`). Returns `undefined` for anything else, including days and times that don't exist. The result doesn't depend on the runtime or the machine's time zone.
- A `date()` field accepts these strings without `coerce`. The validated value is still a `Date`. `coerce: true` also accepts epoch milliseconds.
- Builders store a `Date` as its `toISOString()` string: `v()`, rule parameters such as `.min(date)`, `age(date)`, the date functions, and `setDefault()` on `date()`, `object()`, `array()` and `discriminatedUnion()`.
- `gt`, `gte`, `lt` and `lte` compare Dates and RFC 3339 strings by instant. Before, a date string compared as `NaN`, so the predicate was always `false` after a JSON round-trip.
- `age()` accepts an RFC 3339 string, so it works after a JSON round-trip.

**BREAKING:** date strings are parsed strictly. Before, they went through `new Date(string)`.

- A date-time without an offset (`2024-03-01T12:00`) fails the type check, also with `coerce: true`. Before, it was read in the machine's local time zone. The same applies to `default` values and to stored rule parameters and static values: such a parameter now resolves to no value, so its rule is skipped.
- Other formats (`03/01/2024`, `Mar 1 2024`, `2024/03/01`) fail the type check.
- Days and times that don't exist (`2023-02-31`, `T24:00:00Z`) fail the type check instead of rolling over to another day.
- A static `Date` read from a built schema is now a string: `v(new Date(0)).value` is `"1970-01-01T00:00:00.000Z"`. Its TypeScript type is still `Date`.
- `size(new Date(...))` now returns the length of the stored string, as it already did after a JSON round-trip. Before, it returned epoch milliseconds in-process. `size(ref("dateField"))` still returns epoch milliseconds.
