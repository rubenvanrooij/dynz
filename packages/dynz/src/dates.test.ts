import { describe, expect, it } from "vitest";
import {
  age,
  dateAdd,
  dateDiff,
  endOf,
  eq,
  gt,
  isFirstDayOf,
  isLastDayOf,
  gte,
  lt,
  lte,
  neq,
  sameCalendar,
  startOf,
  v,
} from "./functions";
import { ref } from "./reference";
import { array, boolean, date, object } from "./schemas";
import { serialize } from "./serialize";
import type { Schema } from "./types";
import { validate } from "./validate";

const roundTrip = <T extends Schema>(schema: T): T => JSON.parse(serialize(schema));

describe("dates as RFC 3339 strings", () => {
  describe("gt / gte / lt / lte", () => {
    const schema = object({
      start: date(),
      end: date(),
      gt: boolean()
        .optional()
        .setIncluded(gt(ref("end"), ref("start"))),
      gte: boolean()
        .optional()
        .setIncluded(gte(ref("end"), ref("start"))),
      lt: boolean()
        .optional()
        .setIncluded(lt(ref("start"), ref("end"))),
      lte: boolean()
        .optional()
        .setIncluded(lte(ref("start"), ref("end"))),
    });
    const flags = { gt: true, gte: true, lt: true, lte: true };

    it("compares date fields given as strings", async () => {
      const values = { start: "2024-03-01T12:00:00Z", end: "2024-03-02T12:00:00+01:00", ...flags };

      const result = await validate(schema, undefined, values);

      expect(result).toEqual({
        success: true,
        values: { ...flags, start: new Date("2024-03-01T12:00:00Z"), end: new Date("2024-03-02T11:00:00Z") },
      });
    });

    it("excludes the flags when the string dates are in the wrong order", async () => {
      const values = { start: "2024-03-02T12:00:00Z", end: "2024-03-01T12:00:00Z", ...flags };

      const result = await validate(schema, undefined, values);

      expect(result).toEqual(
        expect.objectContaining({
          success: false,
          errors: ["$.gt", "$.gte", "$.lt", "$.lte"].map((path) => expect.objectContaining({ path, code: "included" })),
        })
      );
    });

    it("compares static dates after a JSON round-trip", async () => {
      const later = new Date("2024-03-02T00:00:00Z");
      const earlier = new Date("2024-03-01T00:00:00Z");
      const staticSchema = object({
        gt: boolean().optional().setIncluded(gt(later, earlier)),
        gte: boolean().optional().setIncluded(gte(later, earlier)),
        lt: boolean().optional().setIncluded(lt(earlier, later)),
        lte: boolean().optional().setIncluded(lte(earlier, later)),
      });

      const result = await validate(roundTrip(staticSchema), undefined, flags);

      expect(result).toEqual({ success: true, values: flags });
    });
  });

  describe("builders store dates as RFC 3339 strings", () => {
    it("v() stores a Date as a string", () => {
      expect(v(new Date("2024-03-01T12:00:00Z"))).toEqual({ type: "st", value: "2024-03-01T12:00:00.000Z" });
    });

    it("rule parameters and defaults are stored as strings", () => {
      const schema = object({
        when: date().min(new Date("2024-01-01T00:00:00Z")).setDefault(new Date("2024-06-01T00:00:00Z")),
        list: array(date()).setDefault([new Date("2024-02-01T00:00:00Z")]),
      }).setDefault({ when: new Date("2024-05-01T00:00:00Z") });

      const containsDate = (value: unknown): boolean =>
        value instanceof Date ||
        (typeof value === "object" && value !== null && Object.values(value).some(containsDate));

      expect(containsDate(schema)).toBe(false);
      expect(schema.fields.when.default).toBe("2024-06-01T00:00:00.000Z");
      expect(schema.fields.list.default).toEqual(["2024-02-01T00:00:00.000Z"]);
      expect(schema.default).toEqual({ when: "2024-05-01T00:00:00.000Z" });
    });
  });

  describe("round-trip", () => {
    const D = (iso: string) => new Date(iso);
    const flag = (predicate: Parameters<ReturnType<typeof boolean>["setIncluded"]>[0]) =>
      boolean().optional().setIncluded(predicate);

    const schema = object({
      birthDate: date(),
      when: date()
        .min(D("2024-01-01T00:00:00Z"))
        .max(D("2024-12-31T00:00:00Z"))
        .after(D("2023-12-31T00:00:00Z"))
        .before(D("2025-01-01T00:00:00Z"))
        .notEquals(D("2024-01-02T00:00:00Z"))
        .sameCalendar(D("2024-07-01T00:00:00Z"), "year"),
      fallback: date().optional().setDefault(D("2024-02-02T00:00:00Z")),
      age: flag(gte(age(ref("birthDate")), v(18))),
      staticAge: flag(gte(age(D("2000-01-01T00:00:00Z")), v(18))),
      eq: flag(eq(ref("when"), D("2024-06-15T00:00:00Z"))),
      neq: flag(neq(ref("when"), D("2024-06-16T00:00:00Z"))),
      gt: flag(gt(ref("when"), D("2024-06-14T00:00:00Z"))),
      lt: flag(lt(D("2024-06-14T00:00:00Z"), ref("when"))),
      dateAdd: flag(eq(dateAdd(D("2024-06-14T00:00:00Z"), 1, "day"), ref("when"))),
      dateDiff: flag(eq(dateDiff(ref("when"), D("2024-06-10T00:00:00Z"), "day"), v(5))),
      startOf: flag(eq(startOf(D("2024-06-15T13:00:00Z"), "day"), ref("when"))),
      endOf: flag(gt(endOf(D("2024-06-14T00:00:00Z"), "day"), D("2024-06-14T23:59:00Z"))),
      sameCalendar: flag(sameCalendar(D("2024-06-01T00:00:00Z"), ref("when"), "month")),
      isFirstDayOf: flag(isFirstDayOf(D("2024-06-01T00:00:00Z"), "month")),
      isLastDayOf: flag(isLastDayOf(D("2024-12-31T00:00:00Z"), "year")),
    });

    const flags = Object.fromEntries(
      [
        "age",
        "staticAge",
        "eq",
        "neq",
        "gt",
        "lt",
        "dateAdd",
        "dateDiff",
        "startOf",
        "endOf",
        "sameCalendar",
        "isFirstDayOf",
        "isLastDayOf",
      ].map((key) => [key, true])
    );
    const input = { birthDate: "2000-01-01", when: "2024-06-15T00:00:00Z", ...flags };
    const expected = {
      success: true,
      values: {
        ...flags,
        birthDate: D("2000-01-01T00:00:00Z"),
        when: D("2024-06-15T00:00:00Z"),
        fallback: D("2024-02-02T00:00:00Z"),
      },
    };

    it("validates in-process", async () => {
      expect(await validate(schema, undefined, input)).toEqual(expected);
    });

    it("validates the same after JSON.parse(JSON.stringify(schema))", async () => {
      expect(await validate(roundTrip(schema), undefined, input)).toEqual(expected);
    });

    it("fails the same rules in-process and after a round-trip", async () => {
      const wrong = { ...input, when: "2024-01-02T00:00:00Z" };

      const [inProcess, roundTripped] = await Promise.all([
        validate(schema, undefined, wrong),
        validate(roundTrip(schema), undefined, wrong),
      ]);

      // Errors carry the schema node, which has builder methods in-process; compare the rest.
      const summary = (result: Awaited<ReturnType<typeof validate>>) =>
        result.success ? result : result.errors.map(({ schema: _, ...error }) => error);

      expect(summary(roundTripped)).toEqual(summary(inProcess));
      expect(summary(inProcess)).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ path: "$.when", code: "not_equals" }),
          expect.objectContaining({ path: "$.eq", code: "included" }),
        ])
      );
    });
  });

  describe("date fields read RFC 3339 strings", () => {
    const field = (coerce: boolean) => object({ when: date().setCoerce(coerce) });

    it.each([false, true])("accepts a date-time with an offset (coerce: %s)", async (coerce) => {
      expect(await validate(field(coerce), undefined, { when: "2024-03-01T13:00:00+01:00" })).toEqual({
        success: true,
        values: { when: new Date("2024-03-01T12:00:00Z") },
      });
    });

    it.each([false, true])("reads a date only as midnight UTC (coerce: %s)", async (coerce) => {
      expect(await validate(field(coerce), undefined, { when: "2024-03-01" })).toEqual({
        success: true,
        values: { when: new Date("2024-03-01T00:00:00Z") },
      });
    });

    it.each([
      ...[false, true].flatMap((coerce) =>
        [
          "2024-03-01T12:00",
          "2024-03-01T12:00:00",
          "03/01/2024",
          "2023-02-31",
          "2023-02-29",
          "2023-01-01T24:00:00Z",
          "2023-01-01T10:60:00Z",
          "2023-01-01T10:00:00+24:00",
        ].map((value) => [value, coerce] as const)
      ),
    ])("rejects %s with a type error (coerce: %s)", async (value, coerce) => {
      expect(await validate(field(coerce), undefined, { when: value })).toEqual({
        success: false,
        errors: [expect.objectContaining({ path: "$.when", code: "type", expectedType: "date" })],
      });
    });

    it("accepts epoch milliseconds only with coerce", async () => {
      expect(await validate(field(true), undefined, { when: 0 })).toEqual({
        success: true,
        values: { when: new Date(0) },
      });
      expect(await validate(field(false), undefined, { when: 0 })).toEqual(expect.objectContaining({ success: false }));
    });

    it("ignores a stored rule parameter without an offset", async () => {
      const stored = {
        type: "object",
        fields: {
          when: { type: "date", rules: [{ type: "min_date", min: { type: "st", value: "2024-03-01T12:00" } }] },
        },
      } as unknown as Schema;

      expect(await validate(stored, undefined, { when: "2020-01-01" })).toEqual({
        success: true,
        values: { when: new Date("2020-01-01T00:00:00Z") },
      });
    });
  });
});
