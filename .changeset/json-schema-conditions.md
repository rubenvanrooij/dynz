---
"@dynz/to-json-schema": minor
---

Conditional fields and rules now appear in the generated JSON Schema, as `if` / `then` / `else` in the `allOf` of the object that holds the field:

- An `included` predicate requires the field when it holds (if the field is required) and forbids it when it doesn't.
- A `required` predicate requires the field when it holds.
- A `conditional` rule applies its `then` rule to the field when the predicate holds. Cases are tried in order and only the first match applies, as in dynz.

This works for predicates that compare a sibling field with a static value: `and`, `or`, `eq`, `neq`, `in`, `nin`, `gt`, `gte`, `lt`, `lte` (on number fields) and `matches` (on string fields). The output follows dynz's rules for missing values: an empty field with a default reads as its default, and a predicate without a result counts as `true` for `required` / `included`.

Other conditions are reported with `errorMode` and left out, as before: references to fields of another object, to date or private fields, conditions inside a private value, references compared with references, transformers, and every condition under `strict: true`. Generated schemas only get stricter where `validate()` already rejects the payload. Below an optional object or array, conditions don't add `required`: dynz doesn't require a field there either, even when the parent is present.
