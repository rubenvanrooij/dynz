# 1. Data model

A dynz document is a JSON value. Every construct in it — schema nodes, rules, predicates,
transformers, references — is a JSON object discriminated by a string `type` member.
A dynz document contains no executable code; how a construct behaves is defined by this
specification, not by the document.

## 1.1 Encoding

- A dynz document MUST be valid JSON as defined by RFC 8259 and SHOULD be encoded as UTF-8.
- Object member names within a single JSON object MUST be unique.
- Evaluators MUST NOT depend on the order of members within a JSON object, **except** for
  the order of `fields` in an object schema, which determines the order of validation
  errors (see chapter 7). Arrays are always ordered.
- A member whose value would be `undefined` in the producing language MUST be omitted.
  Evaluators MUST treat an absent member and a member set to its documented default
  identically.
- Evaluators MUST ignore unknown members on schema nodes, so that producers can attach
  extra data (see `meta` and `ui` in [§1.3](#13-common-schema-members)).

## 1.2 Schema nodes

A schema node is a JSON object with a `type` member whose value is one of:

| `type` | Instance value | Section |
| --- | --- | --- |
| `"string"` | JSON string | [§1.4.1](#141-string) |
| `"number"` | JSON number (finite) | [§1.4.2](#142-number) |
| `"boolean"` | JSON `true` / `false` | [§1.4.3](#143-boolean) |
| `"date"` | Date-time (see [§1.6](#16-dates)) | [§1.4.4](#144-date) |
| `"enum"` | One of a fixed set of strings/numbers | [§1.4.5](#145-enum) |
| `"options"` | One of a list of (possibly conditionally enabled) primitives | [§1.4.6](#146-options) |
| `"literal"` | Exactly one fixed primitive | [§1.4.7](#147-literal) |
| `"file"` | A file (runtime-specific, see [§1.4.8](#148-file)) | [§1.4.8](#148-file) |
| `"object"` | JSON object with named fields | [§1.4.9](#149-object) |
| `"array"` | JSON array of a single item schema | [§1.4.10](#1410-array) |
| `"discriminated_union"` | JSON object, one of several shapes selected by a key | [§1.4.11](#1411-discriminated_union) |
| `"expression"` | A derived (computed) value; never supplied by the instance | [§1.4.12](#1412-expression) |

An evaluator that encounters an unknown schema `type` MUST reject the document.

## 1.3 Common schema members

Every schema node MAY carry the following members. Defaults apply when the member is absent.

| Member | Type | Default | Meaning |
| --- | --- | --- | --- |
| `required` | boolean \| predicate | `true` | Whether the instance must supply a non-null value (ch. 6) |
| `included` | boolean \| predicate | `true` | Whether the field is part of the instance at all (ch. 6) |
| `mutable` | boolean \| predicate | `true` | Whether the value may change relative to the current value (ch. 6) |
| `private` | boolean | `false` | Whether the value is exchanged as a private value (ch. 9) |
| `default` | instance value | — | Value used when the instance supplies `null` or nothing |
| `rules` | array of rules | `[]` | Validation constraints (ch. 5). Not allowed on `literal`, `expression`, `discriminated_union` |
| `coerce` | boolean | `false` | Whether to coerce the instance before type checking ([§1.5](#15-coercion)). Allowed on `string`, `number`, `boolean`, `date`, `array`, `expression` |
| `meta` | object | — | Descriptive metadata (`id`, `title`, `description`, `deprecated`, plus any other keys). Evaluators MUST NOT let `meta` affect validation |
| `ui` | object | — | Renderer hints. Evaluators MUST NOT let `ui` affect validation |

Predicates are defined in chapter 4.

## 1.4 Schema types

### 1.4.1 `string`

The instance MUST be a JSON string. No additional members.

### 1.4.2 `number`

The instance MUST be a JSON number. Evaluators MUST represent numbers as IEEE 754
binary64 values; `NaN` and infinities are not valid instances (they are not representable
in JSON and MUST fail the type check if produced by coercion).

### 1.4.3 `boolean`

The instance MUST be `true` or `false`.

### 1.4.4 `date`

The instance MUST be a date-time as defined in [§1.6](#16-dates).

### 1.4.5 `enum`

| Member | Type | Required |
| --- | --- | --- |
| `enum` | object mapping names to strings or numbers | yes |

The instance MUST be strictly equal to one of the **values** of `enum` (not its names).

```json
{ "type": "enum", "enum": { "ACTIVE": "active", "INACTIVE": "inactive" } }
```

### 1.4.6 `options`

| Member | Type | Required |
| --- | --- | --- |
| `options` | array of option entries | yes |

An option entry is either a primitive (string, number, boolean) or an object
`{ "value": <primitive>, "enabled": <boolean | predicate> }`. The instance MUST be strictly
equal to the value of an entry that is enabled; primitive entries are always enabled.
Predicates in `enabled` are evaluated with the options node as the current path.

### 1.4.7 `literal`

| Member | Type | Required |
| --- | --- | --- |
| `value` | string, number, boolean, or `null` | yes |

The instance MUST be strictly equal to `value`.

### 1.4.8 `file`

The instance is a file object provided by the host runtime. Files have no JSON
representation; evaluators that cannot receive files (e.g. a JSON-only API) MAY reject
documents containing `file` nodes. The file properties that rules read (size, MIME type)
are defined in chapter 5.

### 1.4.9 `object`

| Member | Type | Required |
| --- | --- | --- |
| `fields` | object mapping field names to schema nodes | yes |
| `resources` | object mapping resource names to resources | no (ch. 8) |

The instance MUST be a JSON object (not an array, not `null`). Each field is validated
against the instance member of the same name. Instance members without a corresponding
field are dropped from the validated output.

### 1.4.10 `array`

| Member | Type | Required |
| --- | --- | --- |
| `schema` | schema node | yes |

The instance MUST be a JSON array. Every element is validated against `schema`.
`mutable` is not enforced for elements (array items are always mutable).

### 1.4.11 `discriminated_union`

| Member | Type | Required |
| --- | --- | --- |
| `key` | string | yes |
| `schemas` | array of members | yes |

A member is an object whose `key` member is a primitive (string, number, boolean) — the
discriminator value — and whose other members are schema nodes.

The instance MUST be a JSON object. The evaluator selects the first member whose
discriminator value strictly equals `instance[key]`; if none matches, validation fails with
a `type` error. Every other member of the selected member is then validated like an object
field. The output contains the discriminator value from the member definition.

```json
{
  "type": "discriminated_union",
  "key": "kind",
  "schemas": [
    { "kind": "email", "address": { "type": "string" } },
    { "kind": "phone", "number": { "type": "string" } }
  ]
}
```

### 1.4.12 `expression`

| Member | Type | Required |
| --- | --- | --- |
| `value` | parameter value ([§1.7](#17-parameter-values)) | yes |

An expression node does not read the instance. Its output is the result of evaluating
`value`. Expression nodes never produce validation errors.

## 1.5 Coercion

When `coerce` is `true`, the evaluator converts the instance value **after** applying the
default and **before** the required check and type check. `null` and absent values are
never coerced.

| Target type | Conversion |
| --- | --- |
| `string` | numbers and booleans → their canonical string form; others unchanged |
| `number` | strings → numeric value per ECMAScript `Number()`; unparsable input yields a value that fails the type check |
| `boolean` | `"true"` → `true`, `"false"` → `false`; other values → ECMAScript truthiness (see [open issue](./open-issues.md#coercion-follows-ecmascript)) |
| `date` | strings and numbers → date-time ([§1.6](#16-dates)) |
| `array` | strings → array of characters; others unchanged |

## 1.6 Dates

JSON has no date type. A date-time is transported as a string in
[RFC 3339](https://www.rfc-editor.org/rfc/rfc3339) format (e.g. `"2024-03-01T12:00:00Z"`)
and evaluated as an instant in time.

- `default` values of `date` nodes MUST be RFC 3339 strings.
- Instance values of `date` nodes without `coerce` are runtime date objects; over JSON
  they MUST be sent with `coerce: true`.
- Date-only strings (`"2024-03-01"`) are interpreted as midnight UTC.

Calendar-aware operations (start/end of day, same calendar day, age) are defined in
chapter 4 and are evaluated in UTC unless stated otherwise.

## 1.7 Parameter values

Wherever a rule, predicate, or transformer takes an argument, the argument is a
**parameter value**: one of the following JSON objects.

| Form | Shape | Meaning |
| --- | --- | --- |
| Static | `{ "type": "st", "value": <JSON value> }` | A constant |
| Reference | `{ "type": "_dref", "path": <string> }` | The value of another field (ch. 3) |
| Resource reference | `{ "type": "_rref", "path": <string> }` | Part of a looked-up resource (ch. 8) |
| Predicate | `{ "type": <predicate type>, ... }` | A boolean expression (ch. 4) |
| Transformer | `{ "type": <transformer type>, ... }` | A computed value (ch. 4) |

A parameter MAY be absent where the construct declares it optional; an absent parameter
evaluates to "no value".

The type names `st`, `_dref`, and `_rref` are reserved and MUST NOT be used for predicates
or transformers.
