---
"dynz": minor
"@dynz/form-resources": minor
"@dynz/vue": minor
"@dynz/react-hook-form": minor
---

A form's `schemaOptions.now` now also applies to the form itself. `useDynzForm` (Vue and React Hook Form) uses it for `now()` and `age()` in the included, required and mutable conditions, in options and in resource lookups, so the form shows the fields its validation requires. Without `now`, they read the clock as before.

To support this, `isRequired`, `isMutable`, `getIncludedPaths`, `getOptions` and `getOptionsForSchema` take an optional `now`, and `createResourceCache` takes `{ now }` (a `Date` or a getter). The Vue `DynzContext` and `provideDynzContext` take `now` too.
