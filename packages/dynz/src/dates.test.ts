import { describe, expect, it } from "vitest";
import { gt, gte, lt, lte } from "./functions";
import { ref } from "./reference";
import { boolean, date, object } from "./schemas";
import { serialize } from "./serialize";
import type { Schema } from "./types";
import { validate } from "./validate";

const roundTrip = <T extends Schema>(schema: T): T => JSON.parse(serialize(schema));

describe("dates as RFC 3339 strings", () => {
  describe("gt / gte / lt / lte", () => {
    const schema = object({
      start: date(),
      end: date(),
      gt: boolean().optional().setIncluded(gt(ref("end"), ref("start"))),
      gte: boolean().optional().setIncluded(gte(ref("end"), ref("start"))),
      lt: boolean().optional().setIncluded(lt(ref("start"), ref("end"))),
      lte: boolean().optional().setIncluded(lte(ref("start"), ref("end"))),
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
});
