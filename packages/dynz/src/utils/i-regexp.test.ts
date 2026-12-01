import { describe, expect, it } from "vitest";
import { compileIRegexp, I_REGEXP_MAX_RANGE_BOUND, isIRegexp, parseIRegexp } from "./i-regexp";

describe("isIRegexp", () => {
  it.each(["[0-9]{5}", ".*@apple\\.com", "\\p{Lu}[a-z]*", "(ab|cd)+"])("accepts %s", (pattern) => {
    expect(isIRegexp(pattern)).toBe(true);
  });

  it.each(["\\d", "\\w", "\\s", "(?=a)", "(a)\\1", "a*?", "[^]", "(a{2,4}){2,4}"])("rejects %s", (pattern) => {
    expect(isIRegexp(pattern)).toBe(false);
  });

  it.each([
    "",
    "a|",
    "()",
    "^a$",
    "a{3}",
    "a{3,}",
    "a{0,3}",
    "[-a]",
    "[a-]",
    "[-]",
    "[^a-z]",
    "[^^]",
    "[\\n-\\r]",
    "[\\p{L}\\P{Nd}_]",
    "\\p{L}",
    "\\P{Cn}",
    "\\-",
    "\\^\\{\\}\\|\\[\\]\\(\\)\\*\\+\\?\\.\\\\",
    "a,b/c-d",
    "(a{2,4})*",
    "(a*){2,4}",
    "😀{2}",
    `a{${I_REGEXP_MAX_RANGE_BOUND}}`,
  ])("accepts valid pattern %s", (pattern) => {
    expect(isIRegexp(pattern)).toBe(true);
  });

  it.each([
    ["(", "unclosed group"],
    [")", "unopened group"],
    ["[a", "unterminated class"],
    ["[]", "empty class"],
    ["a**", "double quantifier"],
    ["*a", "quantifier without atom"],
    ["a{}", "empty range quantifier"],
    ["a{,3}", "range without minimum"],
    ["a{3,2}", "range out of order"],
    ["[z-a]", "class range out of order"],
    ["[a-\\p{L}]", "category as range endpoint"],
    ["[a-b-c]", "dash after range"],
    ["\\p{X}", "unknown category"],
    ["\\p{Lx}", "unknown subcategory"],
    ["\\pL", "category without braces"],
    ["\\b", "word boundary"],
    ["\\S", "non-space class"],
    ["\\D", "non-digit class"],
    ["\\u0041", "unicode escape"],
    ["(?:a)", "non-capturing group syntax"],
    ["(?<n>a)", "named group"],
    ["a+?", "lazy plus"],
    ["a{2}{3}", "stacked range quantifiers"],
    ["((a{2}))+{2}", "range on group with nested range"],
    ["(a|b{2}){3}", "range on alternation with nested range"],
    [`a{${I_REGEXP_MAX_RANGE_BOUND + 1}}`, "range bound too large"],
    ["\ud800", "lone surrogate"],
    ["{", "unescaped brace"],
    ["]", "unescaped bracket"],
    ["\\", "trailing backslash"],
  ])("rejects %s (%s)", (pattern) => {
    expect(isIRegexp(pattern)).toBe(false);
  });

  it("reports the position of the problem", () => {
    expect(parseIRegexp("ab\\d")).toEqual({ valid: false, error: 'escape "\\d" is not allowed', position: 3 });
  });
});

describe("compileIRegexp", () => {
  it("matches the whole value", () => {
    const regex = compileIRegexp("[0-9]{5}");
    expect(regex.test("12345")).toBe(true);
    expect(regex.test("123456")).toBe(false);
    expect(regex.test("a12345")).toBe(false);
  });

  it("treats ^ and $ as ordinary characters", () => {
    expect(compileIRegexp("^a").test("^a")).toBe(true);
    expect(compileIRegexp("^a").test("a")).toBe(false);
    expect(compileIRegexp("a$").test("a$")).toBe(true);
    expect(compileIRegexp("a$").test("a")).toBe(false);
  });

  it("does not match \\n or \\r with .", () => {
    const regex = compileIRegexp(".");
    expect(regex.test("\n")).toBe(false);
    expect(regex.test("\r")).toBe(false);
    expect(regex.test("a")).toBe(true);
    expect(regex.test("😀")).toBe(true);
  });

  it("matches a literal dot when escaped", () => {
    const regex = compileIRegexp(".*@apple\\.com");
    expect(regex.test("me@apple.com")).toBe(true);
    expect(regex.test("me@applexcom")).toBe(false);
  });

  it("supports alternation across the whole pattern", () => {
    const regex = compileIRegexp("ab|cd");
    expect(regex.test("ab")).toBe(true);
    expect(regex.test("cd")).toBe(true);
    expect(regex.test("abcd")).toBe(false);
  });

  it("supports unicode categories", () => {
    const regex = compileIRegexp("\\p{Lu}[a-z]*");
    expect(regex.test("Émile")).toBe(true);
    expect(regex.test("émile")).toBe(false);
  });

  it.each([
    "L",
    "Ll",
    "Lm",
    "Lo",
    "Lt",
    "Lu",
    "M",
    "Mc",
    "Me",
    "Mn",
    "N",
    "Nd",
    "Nl",
    "No",
    "P",
    "Pc",
    "Pd",
    "Pe",
    "Pf",
    "Pi",
    "Po",
    "Ps",
    "Z",
    "Zl",
    "Zp",
    "Zs",
    "S",
    "Sc",
    "Sk",
    "Sm",
    "So",
    "C",
    "Cc",
    "Cf",
    "Cn",
    "Co",
  ])("compiles category %s in and outside a class", (category) => {
    expect(() => compileIRegexp(`\\p{${category}}\\P{${category}}[\\p{${category}}\\P{${category}}]`)).not.toThrow();
  });

  it("supports \\- outside a character class", () => {
    expect(compileIRegexp("a\\-b").test("a-b")).toBe(true);
  });

  it("supports the migration examples from the docs", () => {
    expect(compileIRegexp("RAL ?[0-9]{4}").test("RAL 1234")).toBe(true);
    expect(compileIRegexp("RAL ?[0-9]{4}").test("RAL1234")).toBe(true);
    expect(compileIRegexp("[Aa][Bb][Cc]").test("aBc")).toBe(true);
  });

  it("throws on an invalid pattern", () => {
    expect(() => compileIRegexp("\\d")).toThrow('Invalid I-Regexp pattern "\\d"');
  });
});

describe("I-Regexp translation", () => {
  // Deterministic pseudo-random generator, so failures are reproducible.
  const random = (seed: number) => () => {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    return seed / 0x7fffffff;
  };

  const ALPHABET = [
    "a",
    "b",
    "^",
    "$",
    ".",
    "-",
    ",",
    "/",
    "|",
    "(",
    ")",
    "[",
    "]",
    "{",
    "}",
    "*",
    "+",
    "?",
    "\\",
    "p",
    "L",
    "2",
    "3",
    ",",
    "n",
    "😀",
  ];

  it("produces a valid ECMAScript pattern for every accepted pattern", () => {
    const next = random(42);
    const patterns = Array.from({ length: 20000 }, () =>
      Array.from({ length: 1 + Math.floor(next() * 8) }, () => ALPHABET[Math.floor(next() * ALPHABET.length)]).join("")
    );

    const accepted = patterns.flatMap((pattern) => {
      const result = parseIRegexp(pattern);
      return result.valid ? [[pattern, result.ecmaScript] as const] : [];
    });

    expect(accepted.length).toBeGreaterThan(1000);
    for (const [pattern, ecmaScript] of accepted) {
      expect(() => new RegExp(ecmaScript, "u"), pattern).not.toThrow();
    }
  });
});
