---
"dynz": patch
---

`date()` with coerce no longer accepts impossible dates. A string like `2023-02-31` or `2023-01-01T25:00` used to roll over to another day; it now fails with a `type` error. Coerced date strings must be ISO 8601 / RFC 3339: `YYYY-MM-DD`, optionally with a time `HH:mm[:ss[.fraction]]` and an offset (`Z` or `±HH:mm`). Other formats that `new Date()` accepted, such as `2023/01/01` or `Jan 1 2023`, are no longer coerced. The date functions (`dateAdd`, `dateDiff`, `startOf`, …) and date comparisons in `eq`/`neq` and the `equals`/`not_equals` rules read date strings the same way, so a date no longer equals a string like `2023/01/01` or `2023-02-31`.
