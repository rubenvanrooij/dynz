import { describe, expect, it } from "vitest";
import { isBlank, trimAsciiWhitespace } from "./trim";

describe("trimAsciiWhitespace", () => {
  it.each([
    ["  a b  ", "a b"],
    ["\t\n\v\f\r a \r\n", "a"],
    [" a ", " a "],
    ["", ""],
    ["   ", ""],
  ])("trims %j to %j", (input, expected) => {
    expect(trimAsciiWhitespace(input)).toBe(expected);
  });
});

describe("isBlank", () => {
  it.each([[""], [" "], ["\t\n\r"]])("treats %j as blank", (input) => {
    expect(isBlank(input)).toBe(true);
  });

  it.each([["a"], [" a "], [" "]])("treats %j as not blank", (input) => {
    expect(isBlank(input)).toBe(false);
  });
});
