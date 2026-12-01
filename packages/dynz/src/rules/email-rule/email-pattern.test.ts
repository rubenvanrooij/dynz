import { describe, expect, it } from "vitest";
import { compileIRegexp, isIRegexp } from "../../utils/i-regexp";
import { EMAIL_PATTERN } from "./index";

/** The ECMAScript regex the `email` rule used before it was defined as an I-Regexp pattern. */
const LEGACY_EMAIL_REGEX = /^(?!\.)(?!.*\.\.)([a-z0-9_'+\-.]*)[a-z0-9_'+-]@([a-z0-9][a-z0-9-]*\.)+[a-z]{2,}$/i;

const emailRegex = compileIRegexp(EMAIL_PATTERN);

/** Deterministic PRNG (mulberry32), so a failure can be reproduced. */
function createRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const LETTERS = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";
const DIGITS = "0123456789";
const SPECIALS = "_'+-.@";
// Characters neither pattern accepts, plus non-ASCII letters that case-fold to ASCII under some flags
// (U+017F LATIN SMALL LETTER LONG S → s, U+212A KELVIN SIGN → k) and line terminators.
const OTHERS = [" ", "!", "#", "%", "/", "=", "~", "\n", "\r", "é", "ß", "ſ", "K", "😀"];
const ALPHABET = [...LETTERS, ...DIGITS, ...SPECIALS, ...OTHERS];
// Weighted towards characters that are valid in an address, so more strings land near the boundary.
const ADDRESS_ALPHABET = [...LETTERS, ...DIGITS, ...SPECIALS, ...SPECIALS, ".", ".", "-", "-", ...OTHERS];

function pick<T>(random: () => number, items: readonly T[]): T {
  return items[Math.floor(random() * items.length)] as T;
}

function randomString(random: () => number, alphabet: readonly string[], maxLength: number): string {
  const length = Math.floor(random() * (maxLength + 1));
  let result = "";
  for (let i = 0; i < length; i++) {
    result += pick(random, alphabet);
  }
  return result;
}

/** A string shaped like an address: `local@label.label…tld`, where every part is random. */
function addressShapedString(random: () => number): string {
  const local = randomString(random, ADDRESS_ALPHABET, 6);
  const labelCount = 1 + Math.floor(random() * 3);
  const labels = Array.from({ length: labelCount }, () => randomString(random, ADDRESS_ALPHABET, 5));
  const tld = randomString(random, [...LETTERS, ...LETTERS, ...DIGITS, "-", ".", "ſ", "K"], 4);
  return `${local}@${labels.join(".")}.${tld}`;
}

describe("EMAIL_PATTERN", () => {
  it("is a valid I-Regexp", () => {
    expect(isIRegexp(EMAIL_PATTERN)).toBe(true);
  });

  it.each([
    "a.b@x.io",
    "a@x.io",
    "A.B@X.IO",
    "first+last@example.org",
    "o'brien@example.com",
    "user_name@example-domain.com",
    "a-b@sub.domain.co.uk",
    "1@2.ab",
  ])("accepts %s", (address) => {
    expect(emailRegex.test(address)).toBe(true);
    expect(LEGACY_EMAIL_REGEX.test(address)).toBe(true);
  });

  it.each([
    ".a@x.io",
    "a..b@x.io",
    "a.@x.io",
    "a@x.c",
    "a@x",
    "a@-x.io",
    "a@x..io",
    "a@x.i0",
    "@x.io",
    "a@",
    "a b@x.io",
    "é@x.io",
    "ſ@x.io",
    "a@x.Ka",
    "a@x.io\n",
    "",
  ])("rejects %j", (address) => {
    expect(emailRegex.test(address)).toBe(false);
    expect(LEGACY_EMAIL_REGEX.test(address)).toBe(false);
  });

  it("accepts exactly the same random strings as the legacy regex", () => {
    const random = createRandom(0x38);
    for (let i = 0; i < 100_000; i++) {
      const value = randomString(random, ALPHABET, 24);
      expect(emailRegex.test(value), JSON.stringify(value)).toBe(LEGACY_EMAIL_REGEX.test(value));
    }
  });

  it("accepts exactly the same address-shaped strings as the legacy regex", () => {
    const random = createRandom(0xe3a1);
    let accepted = 0;
    for (let i = 0; i < 100_000; i++) {
      const value = addressShapedString(random);
      const expected = LEGACY_EMAIL_REGEX.test(value);
      expect(emailRegex.test(value), JSON.stringify(value)).toBe(expected);
      if (expected) {
        accepted++;
      }
    }
    // Both outcomes must be well represented, or the comparison proves little.
    expect(accepted).toBeGreaterThan(1_000);
    expect(accepted).toBeLessThan(99_000);
  });
});
