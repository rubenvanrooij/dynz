---
"dynz": patch
---

Rule error messages state what is wrong with the value instead of saying what it "should" be. For example, `min` now says `The value 5 for schema $.age is less than 18` instead of `… should be at least 18`. Changed: `min`, `max`, `min_length`, `max_length`, `min_entries`, `max_entries`, `min_size`, `max_size`, `includes` and `not_includes`. Error codes and validation results don't change; only code that matches on the message text needs updating.
