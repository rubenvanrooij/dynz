---
"@dynz/vue": patch
"@dynz/react-hook-form": patch
---

The type declarations import their `dynz` types from the installed `dynz` instead of carrying a copy of them. Before, `index.d.mts` and `index.d.cts` contained their own `ObjectSchema`, `Predicate`, `SchemaValues` and so on, from the `dynz` they were built with. These are different types from the app's `dynz`, so:

- a dynz `Predicate` was not accepted by `usePredicate` or by the `cond` of `When`;
- a generic `TSchema extends ObjectSchema<never>` did not satisfy the constraint of `useDynzForm` (or `dynzResolver`);
- the values passed to the `handleSubmit` callback were not the dynz `SchemaValues<TSchema>`.
