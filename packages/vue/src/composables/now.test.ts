import { age, gte, lt, object, options, ref, string, v } from "dynz";
import { describe, expect, it } from "vitest";
import { mountDynzForm } from "../testing/mount-form";
import { useIsIncluded } from "./use-is-included";
import { useOptions } from "./use-options";

// 17 on the pinned day, 18 the day after: the clock (any day from 2025-12-11) says 18 or more.
const now = new Date("2025-12-10T12:00:00Z");

const schema = object({
  birthDate: string().isoDate(),
  guardian: object({ name: string() }).setIncluded(lt(age(ref("$.birthDate")), v(18))),
  plan: options(["junior", { value: "adult", enabled: gte(age(ref("$.birthDate")), v(18)) }] as const),
});

const initialValues = { birthDate: "2007-12-11", plan: "junior" as const };

describe("useDynzForm with schemaOptions.now", () => {
  it("shows the conditional section that its validation requires", async () => {
    const { form, result } = mountDynzForm({ schema, initialValues, schemaOptions: { now } }, () =>
      useIsIncluded("guardian")
    );

    expect(result.value).toBe(true);

    await form.validate();
    expect(Object.keys(form.errors.value)).toEqual(["guardian"]);
  });

  it("resolves options at the given now", () => {
    const { result } = mountDynzForm({ schema, initialValues, schemaOptions: { now } }, () => useOptions("plan"));

    expect(result.value).toEqual([
      { value: "junior", enabled: true },
      { value: "adult", enabled: false },
    ]);
  });

  it("reads the clock without now, in the form and its validation", async () => {
    const { form, result } = mountDynzForm({ schema, initialValues }, () => useIsIncluded("guardian"));

    expect(result.value).toBe(false);

    const { valid } = await form.validate();
    expect(valid).toBe(true);
  });
});
