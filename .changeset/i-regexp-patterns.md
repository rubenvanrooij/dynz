---
"dynz": minor
---

Patterns are now portable: the `regex` rule and the `matches` predicate use I-Regexp (RFC 9485) instead of JavaScript regular expressions.

**BREAKING:**

- Patterns are I-Regexp and always match the whole value. `^` and `$` are ordinary characters, `.` doesn't match `\n` or `\r`, and `\d`, `\w`, `\s`, lookaround, backreferences, lazy quantifiers and flags are not supported.
- `string().regex(pattern, flags?, code?)` and `buildRegexRule` are removed. Use `string().pattern(pattern, code?)` or `buildPatternRule`. The rule keeps its type `"regex"` in schema documents.
- `matches(left, right, flags?)` no longer takes flags: `matches(left, right)`.
- A `regex` rule or `matches` predicate with `flags`, or with an invalid pattern written in the schema, is a schema error. It throws when the rule or predicate is evaluated, for example in `validate()` or while a form resolves conditions, but not while the field is empty or excluded. If `matches` takes its pattern from another field and that pattern is invalid, the predicate is unresolved.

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
