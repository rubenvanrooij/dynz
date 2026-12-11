---
"dynz": minor
---

`validate` takes the current time as an option, `now`, and a new `now()` function makes it available to rules. Checks relative to today are now plain data, without custom rules:

```ts
birthdate: date()
  .max(now(), "in_future")
  .satisfies(gte(age(ref("birthdate")), 18), "too_young")
```

`now` defaults to `new Date()`, read once per `validate` call, so every rule in one call sees the same moment, and so does the resource lookup `validate` runs first. `evaluateResources`, `getEnabledResources` and `isIncluded` take it as an optional last argument. Pass it to pin the time in tests, or to use one moment for a whole server request.

`age()` counts up to that `now`, and it now counts on the UTC calendar like the other date functions. Before, it used the machine's local time zone, so the same birth date could give a different age in the browser and on the server around a birthday. Someone born on `"2007-12-11"` now turns 18 at `2025-12-11T00:00:00Z` wherever the check runs.
