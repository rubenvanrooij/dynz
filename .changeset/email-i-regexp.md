---
"dynz": patch
---

The `email` rule is now defined as an I-Regexp (RFC 9485) pattern, exported as `EMAIL_PATTERN`, so other runtimes can implement exactly the same check. It accepts and rejects the same addresses as before.
