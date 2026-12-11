---
"dynz": minor
---

Add `string().setTrim()` and `string().setBlankAsAbsent()`. `trim` strips surrounding whitespace (the same set as the `trim()` transformer) before the rules run; the trimmed value is what `ref()` sees and what `validate` returns. `blankAsAbsent` treats an empty or whitespace-only string as no value, so the field's `default` and `required` apply. `validate(..., { blankAsAbsent: true })` turns it on for every string field that doesn't set it. A value that coercion turns into no value (such as `""` on a coerced number) now also falls back to the field's `default`.
