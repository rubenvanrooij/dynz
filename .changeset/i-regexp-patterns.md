---
"dynz": minor
---

Portable regex patterns: the `regex` rule and the `matches` predicate accept I-Regexp (RFC 9485) patterns.

- New optional member `syntax` on the `regex` rule and the `matches` predicate: `"i-regexp"` or `"ecmascript"`. Without it, patterns behave as before (`"ecmascript"`).
- With `syntax: "i-regexp"`, the pattern always matches the whole value, `^` and `$` are ordinary characters, `.` doesn't match `\n` or `\r`, and `flags` is not allowed.
- New builders: `string().pattern(pattern, code?)` and `matches(left, right, { syntax: "i-regexp" })`. `matches(left, right, flags)` keeps working.
- New helpers: `isIRegexp(pattern)`, `parseIRegexp(pattern)` and `compileIRegexp(pattern)`. Besides the RFC grammar, they reject nested range quantifiers such as `(a{2,4}){2,4}` and range bounds above 1000 (`I_REGEXP_MAX_RANGE_BOUND`).
- A `regex` rule or `matches` predicate with `syntax: "i-regexp"` that has `flags` or an invalid pattern written in the schema makes `validate()` throw. An invalid pattern taken from a referenced field makes `matches` unresolved instead.

Migrating a pattern:

| ECMAScript | I-Regexp |
| --- | --- |
| `^\d{5}$` | `[0-9]{5}` |
| `@apple.com$` (search) | `.*@apple\.com` |
| `^RAL\s?\d{4}$` | `RAL ?[0-9]{4}` |
| `^abc$` with flag `i` | `[Aa][Bb][Cc]` |
