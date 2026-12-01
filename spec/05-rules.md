# 5. Rules

A rule is a validation constraint on a single schema node. Rules appear in the node's
`rules` array (§1.3) and are evaluated by the validation algorithm (chapter 7) after the
type check succeeds.

## 5.1 Rule objects

A rule is a JSON object with:

| Member | Type | Required | Meaning |
| --- | --- | --- | --- |
| `type` | string | yes | The rule type, one of [§5.5](#55-rule-catalog) |
| `code` | string | no | A custom error code reported as `customCode` when the rule fails |
| *parameters* | per rule | per rule | See [§5.5](#55-rule-catalog) |

An evaluator MUST reject a document that contains a rule with an unknown `type`, or a rule
on a schema type it is not applicable to ([§5.4](#54-applicability)).

## 5.2 Evaluation

For a node whose value is present and has passed the type check:

1. **Resolve conditional rules.** Each `conditional` rule is replaced by the `then` rule of
   its first case whose `when` predicate evaluates to `true`, or removed if no case does
   ([§5.3](#53-conditional)).
2. **Evaluate in order.** The resulting rules are evaluated in array order. The first rule
   that fails produces the node's error; the remaining rules are **not** evaluated.
3. **Children.** When a rule on an `object`, `array`, or `discriminated_union` node fails,
   its children are not validated.

Rules are not evaluated when the value is absent (`null` or no value after applying the
default).

### 5.2.1 Parameters

Rule parameters are parameter values (§1.7). Before comparison, a resolved parameter is
converted to the rule's **expected parameter type** using the conversions of §1.5
(for example, the static string `"5"` becomes the number `5` for `min`). If the result is
not a valid value of the expected type, the parameter is **unresolved**.

A rule with an unresolved parameter **passes**, with one exception: `equals` compares the
value against "no value", which fails (see [open issue](./open-issues.md#unresolved-parameters-are-inconsistent)).

A reference to a field that is not included, absent, or not of a valid type is unresolved.

### 5.2.2 Errors

A failing rule produces an error (chapter 7) with:

- `code` — the rule `type`;
- `customCode` — the rule's `code` if present, otherwise the rule `type`;
- the resolved parameter values under the parameter's member name (e.g. `min`).

## 5.3 `conditional`

```json
{
  "type": "conditional",
  "cases": [
    { "when": <predicate>, "then": <rule> }
  ]
}
```

`then` MUST NOT itself be a `conditional` rule. Predicates are evaluated with the path of
the node carrying the rule. A predicate that does not evaluate to a boolean counts as
`false`. `conditional` has no `code`; the selected rule's `code` applies.

## 5.4 Applicability

| Rule | string | number | boolean | date | enum | options | file | object | array |
| --- | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: |
| `equals`, `not_equals` | ✓ | ✓ | ✓ | | ✓ | ✓ | | | |
| `one_of`, `not_one_of` | ✓ | ✓ | | | ✓ | ✓ | | | |
| `min`, `max`, `max_precision` | | ✓ | | | | | | | |
| `min_length`, `max_length` | ✓ | | | | | | | | ✓ |
| `includes`, `not_includes` | ✓ | | | | | | | | ✓ |
| `regex`, `email`, `is_numeric` | ✓ | | | | | | | | |
| `min_date`, `max_date`, `after`, `before` | | | | ✓ | | | | | |
| `same_calendar`, `boundary_day` | | | | ✓ | | | | | |
| `min_size`, `max_size`, `mime_type` | | | | | | | ✓ | | |
| `min_entries`, `max_entries` | | | | | | | | ✓ | |
| `satisfies`, `conditional`, `custom` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |

`literal`, `expression`, and `discriminated_union` nodes do not take rules.

## 5.5 Rule catalog

In the table below, *v* is the node's value and each parameter is the resolved, converted
parameter. Equality is strict equality on primitives; two date-times are equal when they
denote the same instant.

| `type` | Parameters (expected type) | Passes when |
| --- | --- | --- |
| `equals` | `equals` (node's type) | *v* equals `equals` |
| `not_equals` | `notEquals` (node's type) | *v* does not equal `notEquals`; passes when unresolved |
| `one_of` | `values` (array of parameter values, unconverted) | *v* is strictly equal to at least one value |
| `not_one_of` | `values` (array of parameter values, unconverted) | *v* is strictly equal to none of the values |
| `min` | `min` (number) | *v* ≥ `min` |
| `max` | `max` (number) | *v* ≤ `max` |
| `max_precision` | `maxPrecision` (number) | the number of decimal digits of *v* ≤ `maxPrecision` ([open issue](./open-issues.md#max_precision-and-exponent-notation)) |
| `min_length` | `min` (number) | length of *v* ≥ `min` (string length in UTF-16 code units; array length) |
| `max_length` | `max` (number) | length of *v* ≤ `max` |
| `includes` | `includes` (unconverted) | string *v* contains `includes` as a substring; array *v* has an element strictly equal to `includes` |
| `not_includes` | `notIncludes` (unconverted) | negation of `includes` |
| `regex` | `regex` (string, literal), `flags` (string, optional) | `regex` with `flags` matches somewhere in *v* (see [open issue](./open-issues.md#regex-dialect)) |
| `email` | — | *v* matches the e-mail grammar of [§5.6](#56-e-mail-grammar) |
| `is_numeric` | — | *v* is not empty and parses as a number per ECMAScript `Number()` |
| `min_date` | `min` (date-time) | *v* ≥ `min` |
| `max_date` | `max` (date-time) | *v* ≤ `max` |
| `after` | `after` (date-time) | *v* > `after` |
| `before` | `before` (date-time) | *v* < `before` |
| `same_calendar` | `date` (date-time), `unit` (`"day"` \| `"month"` \| `"year"`, literal) | *v* and `date` fall in the same UTC day / month (and year) / year |
| `boundary_day` | `edge` (`"first"` \| `"last"`), `unit` (`"month"` \| `"year"`), both literal | *v* falls on the first/last UTC day of its month/year |
| `min_size` | `min` (number) | file size in bytes ≥ `min` |
| `max_size` | `max` (number) | file size in bytes ≤ `max` |
| `mime_type` | `mimeType` (string or array of strings, unconverted) | the file's MIME type equals one of the given types |
| `min_entries` | `min` (number) | number of members of *v* ≥ `min` |
| `max_entries` | `max` (number) | number of members of *v* ≤ `max` |
| `satisfies` | `predicate` (predicate) | `predicate` does not evaluate to `false` |
| `custom` | `name` (string, literal), `params` (object of parameter values) | the host's custom rule `name` accepts *v* ([§5.7](#57-custom-rules)) |

## 5.6 E-mail grammar

A value passes `email` when it matches, case-insensitively:

```
^(?!\.)(?!.*\.\.)([a-z0-9_'+\-.]*)[a-z0-9_'+-]@([a-z0-9][a-z0-9-]*\.)+[a-z]{2,}$
```

That is: a local part of letters, digits, and `_ ' + - .` that does not start with a dot,
contains no `..`, and does not end with a dot; `@`; one or more domain labels starting with a
letter or digit followed by `.`; and a top-level domain of at least two letters.
Internationalized addresses are not accepted.

## 5.7 Custom rules

`custom` is an extension point (§2.3). The evaluator looks up `name` among host-supplied
rule functions and calls it with the value and the resolved `params`. An evaluator MUST
fail validation of the document (not silently pass) when `name` is not registered.
The function returns success, or failure with an optional object of JSON primitives that
the evaluator reports as `result` on the error.
