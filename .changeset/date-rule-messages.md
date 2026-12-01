---
"dynz": patch
---

Date rule error messages now describe the limit correctly.

- `min_date`: "should be on or after …" (was "is before or on …", although a date on the limit passes).
- `max_date`: "should be on or before …" (was "is after or on …").
- `after` / `before`: "should be after …" / "should be before …" (was "is before …" / "is after …", which was wrong for a date exactly on the limit).

Error codes and validation results are unchanged; only the `message` text differs.
