# Conformance suite

Language-neutral test cases for dynz evaluators. Each `*.json` file in `cases/` is a group:

```json
{
  "description": "What this group covers",
  "spec": "01-data-model.md#14-schema-types",
  "cases": [
    {
      "description": "One document under test",
      "schema": { "type": "string" },
      "tests": [
        { "description": "valid", "value": "hello", "valid": true, "output": "hello" },
        { "description": "wrong type", "value": 1, "valid": false, "errors": [{ "path": "$", "code": "type" }] }
      ]
    }
  ]
}
```

## Test fields

| Field | Required | Meaning |
| --- | --- | --- |
| `description` | yes | Human-readable name |
| `value` | no | The instance (new values). Absent means "no value supplied" |
| `current` | no | The current values, for mutability checks. Absent means "no current values" |
| `options` | no | Evaluator options: `stripNotIncludedValues` (boolean) |
| `valid` | yes | Expected `success` |
| `output` | no | Expected validated values when `valid` is `true`. Compared after JSON normalization: members whose value is "no value" are treated as absent |
| `errors` | no | Expected errors when `valid` is `false`, as `{ path, code }` pairs, optionally with `customCode`. Compared as an **unordered** multiset; messages are implementation-defined and not compared. If any expected error states `customCode`, all of them must |
| `openIssue` | no | Anchor in [`open-issues.md`](../open-issues.md). The test pins current behavior that is under discussion and may change in a later format version |

## Running against an implementation

An implementation passes a test when, for `validate(schema, current, value, options)`:

1. `success` equals `valid`;
2. if `output` is present, the normalized values deep-equal `output`;
3. if `errors` is present, the multiset of `{ path, code }` (plus `customCode` where stated) of the returned errors equals `errors`.

The reference implementation's runner is `packages/dynz/src/conformance.test.ts`.
