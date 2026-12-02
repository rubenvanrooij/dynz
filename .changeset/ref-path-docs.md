---
"dynz": patch
---

Docs: `ref()` explains how paths resolve. A path without `$` is relative to the parent of the referencing field (its siblings, also inside nested objects and array items); a path starting with `$` is absolute from the root. Before, the JSDoc wrongly said every path started at the root. Behavior is unchanged.
