# @dynz/to-json-schema

## 0.2.0

### Minor Changes

- 74ce4d3: `equals` and `not_equals` on `date` fields, and `equals` passes when its parameter can't be resolved.
  - `d.date()` has new `.equals(date, code?)` and `.notEquals(date, code?)` methods, also inside `when()`. They accept a `Date`, a reference or a transformer. Two dates are equal when they denote the same instant, also when the input strings use different time-zone offsets.
  - `@dynz/to-json-schema` reports `equals` / `not_equals` on a date as having no JSON Schema equivalent, like the other date comparisons, instead of emitting a `const`.

  **Behavior change:** `equals` now passes when its parameter can't be resolved, like every other rule: the referenced field is empty, not included, or has a value that can't be converted to the field's type, or a resource reference has no data (for example, the lookup's outcome is `not_found`). Before, it failed with "does not equal undefined". A schema that relied on that failure now passes:
  - **Password confirmation where both fields are optional.** To keep rejecting a confirmation while the password is empty, make the password field (or the confirmation field) required.
  - **`equals(resourceRef(...))` when the lookup finds nothing.** To reject input in that case, condition on the resource's outcome, for example with `setIncluded` or a rule under `when()`.

- ca244f5: A `regex` rule converts to an anchored ECMAScript `pattern` (RFC 9485 §5.3), because dynz patterns are now I-Regexp and match the whole value.

  **BREAKING:**
  - The emitted `pattern` is the translated, anchored pattern (for example `[0-9]{5}` becomes `^(?:[0-9]{5})$`), not the rule's pattern as written.
  - A `regex` rule with an invalid I-Regexp pattern no longer emits a `pattern`. It is reported as a conversion issue, which throws when `errorMode` is `"throw"`. A `flags` member is ignored; previously it was ignored with a warning.

  The JSON Schema accepts exactly the same values as dynz in validators that compile patterns with the `u` (Unicode) flag, such as Ajv. Without `u`, `\p{…}` categories and `.` on characters outside the Basic Multilingual Plane behave differently.

### Patch Changes

- Updated dependencies [74ce4d3]
- Updated dependencies [2e94850]
- Updated dependencies [cd4d508]
- Updated dependencies [dfcf58d]
- Updated dependencies [ca244f5]
- Updated dependencies [d7041a0]
- Updated dependencies [f688864]
- Updated dependencies [708d13e]
  - dynz@1.4.0

## 0.1.2

### Patch Changes

- Updated dependencies [a6266c0]
  - dynz@1.3.0

## 0.1.1

### Patch Changes

- 47e2627: Correct package license metadata to MIT to match the repository license.
- Updated dependencies [47e2627]
  - dynz@1.2.1

## 0.1.0

### Minor Changes

- d2e3e68: Every schema builder now supports metadata via `.setMeta(...)` and `.describe(...)`:

  ```ts
  string()
    .setMeta({ id: "userName", title: "User name", deprecated: true })
    .describe("The user's display name");
  // schema.meta -> { id: "userName", title: "User name", deprecated: true, description: "The user's display name" }
  ```

  `.setMeta(...)` shallow-merges into any existing metadata (so `.describe(...)` after `.setMeta({ id })` keeps the `id`), and accepts arbitrary custom keys alongside the built-in `id`/`title`/`description`/`deprecated`.

  `@dynz/to-json-schema` now carries this metadata over into the generated JSON Schema: `title`, `description`, and `deprecated` map onto the same-named keywords, `id` maps to the standard `$id` keyword, and any custom keys pass through as-is.

- 836ade0: Added `strict` and `unionKeyword` options to `toStandardJsonSchema`, for compatibility with LLM structured-output "strict" modes (OpenAI `strict: true`, Anthropic's native structured output).

  **`strict`** (defaults to `true`): every object node gets `additionalProperties: false` and a complete `required` list — a property that isn't otherwise mandatory has its schema widened to also accept `null` (via `anyOf`), since strict mode has no other way to express "may be absent". `literal()` fields, and the discriminator key of a `discriminatedUnion()`, also get an inferred `type` (strict mode requires `type` everywhere).

  ```ts
  toStandardJsonSchema(object({ name: string(), age: number().optional() }));
  // {
  //   type: "object",
  //   additionalProperties: false,
  //   properties: { name: { type: "string" }, age: { anyOf: [{ type: "number" }, { type: "null" }] } },
  //   required: ["name", "age"],
  // }
  ```

  Since this changes the default output shape, pass `strict: false` to reproduce the previous (pre-this-release) output exactly.

  **`unionKeyword`** (defaults to `"oneOf"`): controls the keyword used for every schema-selection union this package emits — `discriminatedUnion()` members, and the plain/masked wrapper for `.setPrivate(true)` fields. Some strict-mode consumers (e.g. Anthropic's structured output) reject `oneOf` outright and require `anyOf` instead:

  ```ts
  toStandardJsonSchema(schema, { unionKeyword: "anyOf" });
  ```

### Patch Changes

- 29139eb: Added calendar date functions and rules. All calendar math is done in UTC, so results are the same on the server and in the browser.
  - Transformers: `dateAdd(date, amount, unit)`, `dateDiff(left, right, unit)`, `startOf(date, unit)`, `endOf(date, unit)`. `unit` is `"day" | "month" | "year"`.
  - Predicates (for conditions): `sameCalendar(left, right, unit)`, `isFirstDayOf(date, unit)`, `isLastDayOf(date, unit)` (`unit` is `"month" | "year"`).
  - Date rules: `date().sameCalendar(date, unit, code?)` and `date().firstDayOf(unit, code?)`, `date().lastDayOf(unit, code?)`.
  - A generic `satisfies(predicate, code?)` rule on all schemas, which fails when the predicate evaluates to `false`.

  ```ts
  object({
    startDate: date().firstDayOf("month"),
    endDate: date()
      .min(dateAdd(ref("startDate"), 3, "month"))
      .satisfies(lte(dateDiff(ref("endDate"), ref("startDate"), "month"), 12)),
    payDate: date().sameCalendar(ref("startDate"), "year", "SAME_YEAR"),
    proRataReason: string().setRequired(
      eq(isFirstDayOf(ref("startDate"), "month"), false),
    ),
  });
  ```

  Fixes:
  - `eq`/`neq` and the `equals`/`notEquals` rules now compare dates by instant instead of by reference. This includes a static date that became an ISO string after `serialize()`.
  - `gt`/`gte`/`lt`/`lte` accept `Date` operands.
  - `getRulesDependencies` and `getRulesDependenciesMap` now read the rules of the field at the given path instead of the root schema's rules. Before this fix, field-level rules were missing from the dependency map, so the react-hook-form and vue integrations did not re-validate dependent fields.
  - Rule dependencies now include references nested inside functions, e.g. `after(dateAdd(ref("startDate"), 1, "day"))`.
  - `before` rule threw an error message mentioning `afterRule`.

  `@dynz/to-json-schema` reports `satisfies`, `same_calendar` and `boundary_day` as having no JSON Schema equivalent.

- f493c66: A field with a static `default` is no longer listed in the generated JSON Schema's `required` array. Previously a required-by-default field with a `.setDefault(...)` was both required _and_ defaulted in the generated schema — a contradiction most JSON Schema / OpenAPI tooling reads as "omit me and this is what you get" vs. "you must supply me", and one that no longer matches `dynz`'s corrected runtime behavior (a static default now satisfies `required`).
- 1cbf2fc: Added a `notEquals(value, code?)` rule, the inverse of `equals()`, to `string()`, `number()`, `boolean()`, `enum()`, and `options()` schemas. Like `equals()`, the expected value can be a static value or a `ref()` to another field.

  ```ts
  string().notEquals(v("banned"));
  string().notEquals(ref("oldPassword")); // new password must differ from the old one
  ```

  `@dynz/to-json-schema` converts a static `notEquals` rule to `{ not: { const: value } }`.

- Updated dependencies [29139eb]
- Updated dependencies [f493c66]
- Updated dependencies [a1a59b1]
- Updated dependencies [f493c66]
- Updated dependencies [a1a59b1]
- Updated dependencies [ab91533]
- Updated dependencies [f493c66]
- Updated dependencies [cb1ab83]
- Updated dependencies [84a8799]
- Updated dependencies [1cbf2fc]
- Updated dependencies [1cbf2fc]
- Updated dependencies [f493c66]
- Updated dependencies [d2e3e68]
- Updated dependencies [bf55aac]
  - dynz@1.2.0
