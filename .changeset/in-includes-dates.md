---
"dynz": patch
---

`in`, `nin` (not in) and the array form of the `includes` and `not_includes` rules now compare dates by instant, like `eq` and `equals` do. A date field now matches a list of dates whether its value is a `Date` or an RFC 3339 string, and before and after a JSON round-trip of the schema. Items of an `array(date())` are read as dates before `includes` / `not_includes` compares them, and when the array is the list of `in` / `nin` through `ref()`. Other values still compare by identity.
