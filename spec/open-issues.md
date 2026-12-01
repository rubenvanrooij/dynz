# Open issues

Places where the reference implementation's behavior is ambiguous, non-portable, or
diverges from this specification. Each entry should become a GitHub issue; remove it here
once resolved in both spec and implementation.

## No format version marker

`serialize()` is `JSON.stringify(schema)` and emits no version. Chapter 2 defines an
optional `$dynz` root member; the implementation should emit it, at least from `serialize()`.

## `meta` and `ui` are not part of the core types

The fluent builders set `meta` (`setMeta`, `describe`) and `ui` (`setUi`), but `BaseSchema`
in `packages/dynz/src/types/schema.ts` doesn't declare either. They are on the wire, so the
spec documents them (§1.3); the types should too.

## Static values of type `Date` do not survive JSON

`Static<T>` allows `T = Date`, and builders like `eq(ref("x"), new Date())` produce
`{ "type": "st", "value": <Date> }`. `JSON.stringify` turns this into an ISO string, and
after a round trip the evaluator compares a string to a date. The spec should pick one
encoding (e.g. RFC 3339 string interpreted by context, or a tagged form) and the
implementation should revive it, as `withDefault` already does for `default`.

## Date instances over JSON require `coerce`

A `date` node without `coerce: true` only accepts runtime `Date` objects, so it can never be
satisfied by a JSON instance. Consider coercing RFC 3339 strings by default.

## Coercion follows ECMAScript

`coerce` uses `Number()` and JS truthiness (`new Boolean(value)`), so e.g. `""` → `0` and
`"0"` → `true`. Other runtimes have to reproduce these rules exactly. Consider narrowing
coercion to a small, explicitly specified set of conversions.

## Regex dialect

The `regex` rule and `matches` predicate use ECMAScript `RegExp`. Other runtimes
(Python `re`, Go RE2, .NET) differ in syntax and semantics. Proposal: restrict portable
documents to [I-Regexp (RFC 9485)](https://www.rfc-editor.org/rfc/rfc9485) and make
other patterns implementation-defined.

## `email` rule definition

The rule's accepted syntax must be specified exactly (a regex in I-Regexp, or a reference to
an RFC subset) for evaluators to agree.

## Reference path documentation conflicts

`ref()`'s JSDoc says paths are "relative to the schema root", but `ensureAbsolutePath`
resolves non-`$` paths against the parent of the current node (siblings). Chapter 3 will
specify the sibling behavior; the JSDoc should be corrected.

## Same type names for rules and transformers

`min` and `max` are both rule types and transformer types. They live in different
positions, so this is unambiguous, but the spec has to state that rule and function type
namespaces are separate.

## Undeclared errors become exceptions

When an `object`/`array`/`discriminated_union` instance fails `isObject`/`isArray` after
the type check passed (which shouldn't happen), `_validate` throws. Exceptions are also
thrown for malformed private values. The spec should define which conditions are document
errors (reject the document) and which are instance errors (validation result).

## Unknown rule types pass silently

`validateRule` in `packages/dynz/src/rules/validate.ts` switches on the rule type and returns
`undefined` (= pass) for anything it doesn't know. A typo such as `{ "type": "minlength" }`
disables the rule without any signal. §5.1 requires rejecting the document.

## Rules on inapplicable types throw

A rule on a schema type it doesn't apply to throws at validation time (e.g. `min` on a
string: "minRule expects a number value"). The number fluent builder even offers
`d.number().isNumeric()`, which always throws, with the message
"emailRule expects a string value". Either remove `isNumeric` from the number builder or
make the rule accept numbers; and validate applicability (§5.4) up front.

## Unresolved parameters are inconsistent

When a rule parameter can't be resolved (missing reference, wrong type), every rule passes
except `equals`, which compares the value against `undefined` and fails. For example,
`b.equals(ref("a"))` fails while `a` is empty, but `b.min(ref("a"))` passes. Pick one
behavior and apply it everywhere.

## `max_precision` and exponent notation

`getPrecision` counts the digits after `.` in `value.toString()`. Numbers that JavaScript
prints in exponent notation (`1e-7`, `1.5e-10`) report precision 0, so `max_precision(2)`
accepts `0.0000001`. The spec should define precision in terms of the decimal value.

## `required` is inherited from ancestors

`resolveProperty` requires the property to be `true` on every ancestor. That makes sense for
`included` and `mutable`, but for `required` it means a field declared required inside an
optional object is never required: `{ p: {} }` passes against
`object({ p: object({ name: string() }).optional() })`. The common expectation is "if `p` is
supplied, `p.name` is required". Conformance case `conditions.json` › "required inside an
optional object" pins the current behavior.

## Root property is evaluated twice

`resolveProperty` evaluates the root node's property once in the ancestor loop (with path
`$`) and again at the end with the full node path. A predicate on the root's `required`,
`included`, or `mutable` with relative references therefore resolves against two different
bases. The final evaluation looks unintended.

## `mutable` compares JSON text

`valueChanged` compares `JSON.stringify(current)` with `JSON.stringify(new)`, so objects
with the same members in a different order count as changed, and dates are compared through
their string form. Specify structural equality instead.

## `max_date` / `min_date` messages are inverted

`max_date` fails with "… is after or on …" but `max_date` allows equality; `min_date`
likewise. Messages are implementation-defined, but these are misleading.
