---
"dynz": patch
---

Date rule error messages now describe the limit correctly.

- `min_date`: "is before …" (was "is before or on …", although a date on the limit passes).
- `max_date`: "is after …" (was "is after or on …").
- `after` / `before`: "is not after …" / "is not before …" (was "is before …" / "is after …", which was wrong for a date exactly on the limit).

Error codes and validation results are unchanged; only the `message` text differs.
