# 7. Validation algorithm and results

## 7.1 Inputs

| Input | Meaning |
| --- | --- |
| *document* | A dynz document |
| *current* | Optional. The previously stored values; enables mutability checks (§6.5) |
| *new* | The instance being validated |
| *options* | `stripNotIncludedValues` (boolean, default `false`); host extensions: custom rules (§5.7) and resource resolvers (chapter 8) |

Resources are looked up first (chapter 8). Then the root node is validated at path `$`.

## 7.2 Paths

Error paths are absolute: `$` is the root, an object or union field appends `.` and the
field name, an array item appends `.[` index `]`. Examples: `$.address.zip`,
`$.items.[2].price`.

## 7.3 Validating a node

Given node *N* at path *P* with current value *c* and new value *n*, an evaluator performs
these steps **in order**. A step that "fails" ends validation of *N* with exactly one error.

1. **Included.** If the effective `included` (§6.2) is `false`, apply §6.3 and stop.
2. **Expression.** If *N* is an `expression`, the output is its evaluated `value`. Stop.
3. **Masked.** If *N* is private and *n* is masked, the output is *n*. Stop (chapter 9).
4. **Default and coercion.** If *n* is absent or `null`, replace it with *N*'s `default`
   (if any). Then, if `coerce` is `true`, coerce it (§1.5).
5. **Mutable.** If current values were supplied and the effective `mutable` is `false`,
   compare *c* and the original *n* (§6.5); fail with `immutable` if they differ.
6. **Required.** If the value is absent or `null`: fail with `required` when the effective
   `required` is `true`; otherwise the output is "no value". Stop.
7. **Type.** If the value is not a valid instance of *N*'s type (§1.4), fail with `type`.
8. **Rules.** Evaluate rules (§5.2); fail with the first failing rule's error.
9. **Children.**
   - `object`: validate every field against the member of the same name.
   - `array`: validate every item against `schema`, with mutability disabled.
   - `discriminated_union`: select the member (§1.4.11) — fail with `type` if none — and
     validate every non-discriminator member like an object field.

   If every child passes, the output is the object/array of child outputs (for unions,
   including the discriminator value). Otherwise *N* fails with the **concatenation of all
   children's errors**.
10. Otherwise the output is the (defaulted, coerced) value.

Children of a node are independent: an evaluator MAY validate them in any order or
concurrently, but MUST report errors in field declaration order / item index order.

## 7.4 Result

A validation result is one of:

```json
{ "success": true, "values": <output> }
{ "success": false, "errors": [<error>, ...] }
```

`values` contains only fields declared in the document (§1.4.9). Fields whose output is
"no value" are absent.

An error is an object with:

| Member | Meaning |
| --- | --- |
| `path` | Path of the failing node (§7.2) |
| `code` | `included`, `required`, `immutable`, `type`, or the failing rule's `type` |
| `customCode` | The rule's `code` if set; otherwise equal to `code` |
| `message` | Human-readable description. Implementation-defined; MUST NOT be relied on |
| `value` | The node's new value (after default and coercion, where reached) |
| `current` | The node's current value |
| `expectedType` | For `type` errors: *N*'s `type` |
| *parameters* | For rule errors: the resolved rule parameters (§5.2.2) |

Implementations MAY add members. When an error is serialized to JSON, an implementation
MAY omit `schema` and `value`/`current` of private nodes.

## 7.5 Document errors

Some problems are errors in the document rather than in the instance: an unknown schema
type, rule, or function; a rule on a type it does not apply to; an unregistered custom rule.
An evaluator MUST NOT report these as a successful validation. It SHOULD detect them before
validating any instance (see [open issue](./open-issues.md#undeclared-errors-become-exceptions)).
