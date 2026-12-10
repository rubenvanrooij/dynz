import { describe, expect, it } from "vitest";
import {
  and,
  dateAdd,
  eq,
  gt,
  gte,
  isIn,
  isNotIn,
  lowercase,
  lt,
  lte,
  matches,
  neq,
  or,
  sameCalendar,
  trim,
  uppercase,
  v,
} from "../functions";
import { ref } from "../reference";
import { date, discriminatedUnion, number, object, string } from "../schemas";
import { getConditionDependencies, getRulesDependencies, getRulesDependenciesMap } from "./get-condition-dependencies";

// Root schema containing all fields referenced in getConditionDependencies tests
const rootSchema = object({
  email: string(),
  status: string(),
  age: string(),
  score: string(),
  price: string(),
  limit: string(),
  phone: string(),
  role: string(),
  name: string(),
  active: string(),
  verified: string(),
  enabled: string(),
  type: string(),
  points: string(),
  trusted: string(),
  userType: string(),
  subscriptionMonths: string(),
  teamSize: string(),
  hasContract: string(),
  level: string(),
  global: object({
    setting: string(),
    promotionalAccess: string(),
    feature: string(),
  }),
  module: object({
    localSetting: string(),
    config: object({}),
  }),
});

describe("getConditionDependencies", () => {
  describe("simple conditions", () => {
    it("should return single dependency for equals condition", () => {
      const condition = eq(ref("email"), v("test@example.com"));
      const result = getConditionDependencies(condition, "$.user", rootSchema);

      expect(result).toEqual(["$.email"]);
    });

    it("should handle all comparison condition types", () => {
      const testCases = [
        { condition: neq(ref("status"), v("inactive")), expected: "status" },
        { condition: gt(ref("age"), v(18)), expected: "age" },
        { condition: gte(ref("score"), v(80)), expected: "score" },
        { condition: lt(ref("price"), v(100)), expected: "price" },
        { condition: lte(ref("limit"), v(50)), expected: "limit" },
        {
          condition: matches(ref("phone"), v("\\+[1-9][0-9]{1,14}")),
          expected: "phone",
        },
        {
          condition: isIn(ref("role"), v(["admin", "user"])),
          expected: "role",
        },
        {
          condition: isNotIn(ref("status"), v(["banned", "suspended"])),
          expected: "status",
        },
      ];

      testCases.forEach(({ condition, expected }) => {
        const result = getConditionDependencies(condition, "$.test", rootSchema);
        expect(result).toEqual([`$.${expected}`]);
      });
    });

    it("should handle absolute paths correctly", () => {
      const condition = eq(ref("$.global.setting"), v(true));
      const result = getConditionDependencies(condition, "$.local.field", rootSchema);

      expect(result).toEqual(["$.global.setting"]);
    });
  });

  describe("AND conditions", () => {
    it("should return dependencies from all nested conditions", () => {
      const condition = and(eq(ref("name"), v("John")), gt(ref("age"), v(21)), isIn(ref("role"), v(["admin", "user"])));

      const result = getConditionDependencies(condition, "$.user", rootSchema);

      expect(result).toEqual(["$.name", "$.age", "$.role"]);
    });

    it("should handle nested AND conditions", () => {
      const condition = and(eq(ref("active"), v(true)), and(gt(ref("score"), v(80)), eq(ref("verified"), v(true))));

      const result = getConditionDependencies(condition, "$.user", rootSchema);

      expect(result).toEqual(["$.active", "$.score", "$.verified"]);
    });

    it("should handle empty AND conditions", () => {
      const condition = and();
      const result = getConditionDependencies(condition, "$.user", rootSchema);
      expect(result).toEqual([]);
    });
  });

  describe("OR conditions", () => {
    it("should return dependencies from all nested conditions", () => {
      const condition = or(eq(ref("type"), v("premium")), gt(ref("points"), v(1000)));

      const result = getConditionDependencies(condition, "$.account", rootSchema);

      expect(result).toEqual(["$.type", "$.points"]);
    });

    it("should handle complex nested logical conditions", () => {
      const condition = and(
        eq(ref("enabled"), v(true)),
        or(and(eq(ref("role"), v("admin")), gt(ref("level"), v(5))), eq(ref("trusted"), v(true)))
      );

      const result = getConditionDependencies(condition, "$.user", rootSchema);

      expect(result).toEqual(["$.enabled", "$.role", "$.level", "$.trusted"]);
    });

    it("should handle mixed absolute and relative paths", () => {
      const condition = and(eq(ref("$.global.feature"), v(true)), eq(ref("localSetting"), v("enabled")));

      const result = getConditionDependencies(condition, "$.module.config", rootSchema);

      expect(result).toEqual(["$.global.feature", "$.module.localSetting"]);
    });
  });

  describe("deeply nested structures", () => {
    it("should handle complex combinations", () => {
      const condition = or(
        and(eq(ref("userType"), v("premium")), gt(ref("subscriptionMonths"), v(12))),
        and(eq(ref("userType"), v("enterprise")), or(gt(ref("teamSize"), v(50)), eq(ref("hasContract"), v(true)))),
        eq(ref("$.global.promotionalAccess"), v(true))
      );

      const result = getConditionDependencies(condition, "$.account", rootSchema);

      expect(result).toEqual([
        "$.userType",
        "$.subscriptionMonths",
        "$.userType",
        "$.teamSize",
        "$.hasContract",
        "$.global.promotionalAccess",
      ]);
    });
  });
});

describe("getRulesDependenciesMap", () => {
  it("should return empty object for schema without rules", () => {
    const schema = string();
    const result = getRulesDependenciesMap(schema);
    expect(result).toEqual({
      dependencies: {},
      reverse: {},
    });
  });

  describe("custom rules with references", () => {
    it("should extract dependencies from custom rule parameters", () => {
      const schema = string().custom("myValidation", {
        threshold: ref("settings.threshold"),
        comparisonValue: ref("$.global.comparison"),
        staticValue: v("test"),
      });

      const result = getRulesDependenciesMap(object({ field: schema }));

      expect(result).toEqual({
        dependencies: {
          "$.field": new Set(["$.settings.threshold", "$.global.comparison"]),
        },
        reverse: {
          "$.settings.threshold": new Set(["$.field"]),
          "$.global.comparison": new Set(["$.field"]),
        },
      });
    });

    it("should handle multiple custom rules with mixed references", () => {
      const schema = string()
        .custom("validation1", {
          min: ref("$.limits.min"),
          max: ref("limits.max"),
        })
        .custom("validation2", {
          pattern: ref("$.pattern.regex"),
        });

      const result = getRulesDependenciesMap(object({ input: schema }));

      expect(result).toEqual({
        dependencies: {
          "$.input": new Set(["$.limits.min", "$.limits.max", "$.pattern.regex"]),
        },
        reverse: {
          "$.limits.min": new Set(["$.input"]),
          "$.limits.max": new Set(["$.input"]),
          "$.pattern.regex": new Set(["$.input"]),
        },
      });
    });

    it("should handle custom rules without any references", () => {
      const schema = string().custom("simpleValidation", {
        staticParam: v("value"),
        numericParam: v(42),
      });

      const result = getRulesDependenciesMap(object({ field: schema }));

      expect(result).toEqual({
        dependencies: {},
        reverse: {},
      });
    });
  });

  describe("rules with nested functions", () => {
    it("should extract references nested in a transformer rule parameter", () => {
      const schema = object({
        startDate: date(),
        termInMonths: number(),
        endDate: date().min(dateAdd(ref("startDate"), ref("termInMonths"), "month")),
      });

      const result = getRulesDependenciesMap(schema);

      expect(result.dependencies).toEqual({ "$.endDate": new Set(["$.startDate", "$.termInMonths"]) });
      expect(result.reverse).toEqual({
        "$.startDate": new Set(["$.endDate"]),
        "$.termInMonths": new Set(["$.endDate"]),
      });
    });

    it("should extract references from a satisfies predicate on a field, excluding the field itself", () => {
      const schema = object({
        dateOne: date().satisfies(eq(ref("dateOne"), ref("dateTwo"))),
        dateTwo: date().satisfies(sameCalendar(ref("dateTwo"), ref("dateOne"), "year")),
      });

      expect(getRulesDependencies(schema, "dateOne")).toEqual(["$.dateTwo"]);
      expect(getRulesDependencies(schema, "$.dateTwo")).toEqual(["$.dateOne"]);
      expect(getRulesDependenciesMap(schema)).toEqual({
        dependencies: {
          "$.dateOne": new Set(["$.dateTwo"]),
          "$.dateTwo": new Set(["$.dateOne"]),
        },
        reverse: {
          "$.dateOne": new Set(["$.dateTwo"]),
          "$.dateTwo": new Set(["$.dateOne"]),
        },
      });
    });

    it("should extract references nested in string transformers", () => {
      const schema = object({
        a: string(),
        b: string(),
        c: string().satisfies(eq(lowercase(ref("a")), uppercase(trim(ref("b"))))),
      });

      expect(getRulesDependencies(schema, "c")).toEqual(["$.a", "$.b"]);
    });
  });

  describe("rule placement", () => {
    it("should only attribute rules to the field that declares them", () => {
      const schema = object({
        a: string(),
        b: string().equals(ref("a")),
      }).satisfies(eq(ref("a"), ref("b")));

      expect(getRulesDependenciesMap(schema).dependencies).toEqual({
        $: new Set(["$.a", "$.b"]),
        "$.b": new Set(["$.a"]),
      });
    });
  });

  describe("other rules with references", () => {
    it("should extract dependencies from equals rule with reference", () => {
      const schema = string().equals(ref("confirmPassword"));

      const result = getRulesDependenciesMap(object({ password: schema }));

      expect(result).toEqual({
        dependencies: {
          "$.password": new Set(["$.confirmPassword"]),
        },
        reverse: {
          "$.confirmPassword": new Set(["$.password"]),
        },
      });
    });

    it("should extract dependencies from oneOf rule with references", () => {
      const schema = string().oneOf([v("static"), ref("allowedValue1"), ref("$.global.allowedValue2")]);

      const result = getRulesDependenciesMap(object({ choice: schema }));

      expect(result).toEqual({
        dependencies: {
          "$.choice": new Set(["$.allowedValue1", "$.global.allowedValue2"]),
        },
        reverse: {
          "$.allowedValue1": new Set(["$.choice"]),
          "$.global.allowedValue2": new Set(["$.choice"]),
        },
      });
    });
  });
});

describe("getConditionDependencies with discriminated unions", () => {
  // Both members declare `amount`, each gated by a different field. A ref() into it has
  // nothing to narrow with, so the dependency set has to cover both branches — the watch
  // must fire on the very flip that changes which branch applies.
  const schema = object({
    hasProject: string(),
    hasReceipt: string(),
    threshold: string(),
    expense: discriminatedUnion("kind", [
      { kind: "hours", amount: string().setIncluded(eq(ref("$.hasProject"), "yes")) },
      { kind: "money", amount: string().setIncluded(eq(ref("$.hasReceipt"), "yes")) },
    ]),
  });

  it("should collect the dependencies of every member, not just the first", () => {
    const dependencies = getConditionDependencies(eq(ref("$.expense.amount"), "10"), "$.threshold", schema);

    expect(dependencies).toContain("$.expense.amount");
    expect(dependencies).toContain("$.hasProject");
    expect(dependencies).toContain("$.hasReceipt");
  });

  it("should list the referenced path itself first", () => {
    // toContain alone would still pass if the ref's own path were dropped, so pin the position.
    const dependencies = getConditionDependencies(eq(ref("$.expense.amount"), "10"), "$.threshold", schema);

    expect(dependencies[0]).toBe("$.expense.amount");
  });

  it("should not report a dependency twice", () => {
    const dependencies = getConditionDependencies(eq(ref("$.expense.amount"), "10"), "$.threshold", schema);

    expect(dependencies).toEqual([...new Set(dependencies)]);
  });
});
