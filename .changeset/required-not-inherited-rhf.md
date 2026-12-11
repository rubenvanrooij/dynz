---
"@dynz/react-hook-form": patch
---

`useIsRequired` no longer re-renders when a `required` predicate on an ancestor changes, since `required` is not inherited anymore.
