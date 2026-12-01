import { describe, expect, it } from "vitest";
import coercion from "../../../spec/conformance/cases/coercion.json";
import conditions from "../../../spec/conformance/cases/conditions.json";
import requiredAndDefaults from "../../../spec/conformance/cases/required-and-defaults.json";
import rules from "../../../spec/conformance/cases/rules.json";
import structure from "../../../spec/conformance/cases/structure.json";
import types from "../../../spec/conformance/cases/types.json";
import validationOrder from "../../../spec/conformance/cases/validation-order.json";
import metaSchema from "../../../spec/dynz.schema.json";
import type { Schema } from "./types";
import { validate } from "./validate";

/**
 * Runs the language-neutral conformance suite in /spec/conformance against this
 * (reference) implementation. See spec/conformance/README.md for the case format.
 */

type ConformanceTest = {
  description: string;
  value?: unknown;
  current?: unknown;
  options?: { stripNotIncludedValues?: boolean };
  valid: boolean;
  output?: unknown;
  errors?: ExpectedError[];
};

type ExpectedError = { path: string; code: string; customCode?: string };

type ConformanceGroup = {
  description: string;
  cases: { description: string; schema: unknown; tests: ConformanceTest[] }[];
};

const groups = [
  types,
  requiredAndDefaults,
  coercion,
  structure,
  rules,
  conditions,
  validationOrder,
] as ConformanceGroup[];

/** JSON normalization: dates become RFC 3339 strings, "no value" members disappear. */
function normalize(value: unknown): unknown {
  return value === undefined ? undefined : JSON.parse(JSON.stringify(value));
}

function sortErrors(errors: ExpectedError[]) {
  return [...errors].sort((a, b) => `${a.path} ${a.code}`.localeCompare(`${b.path} ${b.code}`));
}

for (const group of groups) {
  describe(`conformance: ${group.description}`, () => {
    for (const testCase of group.cases) {
      describe(testCase.description, () => {
        for (const test of testCase.tests) {
          it(test.description, async () => {
            const result = await validate(
              testCase.schema as Schema,
              test.current as never,
              test.value,
              test.options ?? {}
            );

            expect(result.success).toBe(test.valid);

            if (result.success && "output" in test) {
              expect(normalize(result.values)).toEqual(test.output);
            }

            if (!result.success && test.errors !== undefined) {
              // customCode is compared only when the test states it (then for every error)
              const actual = result.errors.map(({ path, code, customCode }) =>
                test.errors?.some((e) => e.customCode !== undefined) ? { path, code, customCode } : { path, code }
              );
              expect(sortErrors(actual)).toEqual(sortErrors(test.errors));
            }
          });
        }
      });
    }
  });
}

/**
 * Every schema in the suite must be a valid dynz document. Needs `ajv` (v8) as a dev
 * dependency; skipped until it is installed.
 */
describe("conformance: meta-schema", async () => {
  const ajvModule = "ajv/dist/2020.js";
  const Ajv2020 = await import(/* @vite-ignore */ ajvModule).then(
    (m) =>
      m.default as new (
        opts: object
      ) => { compile(schema: object): ((data: unknown) => boolean) & { errors?: unknown } },
    () => undefined
  );

  it.skipIf(Ajv2020 === undefined)("accepts every schema in the suite", () => {
    if (Ajv2020 === undefined) return;
    const check = new Ajv2020({ strict: false }).compile(metaSchema);

    for (const group of groups) {
      for (const testCase of group.cases) {
        expect(check(testCase.schema), `${testCase.description}: ${JSON.stringify(check.errors)}`).toBe(true);
      }
    }
  });
});
