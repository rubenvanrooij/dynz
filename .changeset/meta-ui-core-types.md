---
"dynz": patch
---

`meta` and `ui` are now part of the core schema types, and `setUi` merges.

- `BaseSchema` declares `meta?: SchemaMeta` and `ui?: JsonRecord`, so a plain schema object such as `{ type: "string", meta: { title: "Name" }, ui: { widget: "text" } }` type-checks as a `Schema`. Validation still ignores both.
- `setUi` now shallow-merges into the existing `ui` object on every builder, matching its type: `.setUi({ label: "A" }).setUi({ widget: "textarea" })` keeps both keys. Before, the second call replaced the first.

**Behavior change:** code that relied on a later `setUi` call dropping keys from an earlier one now keeps those keys. Set them explicitly (for example to `null`) if you need to override them.
