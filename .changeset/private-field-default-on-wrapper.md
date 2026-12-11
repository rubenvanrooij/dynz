---
"@dynz/to-json-schema": patch
---

A private field's `default` and `meta` (`$id`, `title`, `description`, `deprecated` and other keys) now sit on the plain/masked wrapper instead of on the value schema inside it. The default is given in the wrapper's wire form, `{ "state": "plain", "value": X }`, so tools that fill in defaults use it. Date defaults are ISO strings inside that object. Non-private fields are unchanged.
