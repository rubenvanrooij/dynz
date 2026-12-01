# 6. Conditions

Three schema members control whether and how a node takes part in validation:

| Member | Default | When `false` |
| --- | --- | --- |
| `included` | `true` | The node is not part of the instance. A supplied value is an error (or is stripped) |
| `required` | `true` | A missing value is allowed |
| `mutable` | `true` | The value MUST NOT differ from the current value |

Each member is either a boolean or a predicate (chapter 4).

## 6.1 Evaluating a member on one node

The **local value** of member *m* on node *N* at path *P*:

1. If *m* is absent → the default (`true`).
2. If *m* is a boolean → that boolean.
3. If *m* is a predicate → evaluate it with *P* as the current path (references without
   `$` resolve against *N*'s siblings, chapter 3). If the result is a boolean, that boolean;
   otherwise → the default.

Predicates see the **submitted** (new) values, with defaults applied, not the current values.

## 6.2 Effective value

The **effective value** of member *m* at path *P* is `true` only if the local value of *m*
is `true` on the root node, on every ancestor of *P*, and on the node at *P* itself.
If *P* does not exist in the instance's shape — e.g. it is inside a discriminated-union
member that the instance did not select — the effective value is `false`.

Consequences:

- A node inside a non-included object is not included.
- A node inside an immutable object is immutable.
- A node inside an object with `required: false` is **not required**, even when the object
  itself is supplied (see [open issue](./open-issues.md#required-is-inherited-from-ancestors)).

## 6.3 `included`

When the effective `included` of a node is `false`:

- If the evaluator option `stripNotIncludedValues` is `true`, the node's output is "no
  value" and no error is reported.
- Otherwise, if a value (not `null`) is present, validation fails with an `included` error.
- Otherwise the node's output is "no value".

The node's children, rules, and type are not checked. References to a non-included field
resolve to "no value".

## 6.4 `required`

When the effective `required` is `true` and the value — after applying `default` and
coercion — is absent or `null`, validation fails with a `required` error. When it is
`false` and the value is absent or `null`, the node passes with output "no value" and no
type check or rules apply.

## 6.5 `mutable`

Mutability is only enforced when the caller supplies current values. When enforced and the
effective `mutable` of a node is `false`, the evaluator compares the current and new
values; if they differ, validation fails with an `immutable` error at that node, and its
children are not validated.

- Two values are equal when their JSON serializations are identical (member order matters;
  see [open issue](./open-issues.md#mutable-compares-json-text)).
- For private nodes (chapter 9), only two plain values are compared; a masked value never
  counts as changed.
- Mutability is **not** enforced for an array's items or anything nested in them.
