---
"dynz": minor
---

Patterns are now portable: the `regex` rule and the `matches` predicate use I-Regexp (RFC 9485) instead of JavaScript regular expressions.

**BREAKING:**

- Patterns are I-Regexp and always match the whole value. `^` and `$` are ordinary characters, `.` doesn't match `\n` or `\r`, and `\d`, `\w`, `\s`, lookaround, backreferences, lazy quantifiers and flags are not supported.
- `string().regex(pattern, flags?, code?)` and `buildRegexRule` are removed. Use `string().pattern(pattern, code?)` or `buildPatternRule`. The rule keeps its type `"regex"` in schema documents.
- `matches(left, right, flags?)` no longer takes flags: `matches(left, right)`.
- An invalid static pattern is a schema error. `.pattern()`, `buildPatternRule()` and `matches()` throw as soon as the schema is built. In a document not built with the builders, a `regex` rule with an invalid pattern throws when it is evaluated, and a `matches` predicate with an invalid pattern is unresolved. A pattern that `matches` takes from another field is unresolved when invalid. A `flags` member is ignored.

New helpers: `isIRegexp(pattern)`, `parseIRegexp(pattern)` and `compileIRegexp(pattern)`. Besides the RFC grammar, they reject nested range quantifiers such as `(a{2,4}){2,4}` and range bounds above 1000 (`I_REGEXP_MAX_RANGE_BOUND`).

Migrating a pattern:

| JavaScript regex       | I-Regexp                                    |
| ---------------------- | ------------------------------------------- |
| `^\d{5}$`              | `[0-9]{5}`                                  |
| `@apple.com$` (search) | `.*@apple\.com`                             |
| `^RAL\s?\d{4}$`        | `RAL ?[0-9]{4}`                             |
| `^abc$` with flag `i`  | `[Aa][Bb][Cc]`                              |
| `^a\sb$`               | `a b` (only a space) or `a[ \t]b`           |
| `\bapple\b` (search)   | `(.*[^A-Za-z0-9_])?apple([^A-Za-z0-9_].*)?` |
