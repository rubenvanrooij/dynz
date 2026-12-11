---
"dynz": minor
---

A required field inside an optional object is now required whenever that object is present. `required` is no longer inherited from ancestors: a field's `required` depends only on its own `required`. `included` and `mutable` are still inherited.

```ts
const schema = object({ p: object({ name: string() }).optional() });

await validate(schema, undefined, { p: {} }); // now fails: $.p.name is required
await validate(schema, undefined, {}); // still passes: p is absent, so its fields aren't checked
```

**Behavior change:** data that leaves required fields of an optional object empty now fails, also inside the objects of an optional array. `isRequired()`, `getIncludedPaths()` and the form hooks (`useIsRequired` in `@dynz/vue` and `@dynz/react-hook-form`) report such a field as required, also while its object is still empty.
