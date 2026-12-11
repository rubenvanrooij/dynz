---
"@dynz/to-json-schema": patch
---

A private field's `default` and its meta annotations (`$id`, `title`, `description`, `deprecated`) now sit on the plain/masked wrapper instead of on the value schema inside it. The default is given in the wrapper's wire form, `{ "state": "plain", "value": X }`, so tools that fill in defaults use it. Date defaults are ISO strings inside that object. Other meta keys, such as `examples` or `format`, describe the value and stay on the value schema. Non-private fields are unchanged.
