# dynz

## 1.6.0

### Minor Changes

- a245fc7: Math functions read their arguments with the same number table as `coerce: true`, instead of JavaScript's `Number()`. A number stays a number, and a string in JSON number syntax (trimmed) becomes that number. Anything else is not a number.

  When an argument isn't a number, the function has no value, as with a missing reference. A rule that uses the result passes (like every rule with an unresolved parameter), and `eq` with it gives `false`. `min` and `max` skip such arguments, as they already skip missing ones. `coerceNumber` now returns `undefined` for such values, and the new `coerceNumbers` reads a list of arguments.

  **BREAKING:** results that were computed before now have no value:
  - `ceil([1.5])` gave `2`, `floor([1.5])` gave `1`, `sum(true, 1)` gave `2`. Arrays and booleans are no longer read as numbers.
  - `ceil("")` gave `0` and `ceil("0x10")` gave `16`. Blank strings and hex, binary or octal strings are no longer read as numbers.
  - This applies to `ceil`, `floor`, `sum`, `sub`, `multiply`, `divide`, `size`, `sin`, `cos`, `tan` and `atan`, and to the arguments `min` and `max` skip.
  - `size(null)` gave `0`; it now has no value.
  - A function with a missing or non-number argument used to give `NaN`, so `eq` between two such results was `false`. Both now have no value, so `eq` gives `true`, as it already did for two missing references.

### Patch Changes

- c8747f4: A predicate on the root schema's `required`, `included` or `mutable` is now evaluated once per field, with path `$`. Before, it was also evaluated a second time with the field's own path, so a relative reference such as `ref("flag")` could read a nested field (`$.a.flag`) instead of the root's (`$.flag`), and the two results were combined.

## 1.5.0

### Minor Changes

- 83a3afd: Add lowercase, uppercase and trim string transformer functions.
- 295cca5: Add `string().isoDate(code?)` for calendar dates such as a birthdate. It passes only a `yyyy-MM-dd` string naming a day that exists (`"2024-02-29"`), and fails with code `iso_date` for days that don't exist (`"2023-02-31"`), other formats and date-times. The pattern is exported as `ISO_DATE_PATTERN`. `@dynz/to-json-schema` maps the rule to `format: "date"`.
- e1376cf: Dates in a schema and in data are RFC 3339 strings, so a schema behaves the same before and after `serialize()`.
  - New `parseDateTime(value)`: reads `2024-03-01` (midnight UTC) or a date-time with seconds and an offset (`2024-03-01T12:00:00Z`, `2024-03-01T13:00:00+01:00`). Returns `undefined` for anything else, including days and times that don't exist. The result doesn't depend on the runtime or the machine's time zone.
  - A `date()` field accepts these strings without `coerce`. The validated value is still a `Date`. `coerce: true` also accepts epoch milliseconds.
  - Builders store a `Date` as its `toISOString()` string: `v()`, rule parameters such as `.min(date)`, `age(date)`, the date functions, and `setDefault()` on `date()`, `object()`, `array()` and `discriminatedUnion()`.
  - `gt`, `gte`, `lt` and `lte` compare Dates and RFC 3339 strings by instant. Before, a date string compared as `NaN`, so the predicate was always `false` after a JSON round-trip.
  - `age()` accepts an RFC 3339 string, so it works after a JSON round-trip.

  **BREAKING:** date strings are parsed strictly. Before, they went through `new Date(string)`.
  - A date-time without an offset (`2024-03-01T12:00`) fails the type check, also with `coerce: true`. Before, it was read in the machine's local time zone. The same applies to `default` values and to stored rule parameters and static values: such a parameter now resolves to no value, so its rule is skipped.
  - Other formats (`03/01/2024`, `Mar 1 2024`, `2024/03/01`) fail the type check.
  - Days and times that don't exist (`2023-02-31`, `T24:00:00Z`) fail the type check instead of rolling over to another day.
  - A static `Date` read from a built schema is now a string: `v(new Date(0)).value` is `"1970-01-01T00:00:00.000Z"`. Its TypeScript type is still `Date`.
  - `size(new Date(...))` now returns the length of the stored string, as it already did after a JSON round-trip. Before, it returned epoch milliseconds in-process. `size(ref("dateField"))` still returns epoch milliseconds.

- 11900ae: `coerce: true` follows a short, explicit list of conversions instead of JavaScript's `Number()` and truthiness rules, so empty or odd input is no longer silently turned into a valid value and other runtimes can coerce the same way.

  | Target    | Converts                                                                                                  | Into                                             |
  | --------- | --------------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
  | `number`  | a string in JSON number syntax, after trimming spaces, tabs and line breaks (`"12"`, `" -1.5 "`, `"1e3"`) | that number                                      |
  | `number`  | an empty or whitespace-only string                                                                        | no value, so `required` applies                  |
  | `boolean` | exactly `"true"` / `"false"`                                                                              | `true` / `false`                                 |
  | `boolean` | an empty string                                                                                           | no value, so `required` applies                  |
  | `string`  | a number                                                                                                  | its shortest form, as in JSON (`12` → `"12"`)    |
  | `string`  | a boolean                                                                                                 | `"true"` / `"false"`                             |
  | `array`   | a string                                                                                                  | an array of its characters (Unicode code points) |

  Rule parameters and referenced values use the same table, so `min: "5"` still works like `min: 5`. Dates are not part of this table: they follow RFC 3339, as described in the dates changeset.

  **BREAKING:** input that was accepted before can now fail.
  - An empty string for a required `number` fails with `required`. Before, it became `0` and passed.
  - Hex, binary and octal strings (`"0x10"`), strings with a leading `+`, leading zeros or a bare `.` (`"+1"`, `"01"`, `".5"`), and booleans or arrays (`true`, `[5]`) are no longer converted to a number. They fail the type check.
  - A `boolean` only accepts `"true"` and `"false"`. Other strings (`"0"`, `"no"`, `"FALSE"`) and numbers fail the type check. An empty string is no value.
  - Non-string iterables such as a `Set` are no longer converted to an array.
  - `dateAdd` converts its amount with the same table. An empty-string amount now gives no value; before, it counted as `0` and returned the date unchanged.

- 4755fb9: `validate` takes the current time as an option, `now`, and a new `now()` function makes it available to rules. Checks relative to today are now plain data, without custom rules:

  ```ts
  birthdate: date()
    .max(now(), "in_future")
    .satisfies(gte(age(ref("birthdate")), 18), "too_young");
  ```

  `now` defaults to `new Date()`, read once per `validate` call, so every rule in one call sees the same moment, and so does the resource lookup `validate` runs first. `evaluateResources`, `getEnabledResources` and `isIncluded` take it as an optional last argument. Pass it to pin the time in tests, or to use one moment for a whole server request.

  `age()` counts up to that `now`, and it now counts on the UTC calendar like the other date functions. Before, it used the machine's local time zone, so the same birth date could give a different age in the browser and on the server around a birthday. Someone born on `"2007-12-11"` now turns 18 at `2025-12-11T00:00:00Z` wherever the check runs.

### Patch Changes

- e9cf893: Rule error messages state what is wrong with the value instead of saying what it "should" be. For example, `min` now says `The value 5 for schema $.age is less than 18` instead of `… should be at least 18`. Changed: `min`, `max`, `min_length`, `max_length`, `min_entries`, `max_entries`, `min_size`, `max_size`, `includes` and `not_includes`. Error codes and validation results don't change; only code that matches on the message text needs updating.
- 726a1d6: `in`, `nin` (not in) and the array form of the `includes` and `not_includes` rules now compare dates by instant, like `eq` and `equals` do. A date field now matches a list of dates whether its value is a `Date` or an RFC 3339 string, and before and after a JSON round-trip of the schema. Items of an `array(date())` are read as dates before `includes` / `not_includes` compares them, and when the array is the list of `in` / `nin` through `ref()`. Other values still compare by identity.
- 3da6294: `setMutable(false)` no longer reports a change when only the order of object members differs.

  The check now compares values structurally instead of comparing their `JSON.stringify` text: objects are equal when they have the same members with equal values in any order, arrays when they have equal elements in the same order, and values of a `date` field when they denote the same instant. The check follows the schema, so a date resubmitted in another RFC 3339 spelling (`2024-03-01` and `2024-03-01T00:00:00Z`), or as a string where the current value is a `Date`, is not a change; this works for dates inside objects, arrays and discriminated unions too. This also applies to the plain value of private fields. As before, members whose value is `undefined` are ignored and `NaN` equals `NaN`.

## 1.4.0

### Minor Changes

- 74ce4d3: `equals` and `not_equals` on `date` fields, and `equals` passes when its parameter can't be resolved.
  - `d.date()` has new `.equals(date, code?)` and `.notEquals(date, code?)` methods, also inside `when()`. They accept a `Date`, a reference or a transformer. Two dates are equal when they denote the same instant, also when the input strings use different time-zone offsets.
  - `@dynz/to-json-schema` reports `equals` / `not_equals` on a date as having no JSON Schema equivalent, like the other date comparisons, instead of emitting a `const`.

  **Behavior change:** `equals` now passes when its parameter can't be resolved, like every other rule: the referenced field is empty, not included, or has a value that can't be converted to the field's type, or a resource reference has no data (for example, the lookup's outcome is `not_found`). Before, it failed with "does not equal undefined". A schema that relied on that failure now passes:
  - **Password confirmation where both fields are optional.** To keep rejecting a confirmation while the password is empty, make the password field (or the confirmation field) required.
  - **`equals(resourceRef(...))` when the lookup finds nothing.** To reject input in that case, condition on the resource's outcome, for example with `setIncluded` or a rule under `when()`.

- dfcf58d: Resolvers receive a `signal`, for the form integrations' lookups.
  - A resolver now receives a `signal` in its second argument (`{ ...resource, signal }`). `validate` passes one that never aborts, so server-side resolvers work as before.

  **BREAKING:** removed the helpers of the previous form lookups: `ResourceEntry`, `ResourceEntries`, `reconcileResourceEntries`, `lookupResource`, `settleResourceEntry` and `settledStates`. `changedResourcePaths` and `fieldPathsReadingResources` are now internal to the form integrations.

- ca244f5: Patterns are now portable: the `regex` rule and the `matches` predicate use I-Regexp (RFC 9485) instead of JavaScript regular expressions.

  **BREAKING:**
  - Patterns are I-Regexp and always match the whole value. `^` and `$` are ordinary characters, `.` doesn't match `\n` or `\r`, and `\d`, `\w`, `\s`, lookaround, backreferences, lazy quantifiers and flags are not supported.
  - `string().regex(pattern, flags?, code?)` and `buildRegexRule` are removed. Use `string().pattern(pattern, code?)` or `buildPatternRule`. The rule keeps its type `"regex"` in schema documents.
  - `matches(left, right, flags?)` no longer takes flags: `matches(left, right)`.
  - An invalid static pattern is a schema error. `.pattern()`, `buildPatternRule()` and `matches()` throw as soon as the schema is built. In a document not built with the builders, a `regex` rule with an invalid pattern throws when it is evaluated, and a `matches` predicate with an invalid pattern is unresolved. A pattern that `matches` takes from another field is unresolved when invalid. A `flags` member is ignored.

  New helpers: `isIRegexp(pattern)`, `parseIRegexp(pattern)` and `compileIRegexp(pattern)`. Besides the RFC grammar, they reject nested range quantifiers such as `(a{2,4}){2,4}` and range bounds above 1000 (`I_REGEXP_MAX_RANGE_BOUND`).

  Migrating a pattern:

  | JavaScript regex       | I-Regexp                                    |
  | ---------------------- | ------------------------------------------- |
  | `^\d{5}$`              | `[0-9]{5}`                                  |
  | `@apple.com$` (search) | `.*@apple\.com`                             |
  | `^RAL\s?\d{4}$`        | `RAL ?[0-9]{4}`                             |
  | `^abc$` with flag `i`  | `[Aa][Bb][Cc]`                              |
  | `^a\sb$`               | `a b` (only a space) or `a[ \t]b`           |
  | `\bapple\b` (search)   | `(.*[^A-Za-z0-9_])?apple([^A-Za-z0-9_].*)?` |

### Patch Changes

- 2e94850: Date rule error messages now describe the limit correctly.
  - `min_date`: "is before …" (was "is before or on …", although a date on the limit passes).
  - `max_date`: "is after …" (was "is after or on …").
  - `after` / `before`: "is not after …" / "is not before …" (was "is before …" / "is after …", which was wrong for a date exactly on the limit).

  Error codes and validation results are unchanged; only the `message` text differs.

- cd4d508: The `email` rule is now defined as an I-Regexp (RFC 9485) pattern, exported as `EMAIL_PATTERN`, so other runtimes can implement exactly the same check. It accepts and rejects the same addresses as before.
- d7041a0: `max_precision` counts decimals correctly for numbers that JavaScript prints in exponent notation (below `1e-6` and from `1e21`). Before, `0.0000001` counted as 0 decimals and passed `maxPrecision(2)`, and `1.5e21` counted as 5 decimals and failed. Precision is now the number of digits after the decimal point in the shortest round-trip form of the number, written without exponent: `1e-7` has 7, `1.5e-10` has 11 and `1.5e21` has 0. Numbers printed without exponent keep their count, including float artefacts such as `0.1 + 0.2` (17). The error message reports the corrected precision.
- f688864: `meta` and `ui` are now part of the core schema types, and `setUi` merges.
  - `BaseSchema` declares `meta?: SchemaMeta` and `ui?: JsonRecord`, so a plain schema object such as `{ type: "string", meta: { title: "Name" }, ui: { widget: "text" } }` type-checks as a `Schema`. Validation still ignores both.
  - `setUi` now shallow-merges into the existing `ui` object on every builder, matching its type: `.setUi({ label: "A" }).setUi({ widget: "textarea" })` keeps both keys. Before, the second call replaced the first.

  **Behavior change:** code that relied on a later `setUi` call dropping keys from an earlier one now keeps those keys. Set them explicitly (for example to `null`) if you need to override them.

- 708d13e: Docs: `ref()` explains how paths resolve. A path without `$` is relative to the parent of the referencing field (its siblings, also inside nested objects and array items); a path starting with `$` is absolute from the root. Before, the JSDoc wrongly said every path started at the root. Behavior is unchanged.

## 1.3.0

### Minor Changes

- a6266c0: Add resources: external data a form depends on, looked up by a key. Declare them on an object with `setResources` and `resource(...)`, and read them anywhere below that object with `resourceRef("name.outcome")` or `resourceRef("name.data.field")`. Resources can depend on other resources (through `enabled`, `key`, or the declaring object's `included`) and are evaluated in dependency order. `validate` takes `resolvers` per resource to fetch them, and `getOptionsForSchema` accepts the resolved resource states so option `enabled` predicates can use `resourceRef`.

## 1.2.1

### Patch Changes

- 47e2627: Correct package license metadata to MIT to match the repository license.

## 1.2.0

### Minor Changes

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

- f493c66: `discriminatedUnion()` now supports `.setDefault(...)`, matching `object()`/`array()`. Same prefault-style semantics: the default only fires when the union itself is entirely absent, and the discriminator key is required in the default value — it's what picks which member applies. Every other field of that member falls back to its own `.setDefault(...)` independently, exactly like a partial object default.

  ```ts
  discriminatedUnion("type", [
    { type: "email", email: string().setDefault("hello@example.com") },
    { type: "phone", phone: string() },
  ]).setDefault({ type: "email" });
  // validated with no input -> { type: "email", email: "hello@example.com" }
  ```

  Also fixes an unrelated, pre-existing bug found while implementing this: `ref()` into a discriminated union's member field (e.g. `ref("contact.email")`) returned the whole union object instead of the field's own value.

- a1a59b1: Fixed: a `ref()` to a discriminated union's discriminator (e.g. `ref("$.options.0.type")`)
  always resolved to `undefined`, so every predicate built on it was `false`. The
  discriminator had no schema of its own, so path lookups returned the union and the value
  failed its type check.

  `getNested`, `findSchemaByPath` and `findPossibleSchemasByPath` now resolve a
  discriminator path to an options schema listing every member's discriminator value. The
  same object is returned for every lookup of the same union.

  As a result `useOptions` works on a discriminator path and returns the variant choices,
  following ancestor unions as they switch. `useDiscriminatedUnionKeyValues` is removed from
  `@dynz/react-hook-form` and `@dynz/vue`: call `useOptions("<union>.<key>")` instead.

- f493c66: Fix `.setDefault(...)` so it actually applies. Previously a schema's `default` was only ever consulted when a _different_ field referenced it via `ref()` — the field itself never received its own default: a required field left empty still failed with `required`, and an optional field left empty simply had its key absent from `result.values`.

  `validate()` now falls back to a schema's `default` whenever a value is left empty (`undefined` or `null`), before the `required` check runs. Concretely:
  - A required field with a default, left empty, now validates successfully with the default in the output.
  - An optional field with a default, left empty, now has the default in `result.values` instead of being absent.
  - The default is validated against the field's own type and rules like any other value, so an invalid default (e.g. `string().min(5).setDefault("hi")`) now surfaces as a real error instead of being silently accepted.
  - A `ref()` to an empty field now resolves to the exact same value the field's own validation produces — previously the two could disagree.
  - `SchemaValues<T>` now treats a field with a static default as optional, matching the corrected runtime behavior.

  Also fixed: a `date()` default now survives a schema having been through `serialize()` and `JSON.parse()` — the default is coerced back into a `Date` wherever it's used (both for the field's own validation and for `ref()` resolution), independent of the field's `coerce` flag. A default is authored by the schema, not supplied by a caller, so it's always safe to normalize.

  Also fixed: `getNested`'s array-index fallback previously used the _array_ schema's own default (which has no fluent setter and was therefore always `undefined` in practice) instead of the _item_ schema's default when a specific array element was missing.

- a1a59b1: Fix `findSchemaByPath` resolving the wrong member of a discriminated union

  `findSchemaByPath` had no document to read, so at a discriminated union it returned the
  first member that happened to declare the requested field. For an array of unions this
  meant `$.items[0].amount` and `$.items[1].amount` resolved to the same schema no matter
  which variant each element actually was — silently, with no error.

  It now accepts the values the path is resolved against, and narrows the union to the
  member the document selects:

  ```ts
  findSchemaByPath("$.items[0].amount", schema, { values });
  findSchemaByPath("$.items[0].amount", schema, SchemaType.STRING, values);
  ```

  Values are a tie-breaker, not a filter: a path naming a field the selected member does
  not declare still resolves by scanning the other members, because adapters keep the
  outgoing variant's fields mounted for a render while a discriminator changes. A missing
  or wrong-shaped value never throws — it just stops narrowing.

  Calling without values is unchanged and still resolves to the first member declaring the
  field, so nothing breaks; pass values wherever you have them.

  Also adds `findPossibleSchemasByPath(path, schema)`, returning every schema a path could
  resolve to — one per reachable union member. Dependency collection needs this rather than
  narrowing: the set of fields to watch has to stay stable across a discriminator flip,
  since noticing that flip is what the watch is for. `getConditionDependencies` and
  `useConditionalProperty` now use it, fixing watches that previously missed a condition
  declared solely on a non-first variant.

  `useDynzField`, `useOptions` and `getOptions` now resolve against live values, so a field inside a union sees its own variant's schema.

  Resolving against values also means the resolved schema is a function of the union's
  discriminator, so the react-hook-form hooks now watch it. `useOptions` previously had no
  such watch and would render the outgoing variant's options after a variant switch; `useDynzField` was already covered by
  the `included`/`required`/`mutable` watches. The Vue composables track it automatically
  through `computed`.

- cb1ab83: Added `getIncludedPaths(schema, values)`, which walks a schema against a concrete `values` document and returns every path that's currently included — object/array/discriminated-union containers as well as their descendants — each annotated with its schema `type` and resolved `required`/`mutable` state.

  Array paths follow the actual number of items present in `values`, and a discriminated union is only walked into its currently matching member. If a container path is excluded (or a discriminated union has no matching member), none of its descendants are walked or included in the result — so every returned path is genuinely reachable, and a consumer can safely discard everything under an excluded container.

  ```ts
  const schema = object({
    name: string(),
    address: object({ street: string() }).setIncluded(eq("name", "known")),
  });

  getIncludedPaths(schema, { name: "known" });
  // [
  //   { path: "$.name", type: "string", required: true, mutable: true },
  //   { path: "$.address", type: "object", required: true, mutable: true },
  //   { path: "$.address.street", type: "string", required: true, mutable: true },
  // ]
  ```

- 84a8799: Added `getOptions(name, schema, values)` and `getOptionsForSchema(schema, path, rootSchema, values)` to `dynz` — the framework-agnostic core of what each integration's `useOptions` hook/composable does: resolving an `options()` field's entries into `{ value, enabled }` pairs, where a dynamic entry's `enabled` predicate is resolved against `values`.

  ```ts
  getOptions("plan", schema, { hasSubscription: false });
  // [
  //   { value: "free", enabled: true },
  //   { value: "pro", enabled: false },
  // ]
  ```

  `@dynz/vue`'s `useOptions` now delegates to `getOptionsForSchema`, fixing a bug where a dynamic option's `enabled` predicate always resolved relative refs (`ref(...)`) against the schema root instead of the options field's own position — wrong for any options field nested inside an `object({...})`/`array(...)`, since a relative ref inside that predicate is meant to resolve against its siblings.

  `@dynz/react-hook-form`'s `useOptions`/`useOptionsSchema` (already correct) now delegate to the same shared helper instead of duplicating the resolution logic — no behavior change.

- 1cbf2fc: Added a `notEquals(value, code?)` rule, the inverse of `equals()`, to `string()`, `number()`, `boolean()`, `enum()`, and `options()` schemas. Like `equals()`, the expected value can be a static value or a `ref()` to another field.

  ```ts
  string().notEquals(v("banned"));
  string().notEquals(ref("oldPassword")); // new password must differ from the old one
  ```

  `@dynz/to-json-schema` converts a static `notEquals` rule to `{ not: { const: value } }`.

- 1cbf2fc: Exposed `notOneOf(values, code?)`, the inverse of `oneOf()`, on `string()`, `number()`, `enum()`, and `options()` schemas. The `not_one_of` rule already existed internally (and was already handled by `@dynz/to-json-schema`, converting to `{ not: { enum: [...] } }`), but had no fluent method to create it.

  ```ts
  string().notOneOf([v("admin"), v("root")]);
  ```

- f493c66: `object()` and `array()` now support `.setDefault(...)`, matching the other six schema kinds.

  Composite defaults use prefault-style semantics, not a verbatim, all-or-nothing substitute: if the object/array itself is left empty, the default is substituted and then handed to completely ordinary validation. Any field the default doesn't mention still applies its own `.setDefault(...)` independently, exactly as it would for a genuinely-submitted partial object — `.setDefault({})` is a valid, common pattern for "materialize the object so its fields' own defaults can run." A default only ever affects a field once that field is genuinely absent from the input; a partially-submitted object never has the object-level default merged into it.

  ```ts
  object({
    foo: string().optional().setDefault("foo"),
    bar: string().optional().setDefault("bar"),
  }).setDefault({});
  // validated with no input -> { foo: "foo", bar: "bar" }
  ```

  Also: a `Date` nested inside a composite default — at any depth — now survives a schema having gone through `serialize()` and `JSON.parse()`, the same guarantee bare `date()` defaults already had. The repair work is memoized per schema (`WeakMap`, keyed by schema identity), so it's paid once per schema rather than once per substitution — notably, once for an array item schema shared across every item, not once per item.

- d2e3e68: Every schema builder now supports metadata via `.setMeta(...)` and `.describe(...)`:

  ```ts
  string()
    .setMeta({ id: "userName", title: "User name", deprecated: true })
    .describe("The user's display name");
  // schema.meta -> { id: "userName", title: "User name", deprecated: true, description: "The user's display name" }
  ```

  `.setMeta(...)` shallow-merges into any existing metadata (so `.describe(...)` after `.setMeta({ id })` keeps the `id`), and accepts arbitrary custom keys alongside the built-in `id`/`title`/`description`/`deprecated`.

  `@dynz/to-json-schema` now carries this metadata over into the generated JSON Schema: `title`, `description`, and `deprecated` map onto the same-named keywords, `id` maps to the standard `$id` keyword, and any custom keys pass through as-is.

### Patch Changes

- ab91533: Fix `isIncluded`, `isRequired`, `isMutable` and `ref()` throwing `Cannot get nested value on non array or non object` for a path that the active discriminated union member declares as a leaf while another member declares it deeper (e.g. `holder` as a string in one member and an object in another). Such a path is now treated as not reachable: not included, and a `ref()` to it resolves to `undefined`.

  `getNested` now returns `null` for every path it can't reach, including a path the schema doesn't declare at all. As a result, a mistyped path no longer throws `No schema found for path …` from `isIncluded`/`isRequired`/`isMutable` or `ref()`; it resolves as not included / `undefined`.

  `@dynz/vue`'s `dynzTypedSchema().describe()` now reports a path the schema doesn't declare as `{ required: false, exists: true }` instead of `exists: false`. VeeValidate only reads `required` (for `meta.required`), which is unchanged.

- f493c66: Fixed: `ref()` (and expressions built on it) could resolve the wrong value when an `object()`/`array()`/`discriminatedUnion()` had its own `.setDefault(...)` and was itself entirely absent — it would fall back to a field's own default (or `undefined`) instead of the value the container's default actually supplies for that field.

  ```ts
  const schema = object({
    name: string().setDefault("jan"),
    surname: string(),
    nameSize: expr(size(ref("name"))),
  }).setDefault({ name: "kees", surname: "van Rooij" });

  await validate(schema, undefined, undefined);
  // name/surname were already correct ("kees"/"van Rooij"); nameSize now correctly
  // resolves to 4 ("kees".length) instead of 3 ("jan".length)
  ```

  Also fixes the same class of gap for a discriminated union's member field: `ref()` into a present union's member field now falls back to that field's own default when the field itself is absent, instead of returning `undefined`.

- bf55aac: Fix typo isPivateValue -> isPrivateValue. Deprecate method with typo.

## 1.1.0

### Minor Changes

- c8effd5: added discriminated union schema

## 1.0.0

### Major Changes

- 11ba2bb: fixed issue with options schema values inference

### Patch Changes

- fa23320: removed log

## 0.0.19

### Patch Changes

- 5ab0409: added pluck function to extract nested array properties
- 5ab0409: feat: added atan function

## 0.0.18

### Patch Changes

- c704855: added includes and not-includes rules to string an array schema
- e2b2fd0: renamed rules builder names to remove ambuigity between rules/functions
- 5e37967: added literal schema
- b1bc4bf: fixed issue with tan function calling Math.sin instead of Math.tan
- 594b3c9: removed date string schema

## 0.0.17

### Patch Changes

- 345cf20: fixed issue with fluentAPI and setting ui props

## 0.0.16

### Patch Changes

- 873ed04: removed the object API and replaced it with the new fluent api

## 0.0.15

### Patch Changes

- dc4eb75: added function support to dynz

## 0.0.14

### Patch Changes

- 8cbba32: fixed issue where options of an option schema were not properly infered by the SchemaValues utility

## 0.0.13

### Patch Changes

- 6bdc69e: Added sophisiticated gte/lte/gt/lt condition validation for arrays/files/dates

## 0.0.12

### Patch Changes

- 03a0ce1: Added null support

## 0.0.11

### Patch Changes

- cfb915a: fixed build issues

## 0.0.10

### Patch Changes

- 93e08c7: fixed issue where non required undefined values caused type check issues

## 0.0.9

### Patch Changes

- 494ea14: added extra react helpers for managing dependencies + utility components/hooks for easier integration

## 0.0.8

### Patch Changes

- 6b5db9c: added dependency map generation to use in form libraries for optimizing triggers / re-renders

## 0.0.7

### Patch Changes

- 6332c4c: fixed issue with not equals condition

## 0.0.6

### Patch Changes

- 74fce85: Date string schema added

## 0.0.5

### Patch Changes

- d8b5c94: Added option type validation
- 955bef4: Added enum schema
- 17c9e07: added correct logic for array inner schema mutability
- 982b034: fixed issue with absolute path determination
- d863166: Added schema unit tests

## 0.0.4

### Patch Changes

- 0dec073: fixed typo
- 5aff140: Major refactor of the codebase
- fd7197c: refactor

## 0.0.3

### Patch Changes

- 7fbff7a: Added correct messages to max rule validation errors

## 0.0.2

### Patch Changes

- new version
