# dynz Specification

**Status:** Draft — format version `0.1`
**Reference implementation:** [`packages/dynz`](../packages/dynz)

This directory defines the dynz schema format without reference to TypeScript, so that
any runtime can produce, transport, and evaluate dynz schemas and get the same results.

The specification consists of three parts that are versioned together:

| Part | File(s) | Purpose |
| --- | --- | --- |
| Prose | `*.md` in this directory | Normative description of the format and its semantics |
| Meta-schema | [`dynz.schema.json`](./dynz.schema.json) | JSON Schema (2020-12) for a serialized dynz schema document |
| Conformance suite | [`conformance/`](./conformance) | Language-neutral test cases every implementation must pass |

When the prose and the conformance suite disagree, it is a bug in the specification; file
an issue. When the reference implementation and the specification disagree, the
discrepancy is recorded in [open-issues.md](./open-issues.md) until resolved.

## Conventions

The key words **MUST**, **MUST NOT**, **REQUIRED**, **SHALL**, **SHALL NOT**, **SHOULD**,
**SHOULD NOT**, **RECOMMENDED**, **MAY**, and **OPTIONAL** are to be interpreted as
described in [RFC 2119](https://www.rfc-editor.org/rfc/rfc2119) and
[RFC 8174](https://www.rfc-editor.org/rfc/rfc8174) when, and only when, they appear in
all capitals.

- A **dynz document** is a JSON value ([RFC 8259](https://www.rfc-editor.org/rfc/rfc8259))
  whose root is a schema node.
- A **producer** creates dynz documents (e.g. a backend building a schema per request).
- An **evaluator** consumes a dynz document together with input values and computes
  validation results, resolved properties, and derived values.
- An **instance** is the data being validated against a document.

## Contents

| # | Chapter | Status |
| --- | --- | --- |
| 1 | [Data model](./01-data-model.md) | Draft |
| 2 | [Versioning](./02-versioning.md) | Draft |
| 3 | Paths and references | Planned |
| 4 | Expressions (predicates and transformers) | Planned |
| 5 | [Rules](./05-rules.md) | Draft |
| 6 | [Conditions](./06-conditions.md) (`required`, `included`, `mutable`) | Draft |
| 7 | [Validation algorithm and results](./07-validation.md) | Draft |
| 8 | Resources | Planned |
| 9 | Profile: private values and masking | Planned |
| 10 | Profile: introspection | Planned |
| — | [Open issues](./open-issues.md) | Living document |

## Changing the format

Any change that affects what a dynz document may contain, or how an evaluator interprets
it, MUST update the relevant chapter, the meta-schema, and the conformance suite in the
same change. See [AGENTS.md](../AGENTS.md).
