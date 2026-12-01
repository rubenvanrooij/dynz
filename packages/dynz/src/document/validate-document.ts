/**
 * Checks whether a JSON string is a valid dynz document (format version 0.1, see `/spec`).
 *
 * Self-contained on purpose: no imports from the rest of dynz, so it can move to its own
 * package without dragging the evaluator along.
 *
 * Covers `spec/dynz.schema.json` plus the document-level MUSTs a JSON Schema can't express:
 * - `$dynz` only on the root, and only a supported version (§2.2)
 * - every discriminated-union member carries a primitive discriminator (§1.4.11)
 * - rules are applicable to the node they sit on (§5.4), including `conditional` cases
 *
 * Like the meta-schema, rule parameters and predicate/transformer arguments are checked
 * structurally only. Duplicate member names (§1.1) are not detected: `JSON.parse` keeps the
 * last one.
 */

export type DynzDocumentError = { path: string; message: string };

export type DynzDocumentResult =
  | { valid: true; document: Record<string, unknown> }
  | { valid: false; errors: DynzDocumentError[] };

const SUPPORTED_VERSIONS = ["0.1"];

const ALL_TYPES = ["string", "number", "boolean", "date", "enum", "options", "file", "object", "array"] as const;

/** §5.4: rule type → schema types it applies to. Absent types (literal, expression, union) take no rules. */
const RULE_APPLICABILITY: Record<string, readonly string[]> = {
  equals: ["string", "number", "boolean", "enum", "options"],
  not_equals: ["string", "number", "boolean", "enum", "options"],
  one_of: ["string", "number", "enum", "options"],
  not_one_of: ["string", "number", "enum", "options"],
  min: ["number"],
  max: ["number"],
  max_precision: ["number"],
  min_length: ["string", "array"],
  max_length: ["string", "array"],
  includes: ["string", "array"],
  not_includes: ["string", "array"],
  regex: ["string"],
  email: ["string"],
  is_numeric: ["string"],
  min_date: ["date"],
  max_date: ["date"],
  after: ["date"],
  before: ["date"],
  same_calendar: ["date"],
  boundary_day: ["date"],
  min_size: ["file"],
  max_size: ["file"],
  mime_type: ["file"],
  min_entries: ["object"],
  max_entries: ["object"],
  satisfies: ALL_TYPES,
  conditional: ALL_TYPES,
  custom: ALL_TYPES,
};

const RULE_TAKING_TYPES: readonly string[] = ALL_TYPES;
const SCHEMA_TYPES = [...ALL_TYPES, "literal", "discriminated_union", "expression"];
const COERCIBLE_TYPES = ["string", "number", "boolean", "date", "array", "expression"];
const RESERVED_FUNCTION_TYPES = ["st", "_dref", "_rref", "resource"];

type Json = unknown;
type JsonObject = Record<string, Json>;

const isObject = (value: Json): value is JsonObject =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isPrimitive = (value: Json): value is string | number | boolean =>
  typeof value === "string" || typeof value === "number" || typeof value === "boolean";

const error = (path: string, message: string): DynzDocumentError[] => [{ path, message }];

const child = (path: string, key: string | number) =>
  typeof key === "number"
    ? `${path}[${key}]`
    : /^[A-Za-z_$][\w$]*$/.test(key)
      ? `${path}.${key}`
      : `${path}[${JSON.stringify(key)}]`;

/** Runs `check` on each member of an object, or reports that it isn't one. */
const eachMember = (value: Json, path: string, what: string, check: (v: Json, p: string) => DynzDocumentError[]) =>
  isObject(value)
    ? Object.entries(value).flatMap(([key, member]) => check(member, child(path, key)))
    : error(path, `${what} must be an object`);

/** Runs `check` on each element of an array, or reports that it isn't one. */
const eachItem = (value: Json, path: string, what: string, check: (v: Json, p: string) => DynzDocumentError[]) =>
  Array.isArray(value)
    ? value.flatMap((item, index) => check(item, child(path, index)))
    : error(path, `${what} must be an array`);

const optional = (node: JsonObject, key: string, path: string, check: (v: Json, p: string) => DynzDocumentError[]) =>
  key in node ? check(node[key], child(path, key)) : [];

const checkBoolean = (value: Json, path: string) =>
  typeof value === "boolean" ? [] : error(path, "must be a boolean");

const checkString = (value: Json, path: string) => (typeof value === "string" ? [] : error(path, "must be a string"));

// ---------------------------------------------------------------------------
// Functions and parameter values (§1.7, chapter 4 — structural only in 0.1)
// ---------------------------------------------------------------------------

const checkFunction = (value: Json, path: string): DynzDocumentError[] => {
  if (!isObject(value)) return error(path, "predicate/transformer must be an object");
  if (typeof value.type !== "string") return error(child(path, "type"), "predicate/transformer type must be a string");
  if (RESERVED_FUNCTION_TYPES.includes(value.type)) {
    return error(child(path, "type"), `"${value.type}" is reserved and not a predicate/transformer type`);
  }
  return [];
};

const checkBooleanOrPredicate = (value: Json, path: string) =>
  typeof value === "boolean" ? [] : checkFunction(value, path);

const checkParameterValue = (value: Json, path: string): DynzDocumentError[] => {
  if (!isObject(value)) return error(path, "parameter value must be an object");
  if (value.type === "st") return "value" in value ? [] : error(path, 'static value requires "value"');
  if (value.type === "_dref" || value.type === "_rref") return checkString(value.path, child(path, "path"));
  return checkFunction(value, path);
};

// ---------------------------------------------------------------------------
// Rules (chapter 5)
// ---------------------------------------------------------------------------

const checkRule = (rule: Json, path: string, schemaType: string, allowConditional: boolean): DynzDocumentError[] => {
  if (!isObject(rule)) return error(path, "rule must be an object");

  const { type } = rule;
  if (typeof type !== "string" || !(type in RULE_APPLICABILITY)) {
    return error(child(path, "type"), `unknown rule type ${JSON.stringify(type)}`);
  }
  if (type === "conditional" && !allowConditional) {
    return error(child(path, "type"), "the then-rule of a conditional must not be conditional");
  }
  if (!RULE_APPLICABILITY[type]?.includes(schemaType)) {
    return error(child(path, "type"), `rule "${type}" is not applicable to "${schemaType}"`);
  }

  return [
    ...optional(rule, "code", path, checkString),
    ...(type === "conditional"
      ? eachItem(rule.cases, child(path, "cases"), "cases", (entry, entryPath) =>
          isObject(entry)
            ? [
                ...("when" in entry
                  ? checkFunction(entry.when, child(entryPath, "when"))
                  : error(entryPath, 'missing "when"')),
                ...("then" in entry
                  ? checkRule(entry.then, child(entryPath, "then"), schemaType, false)
                  : error(entryPath, 'missing "then"')),
              ]
            : error(entryPath, "case must be an object")
        )
      : []),
  ];
};

// ---------------------------------------------------------------------------
// Schema nodes (chapter 1)
// ---------------------------------------------------------------------------

const checkMeta = (value: Json, path: string): DynzDocumentError[] =>
  isObject(value)
    ? [
        ...optional(value, "id", path, checkString),
        ...optional(value, "title", path, checkString),
        ...optional(value, "description", path, checkString),
        ...optional(value, "deprecated", path, checkBoolean),
      ]
    : error(path, "meta must be an object");

const checkResource = (value: Json, path: string): DynzDocumentError[] => {
  if (!isObject(value)) return error(path, "resource must be an object");
  return [
    ...(value.type === "resource" ? [] : error(child(path, "type"), 'resource type must be "resource"')),
    ...("key" in value ? checkParameterValue(value.key, child(path, "key")) : error(path, 'resource requires "key"')),
    ...optional(value, "enabled", path, checkBooleanOrPredicate),
    ...eachItem(value.outcomes, child(path, "outcomes"), "outcomes", checkString),
  ];
};

const checkOption = (value: Json, path: string): DynzDocumentError[] => {
  if (isPrimitive(value)) return [];
  if (!isObject(value)) return error(path, "option must be a primitive or { value, enabled }");
  return [
    ...(isPrimitive(value.value)
      ? []
      : error(child(path, "value"), "option value must be a string, number or boolean")),
    ...("enabled" in value
      ? checkBooleanOrPredicate(value.enabled, child(path, "enabled"))
      : error(path, 'option requires "enabled"')),
  ];
};

const checkUnionMember = (key: Json, member: Json, path: string): DynzDocumentError[] => {
  if (!isObject(member)) return error(path, "union member must be an object");
  if (typeof key !== "string") return [];
  return [
    ...(isPrimitive(member[key])
      ? []
      : error(child(path, key), `discriminator "${key}" must be a string, number or boolean`)),
    ...Object.entries(member)
      .filter(([name]) => name !== key)
      .flatMap(([name, schema]) => checkNode(schema, child(path, name), false)),
  ];
};

/** Members specific to one schema type. */
const checkTypeMembers = (node: JsonObject, type: string, path: string): DynzDocumentError[] => {
  switch (type) {
    case "enum":
      return eachMember(node.enum, child(path, "enum"), "enum", (value, p) =>
        typeof value === "string" || typeof value === "number" ? [] : error(p, "enum value must be a string or number")
      );
    case "options":
      return eachItem(node.options, child(path, "options"), "options", checkOption);
    case "literal":
      return "value" in node && (node.value === null || isPrimitive(node.value))
        ? []
        : error(child(path, "value"), "literal value must be a string, number, boolean or null");
    case "object":
      return [
        ...eachMember(node.fields, child(path, "fields"), "fields", (field, p) => checkNode(field, p, false)),
        ...optional(node, "resources", path, (value, p) => eachMember(value, p, "resources", checkResource)),
      ];
    case "array":
      return "schema" in node
        ? checkNode(node.schema, child(path, "schema"), false)
        : error(path, 'array requires "schema"');
    case "discriminated_union":
      return [
        ...checkString(node.key, child(path, "key")),
        ...(Array.isArray(node.schemas) && node.schemas.length === 0
          ? error(child(path, "schemas"), "schemas must not be empty")
          : eachItem(node.schemas, child(path, "schemas"), "schemas", (member, p) =>
              checkUnionMember(node.key, member, p)
            )),
      ];
    case "expression":
      return "value" in node
        ? checkParameterValue(node.value, child(path, "value"))
        : error(path, 'expression requires "value"');
    default:
      return [];
  }
};

const checkNode = (node: Json, path: string, isRoot: boolean): DynzDocumentError[] => {
  if (!isObject(node)) return error(path, "schema node must be an object");

  const { type } = node;
  if (typeof type !== "string" || !SCHEMA_TYPES.includes(type)) {
    return error(child(path, "type"), `unknown schema type ${JSON.stringify(type)}`);
  }

  return [
    ...(isRoot
      ? optional(node, "$dynz", path, checkVersion)
      : "$dynz" in node
        ? error(child(path, "$dynz"), "$dynz is only allowed on the root")
        : []),
    ...optional(node, "required", path, checkBooleanOrPredicate),
    ...optional(node, "included", path, checkBooleanOrPredicate),
    ...optional(node, "mutable", path, checkBooleanOrPredicate),
    ...optional(node, "private", path, checkBoolean),
    ...optional(node, "coerce", path, (value, p) =>
      COERCIBLE_TYPES.includes(type) ? checkBoolean(value, p) : error(p, `coerce is not allowed on "${type}"`)
    ),
    ...optional(node, "rules", path, (value, p) =>
      RULE_TAKING_TYPES.includes(type)
        ? eachItem(value, p, "rules", (rule, rulePath) => checkRule(rule, rulePath, type, true))
        : error(p, `rules are not allowed on "${type}"`)
    ),
    ...optional(node, "meta", path, checkMeta),
    ...optional(node, "ui", path, (value, p) => (isObject(value) ? [] : error(p, "ui must be an object"))),
    ...checkTypeMembers(node, type, path),
  ];
};

const checkVersion = (value: Json, path: string): DynzDocumentError[] =>
  typeof value === "string" && SUPPORTED_VERSIONS.includes(value)
    ? []
    : error(path, `unsupported format version ${JSON.stringify(value)} (supported: ${SUPPORTED_VERSIONS.join(", ")})`);

// ---------------------------------------------------------------------------
// Entry point
// ---------------------------------------------------------------------------

export function validateDynzDocument(json: string): DynzDocumentResult {
  const parsed = (() => {
    try {
      return { ok: true as const, value: JSON.parse(json) as Json };
    } catch (e) {
      return { ok: false as const, message: e instanceof Error ? e.message : String(e) };
    }
  })();

  if (!parsed.ok) return { valid: false, errors: error("$", `invalid JSON: ${parsed.message}`) };

  const errors = checkNode(parsed.value, "$", true);
  return errors.length === 0 ? { valid: true, document: parsed.value as JsonObject } : { valid: false, errors };
}
