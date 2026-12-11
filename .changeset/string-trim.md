---
"dynz": minor
---

Add `string().setTrim()` and `string().setBlankAsAbsent()`. `trim` strips surrounding whitespace (the same set as the `trim()` transformer) before the rules run; the trimmed value is what `ref()` sees and what `validate` returns. `blankAsAbsent` treats an empty or whitespace-only string as no value, so the field's `default` and `required` apply; a blank default counts as no value too. `validate(..., { blankAsAbsent: true })` turns it on for every string field that doesn't set it, and references and conditions follow it during that call. Fields with `mutable: false` compare the normalized values, so an untrimmed or blank resubmit of an unchanged value passes. A value that coercion turns into no value (such as `""` on a coerced number) now also falls back to the field's `default`.
