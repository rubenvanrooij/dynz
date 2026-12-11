---
"dynz": minor
---

`coerce: true` follows a short, explicit list of conversions instead of JavaScript's `Number()` and truthiness rules, so empty or odd input is no longer silently turned into a valid value and other runtimes can coerce the same way.

| Target | Converts | Into |
| -- | -- | -- |
| `number` | a string in JSON number syntax, after trimming spaces, tabs and line breaks (`"12"`, `" -1.5 "`, `"1e3"`) | that number |
| `number` | an empty or whitespace-only string | no value, so `required` applies |
| `boolean` | exactly `"true"` / `"false"` | `true` / `false` |
| `boolean` | an empty string | no value, so `required` applies |
| `string` | a number | its shortest form, as in JSON (`12` → `"12"`) |
| `string` | a boolean | `"true"` / `"false"` |
| `array` | a string | an array of its characters (Unicode code points) |

Rule parameters and referenced values use the same table, so `min: "5"` still works like `min: 5`. Dates are not part of this table: they follow RFC 3339, as described in the dates changeset.

**BREAKING:** input that was accepted before can now fail.

- An empty string for a required `number` fails with `required`. Before, it became `0` and passed.
- Hex, binary and octal strings (`"0x10"`), strings with a leading `+`, leading zeros or a bare `.` (`"+1"`, `"01"`, `".5"`), and booleans or arrays (`true`, `[5]`) are no longer converted to a number. They fail the type check.
- A `boolean` only accepts `"true"` and `"false"`. Other strings (`"0"`, `"no"`, `"FALSE"`) and numbers fail the type check. An empty string is no value.
- Non-string iterables such as a `Set` are no longer converted to an array.
- `dateAdd` converts its amount with the same table. An empty-string amount now gives no value; before, it counted as `0` and returned the date unchanged.
