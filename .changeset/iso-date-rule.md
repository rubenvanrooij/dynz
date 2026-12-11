---
"dynz": minor
"@dynz/to-json-schema": minor
---

Add `string().isoDate(code?)` for calendar dates such as a birthdate. It passes only a `yyyy-MM-dd` string naming a day that exists (`"2024-02-29"`), and fails with code `iso_date` for days that don't exist (`"2023-02-31"`), other formats and date-times. The pattern is exported as `ISO_DATE_PATTERN`. `@dynz/to-json-schema` maps the rule to `format: "date"`.
