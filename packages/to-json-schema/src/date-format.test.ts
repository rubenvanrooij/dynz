import Ajv2020 from "ajv/dist/2020";
import addFormats from "ajv-formats";
import { date, validate } from "dynz";
import { describe, expect, it } from "vitest";
import { toStandardJsonSchema } from "./to-standard-json-schema";

/**
 * The JSON Schema of a `date()` field must accept both forms dynz accepts, and reject what
 * dynz rejects for the usual mistakes. Each case runs through Ajv with format checking and
 * through dynz's own `validate()`.
 *
 * Not exact: Ajv's `date-time` is looser than dynz in a few RFC 3339 corners (a leap second
 * `23:59:60`, a space instead of `T`, an offset as `+0100` or `+01`). `format` can't express
 * dynz's stricter rule, so those aren't tested here.
 */
describe("date() JSON Schema with format checking", () => {
  const ajv = new Ajv2020();
  addFormats(ajv);

  const cases: [string, boolean][] = [
    ["2020-05-14", true],
    ["2020-05-14T10:00:00Z", true],
    ["2020-05-14T13:00:00+01:00", true],
    ["2020-05-14T10:00:00.123Z", true],
    ["2024-02-29", true],
    // no offset: dynz won't guess a time zone
    ["2020-05-14T10:00:00", false],
    ["2023-02-31", false],
    ["2023-02-29", false],
    ["03/01/2024", false],
    ["", false],
  ];

  for (const strict of [false, true]) {
    describe(strict ? "strict" : "default", () => {
      const isValid = ajv.compile(toStandardJsonSchema(date(), { strict }));

      it.each(cases)("%j: valid is %s, as in dynz", async (value, expected) => {
        expect(isValid(value)).toBe(expected);
        expect((await validate(date(), undefined, value)).success).toBe(expected);
      });
    });
  }
});
