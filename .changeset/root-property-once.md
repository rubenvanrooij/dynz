---
"dynz": patch
---

A predicate on the root schema's `required`, `included` or `mutable` is now evaluated once per field, with path `$`. Before, it was also evaluated a second time with the field's own path, so a relative reference such as `ref("flag")` could read a nested field (`$.a.flag`) instead of the root's (`$.flag`), and the two results were combined.
