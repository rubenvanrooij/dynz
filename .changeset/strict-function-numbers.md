---
"dynz": minor
---

Math functions read their arguments with the same number table as `coerce: true`, instead of JavaScript's `Number()`. A number stays a number, and a string in JSON number syntax (trimmed) becomes that number. Anything else is not a number.

When an argument isn't a number, the function has no value, as with a missing reference. A rule that uses the result passes (like every rule with an unresolved parameter), and `eq` with it gives `false`. `min` and `max` skip such arguments, as they already skip missing ones. `coerceNumber` now returns `undefined` for such values, and the new `coerceNumbers` reads a list of arguments.

**BREAKING:** results that were computed before now have no value:

- `ceil([1.5])` gave `2`, `floor([1.5])` gave `1`, `sum(true, 1)` gave `2`. Arrays and booleans are no longer read as numbers.
- `ceil("")` gave `0` and `ceil("0x10")` gave `16`. Blank strings and hex, binary or octal strings are no longer read as numbers.
- This applies to `ceil`, `floor`, `sum`, `sub`, `multiply`, `divide`, `size`, `sin`, `cos`, `tan` and `atan`, and to the arguments `min` and `max` skip.
- `size(null)` gave `0`; it now has no value.
- A function with a missing or non-number argument used to give `NaN`, so `eq` between two such results was `false`. Both now have no value, so `eq` gives `true`, as it already did for two missing references.
