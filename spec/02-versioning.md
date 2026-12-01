# 2. Versioning

The dynz **format version** identifies the edition of this specification a document was
written against. It is independent of the npm version of the reference implementation.

## 2.1 Version number

The format version has the form `MAJOR.MINOR`:

- **MINOR** increments for additive changes: new schema types, rules, functions, or
  optional members. A document valid under `X.n` remains valid and keeps its meaning under
  `X.m` for every `m > n`.
- **MAJOR** increments for any change that removes a construct or alters the meaning of an
  existing document.

While MAJOR is `0` the format is a draft and MINOR increments MAY be breaking.

## 2.2 Declaring the version

A producer MAY declare the format version on the **root** schema node with the `$dynz`
member:

```json
{ "$dynz": "0.1", "type": "object", "fields": { "name": { "type": "string" } } }
```

- `$dynz` MUST only appear on the root node.
- When `$dynz` is absent, evaluators SHOULD assume the latest version they support.
- An evaluator MUST reject a document whose MAJOR version it does not support, and SHOULD
  reject a document whose MINOR version is higher than it supports. Under MAJOR `0`, an
  evaluator MUST reject any version it does not explicitly support.

> **Note:** the reference implementation does not yet emit `$dynz`. Because evaluators
> ignore unknown members (§1.1), adding it is backwards compatible.

## 2.3 Extensions

Constructs whose behavior is supplied by the host rather than by this specification
(custom rules, resource resolvers) are **extension points**. Their names and parameters
are part of the document; their behavior is not. Documents that use extension points are
portable only between evaluators configured with matching extensions.
