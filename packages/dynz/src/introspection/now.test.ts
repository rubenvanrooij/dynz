import { describe, expect, it } from "vitest";
import { age, gte, lt, v } from "../functions";
import { ref } from "../reference";
import { object, options, string } from "../schemas";
import { getIncludedPaths } from "./get-included-paths";
import { getOptions } from "./get-options";

// 17 on the pinned day, 18 the day after: the clock (any day from 2025-12-11) says 18 or more.
const now = new Date("2025-12-10T12:00:00Z");
const values = { birthDate: "2007-12-11", guardian: { name: "Sam" } };

const schema = object({
  birthDate: string().isoDate(),
  guardian: object({
    name: string().setRequired(lt(age(ref("$.birthDate")), v(18))),
  }).setIncluded(lt(age(ref("$.birthDate")), v(18))),
  plan: options(["junior", { value: "adult", enabled: gte(age(ref("$.birthDate")), v(18)) }]),
});

describe("introspection with a pinned now", () => {
  it("getIncludedPaths resolves included and required at the given now", () => {
    expect(getIncludedPaths(schema, values, now).map(({ path, required }) => [path, required])).toEqual([
      ["$.birthDate", true],
      ["$.guardian", true],
      ["$.guardian.name", true],
      ["$.plan", true],
    ]);
  });

  it("getIncludedPaths reads the clock without now", () => {
    expect(getIncludedPaths(schema, values).map(({ path }) => path)).toEqual(["$.birthDate", "$.plan"]);
  });

  it("getOptions resolves enabled at the given now", () => {
    expect(getOptions("plan", schema, values, now)).toEqual([
      { value: "junior", enabled: true },
      { value: "adult", enabled: false },
    ]);
    expect(getOptions("plan", schema, values)).toEqual([
      { value: "junior", enabled: true },
      { value: "adult", enabled: true },
    ]);
  });
});
