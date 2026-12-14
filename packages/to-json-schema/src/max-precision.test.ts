import Ajv2020 from "ajv/dist/2020";
import { number, validate } from "dynz";
import { describe, expect, it } from "vitest";
import { toStandardJsonSchema } from "./to-standard-json-schema";

/**
 * `maxPrecision(n)` used to become `multipleOf: 10^-n`. Validators evaluate that in floating
 * point, where `0.07 / 0.01 === 7.000000000000001`, so they rejected values dynz accepts.
 * The generated schema must accept every value dynz accepts; dynz still enforces the precision.
 */
describe("maxPrecision() JSON Schema", () => {
  const ajv = new Ajv2020();
  const schema = number().maxPrecision(2);
  const check = ajv.compile(toStandardJsonSchema(schema, { errorMode: "ignore" }));

  it.each([0.07, 0.29, 1.15, 19.99, 100])("accepts %s, as dynz does", async (value) => {
    expect((await validate(schema, undefined, value)).success).toBe(true);
    expect(check(value)).toBe(true);
  });

  it("emits no multipleOf", () => {
    expect(toStandardJsonSchema(schema, { errorMode: "ignore" })).not.toHaveProperty("multipleOf");
  });
});
