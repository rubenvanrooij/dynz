import { act, cleanup, render } from "@testing-library/react";
import { age, gte, lt, object, options, ref, string, v } from "dynz";
import { afterEach, describe, expect, it } from "vitest";
import { DynzFormProvider } from "../components/dynz-form-provider";
import { type UseDynzFormReturn, useDynzForm } from "./use-dynz-form";
import { useIsIncluded } from "./use-is-included";
import { useOptions } from "./use-options";

// 17 on the pinned day, 18 the day after: the clock (any day from 2025-12-11) says 18 or more.
const pinned = new Date("2025-12-10T12:00:00Z");

const schema = object({
  birthDate: string().isoDate(),
  guardian: object({ name: string() }).setIncluded(lt(age(ref("$.birthDate")), v(18))),
  plan: options(["junior", { value: "adult", enabled: gte(age(ref("$.birthDate")), v(18)) }] as const),
});

afterEach(cleanup);

function setup(now: Date | undefined) {
  const seen: { guardian?: boolean | undefined; adult?: boolean | undefined } = {};
  let form!: UseDynzFormReturn<typeof schema>;

  function Probe() {
    seen.guardian = useIsIncluded("guardian");
    seen.adult = useOptions("plan").find((option) => option.value === "adult")?.enabled;
    return null;
  }

  function Form() {
    form = useDynzForm<typeof schema>({
      schema,
      defaultValues: { birthDate: "2007-12-11", plan: "junior" },
      schemaOptions: now === undefined ? {} : { now },
    });
    return (
      <DynzFormProvider {...form}>
        <Probe />
      </DynzFormProvider>
    );
  }

  render(<Form />);

  return { seen, form: () => form };
}

describe("useDynzForm with schemaOptions.now", () => {
  it("shows the conditional section that its validation requires", async () => {
    const { seen, form } = setup(pinned);

    expect(seen.guardian).toBe(true);
    expect(seen.adult).toBe(false);

    await act(async () => {
      expect(await form().trigger()).toBe(false);
    });
    expect(form().getFieldState("guardian" as never).error?.message).toBeDefined();
  });

  it("reads the clock without now, in the form and its validation", async () => {
    const { seen, form } = setup(undefined);

    expect(seen.guardian).toBe(false);
    expect(seen.adult).toBe(true);

    await act(async () => {
      expect(await form().trigger()).toBe(true);
    });
  });
});
