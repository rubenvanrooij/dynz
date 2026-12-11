import { describe, expect, it, vi } from "vitest";
import { getConditionDependencies } from "../../conditions/get-condition-dependencies";
import { ref } from "../../reference";
import { resource } from "../../resource";
import { boolean, date, object, string } from "../../schemas";
import { serialize } from "../../serialize";
import type { Schema } from "../../types";
import { validate } from "../../validate";
import { age } from "../age-function";
import { v } from "../builders";
import { dateAdd } from "../date-add-function";
import { lt } from "../lower-than-function";
import { lte } from "../lower-than-or-equal-function";
import { resolve } from "../resolve";
import { startOf } from "../start-of-function";
import { now, nowFunction } from ".";

const roundTrip = <T extends Schema>(schema: T): T => JSON.parse(serialize(schema));

describe("now function", () => {
  it("is plain data", () => {
    expect(now()).toEqual({ type: "now" });
    expect(JSON.parse(JSON.stringify(now()))).toEqual(now());
  });

  it("returns a copy of the given moment", () => {
    const moment = new Date("2025-12-11T09:00:00Z");
    const result = nowFunction(moment);

    expect(result).toEqual(moment);
    expect(result).not.toBe(moment);
  });

  it("reads the clock without a moment", () => {
    const before = Date.now();
    const result = nowFunction().getTime();

    expect(result).toBeGreaterThanOrEqual(before);
    expect(result).toBeLessThanOrEqual(Date.now());
  });

  it("depends on no field", () => {
    expect(getConditionDependencies(lte(ref("when"), now()), "$.when", object({ when: date() }))).toEqual(["$.when"]);
  });

  it("resolves to the context's now, or the clock without one", () => {
    const schema = object({});
    const moment = new Date("2025-12-11T09:00:00Z");

    expect(resolve(now(), "$", { schema, values: {}, now: moment })).toEqual(moment);
    expect(resolve(now(), "$", { schema, values: {} })).toBeInstanceOf(Date);
  });
});

describe("validate with now", () => {
  const moment = new Date("2025-12-10T12:00:00Z");

  const schema = object({
    birthDate: date().max(now(), "inFuture"),
    adult: boolean()
      .optional()
      .setIncluded(lte(v(18), age(ref("birthDate")))),
    deliveryDate: date()
      .optional()
      .min(dateAdd(startOf(now(), "day"), 2, "day")),
  });

  for (const [label, subject] of [
    ["in-process", schema],
    ["after a JSON round-trip", roundTrip(schema)],
  ] as const) {
    describe(label, () => {
      it("uses the given now for now() and age()", async () => {
        // EVO-63's example: born 2007-12-11 is 17 on 2025-12-10 and 18 a day later.
        const input = { birthDate: "2007-12-11", adult: true };

        expect(await validate(subject, undefined, input, { now: moment })).toEqual(
          expect.objectContaining({
            success: false,
            errors: [expect.objectContaining({ path: "$.adult", code: "included" })],
          })
        );
        expect(await validate(subject, undefined, input, { now: new Date("2025-12-11T00:00:00Z") })).toEqual(
          expect.objectContaining({ success: true })
        );
      });

      it("rejects a date after now", async () => {
        const result = await validate(subject, undefined, { birthDate: "2025-12-10T12:00:01Z" }, { now: moment });

        expect(result).toEqual(
          expect.objectContaining({
            success: false,
            errors: [expect.objectContaining({ path: "$.birthDate", code: "max_date", customCode: "inFuture" })],
          })
        );
        expect(await validate(subject, undefined, { birthDate: "2025-12-10T12:00:00Z" }, { now: moment })).toEqual(
          expect.objectContaining({ success: true })
        );
      });

      it("counts calendar functions from now", async () => {
        const deliver = (deliveryDate: string) =>
          validate(subject, undefined, { birthDate: "2000-01-01", deliveryDate }, { now: moment });

        expect(await deliver("2025-12-12")).toEqual(expect.objectContaining({ success: true }));
        expect(await deliver("2025-12-11T23:59:59Z")).toEqual(expect.objectContaining({ success: false }));
      });
    });
  }

  it("uses the same now to look up resources", async () => {
    // Born 2007-12-11: a minor on the pinned day, an adult by the real clock.
    const minor = lt(age(ref("$.birthDate")), v(18));
    const withResources = object({
      birthDate: date(),
      school: string(),
      guardian: object({ id: string() })
        .optional()
        .setIncluded(minor)
        .setResources({ guardianRecord: resource({ key: ref("id"), outcomes: ["found"] }) }),
    }).setResources({ schoolRecord: resource({ key: ref("school"), enabled: minor, outcomes: ["found"] }) });

    const found = vi.fn(async (_key: unknown) => ({ outcome: "found" as const }));
    await validate(
      withResources,
      undefined,
      { birthDate: "2007-12-11", school: "s1", guardian: { id: "g1" } },
      { now: moment, resolvers: { schoolRecord: found, guardianRecord: found } }
    );

    expect(found.mock.calls.map(([key]) => key).sort()).toEqual(["g1", "s1"]);
  });

  it("uses the clock without the option", async () => {
    expect(await validate(schema, undefined, { birthDate: "2000-01-01", adult: true })).toEqual(
      expect.objectContaining({ success: true })
    );
    expect(await validate(schema, undefined, { birthDate: "9999-01-01" })).toEqual(
      expect.objectContaining({ success: false })
    );
  });
});
