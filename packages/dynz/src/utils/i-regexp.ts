/**
 * I-Regexp (RFC 9485): an interoperable regular expression format.
 *
 * This module checks a pattern against the RFC 9485 grammar (Figure 1) and translates a valid
 * pattern to an equivalent ECMAScript pattern as described in RFC 9485 §5.3. Patterns are matched
 * against the whole value; `^` and `$` are ordinary characters.
 *
 * On top of the grammar, the patterns RFC 9485 §8 calls costly are rejected:
 * - a range quantifier (`{n}`, `{n,}`, `{n,m}`) applied to an atom that itself contains a range quantifier,
 *   for example `(a{2,4}){2,4}`;
 * - a range quantifier with a bound above {@link I_REGEXP_MAX_RANGE_BOUND}.
 */

/** The largest number allowed in a range quantifier such as `{n,m}`. */
export const I_REGEXP_MAX_RANGE_BOUND = 1000;

export type IRegexpParseResult =
  | { valid: true; ecmaScript: string }
  | { valid: false; error: string; position: number };

type Atom = { source: string; hasRangeQuantifier: boolean };

class IRegexpSyntaxError extends Error {
  constructor(
    message: string,
    readonly position: number
  ) {
    super(message);
  }
}

// Characters that are not a NormalChar: ( ) * + . ? [ \ ] { | }
const META_CHARACTERS = new Set(["(", ")", "*", "+", ".", "?", "[", "\\", "]", "{", "|", "}"]);

// SingleCharEsc: \( \) \* \+ \- \. \? \[ \\ \] \^ \n \r \t \{ \| \}
const SINGLE_CHAR_ESCAPES = new Set([
  "(",
  ")",
  "*",
  "+",
  "-",
  ".",
  "?",
  "[",
  "\\",
  "]",
  "^",
  "n",
  "r",
  "t",
  "{",
  "|",
  "}",
]);

// IsCategory: the general category letter followed by an optional subcategory letter
const CATEGORIES: Record<string, string> = {
  L: "lmotu",
  M: "cen",
  N: "dlo",
  P: "cdefios",
  Z: "lps",
  S: "ckmo",
  C: "cfno",
};

const DIGITS = /^[0-9]$/;

function isSurrogate(char: string): boolean {
  const codePoint = char.codePointAt(0) ?? 0;
  return codePoint >= 0xd800 && codePoint <= 0xdfff;
}

/**
 * Parses the pattern with a recursive-descent parser that follows the RFC 9485 ABNF rule by rule,
 * emitting the ECMAScript translation while it goes.
 */
function parse(pattern: string): string {
  // Iterate code points, not UTF-16 units, so astral characters are single characters.
  const chars = Array.from(pattern);
  let position = 0;

  const peek = (offset = 0): string | undefined => chars[position + offset];
  const fail = (message: string): never => {
    throw new IRegexpSyntaxError(message, position);
  };
  const expect = (char: string): void => {
    if (peek() !== char) {
      fail(`expected "${char}"`);
    }
    position++;
  };

  // i-regexp = branch *( "|" branch )
  const parseRegexp = (): Atom => {
    const branches = [parseBranch()];
    while (peek() === "|") {
      position++;
      branches.push(parseBranch());
    }
    return {
      source: branches.map((branch) => branch.source).join("|"),
      hasRangeQuantifier: branches.some((branch) => branch.hasRangeQuantifier),
    };
  };

  // branch = *piece
  const parseBranch = (): Atom => {
    const pieces: Atom[] = [];
    while (peek() !== undefined && peek() !== "|" && peek() !== ")") {
      pieces.push(parsePiece());
    }
    return {
      source: pieces.map((piece) => piece.source).join(""),
      hasRangeQuantifier: pieces.some((piece) => piece.hasRangeQuantifier),
    };
  };

  // piece = atom [ quantifier ]
  const parsePiece = (): Atom => {
    const atom = parseAtom();
    const next = peek();

    if (next === "*" || next === "+" || next === "?") {
      position++;
      return { source: `${atom.source}${next}`, hasRangeQuantifier: atom.hasRangeQuantifier };
    }

    if (next === "{") {
      if (atom.hasRangeQuantifier) {
        fail("nested range quantifiers are not allowed");
      }
      return { source: `${atom.source}${parseRangeQuantifier()}`, hasRangeQuantifier: true };
    }

    return atom;
  };

  // range-quantifier = "{" QuantExact [ "," [ QuantExact ] ] "}"
  const parseRangeQuantifier = (): string => {
    expect("{");
    const min = parseQuantExact();
    const hasComma = peek() === ",";
    position += hasComma ? 1 : 0;
    // {n} → max = n; {n,} → no max; {n,m} → max = m
    const max = !hasComma ? min : peek() === "}" ? undefined : parseQuantExact();
    expect("}");

    if (max !== undefined && max < min) {
      fail("range quantifier bounds are out of order");
    }

    const bounds = max === min ? `${min}` : `${min},${max ?? ""}`;
    return `{${bounds}}`;
  };

  // QuantExact = 1*%x30-39
  const parseQuantExact = (): number => {
    const start = position;
    while (DIGITS.test(peek() ?? "")) {
      position++;
    }
    if (start === position) {
      fail("expected a number in range quantifier");
    }
    const value = Number(chars.slice(start, position).join(""));
    if (value > I_REGEXP_MAX_RANGE_BOUND) {
      fail(`range quantifier bound exceeds ${I_REGEXP_MAX_RANGE_BOUND}`);
    }
    return value;
  };

  // atom = NormalChar / charClass / ( "(" i-regexp ")" )
  // charClass = "." / SingleCharEsc / charClassEsc / charClassExpr
  const parseAtom = (): Atom => {
    const char = peek();

    if (char === "(") {
      position++;
      const inner = parseRegexp();
      expect(")");
      return { source: `(?:${inner.source})`, hasRangeQuantifier: inner.hasRangeQuantifier };
    }

    if (char === ".") {
      position++;
      return { source: "[^\\n\\r]", hasRangeQuantifier: false };
    }

    if (char === "[") {
      return { source: parseCharClassExpr(), hasRangeQuantifier: false };
    }

    if (char === "\\") {
      const escapeSequence = parseEscape();
      // "\-" is valid I-Regexp outside a class, but not valid ECMAScript with the `u` flag.
      return { source: escapeSequence === "\\-" ? "-" : escapeSequence, hasRangeQuantifier: false };
    }

    if (char === undefined || META_CHARACTERS.has(char)) {
      return fail(char === undefined ? "unexpected end of pattern" : `unexpected "${char}"`);
    }

    if (isSurrogate(char)) {
      fail("lone surrogate code points are not allowed");
    }

    position++;
    // ^ and $ are ordinary characters in I-Regexp but anchors in ECMAScript.
    return { source: char === "^" || char === "$" ? `\\${char}` : char, hasRangeQuantifier: false };
  };

  // SingleCharEsc / catEsc / complEsc, starting at the backslash
  const parseEscape = (): string => {
    expect("\\");
    const char = peek();

    if (char === "p" || char === "P") {
      position++;
      expect("{");
      const category = peek() ?? "";
      const subcategories = CATEGORIES[category];
      if (subcategories === undefined) {
        fail(`unknown character category "${category}"`);
      }
      position++;
      const subcategory = peek() !== undefined && subcategories?.includes(peek() as string) ? (peek() as string) : "";
      position += subcategory.length;
      expect("}");
      return `\\${char}{${category}${subcategory}}`;
    }

    if (char === undefined || !SINGLE_CHAR_ESCAPES.has(char)) {
      return fail(char === undefined ? "unexpected end of pattern after \\" : `escape "\\${char}" is not allowed`);
    }

    position++;
    return `\\${char}`;
  };

  // charClassExpr = "[" [ "^" ] ( "-" / CCE1 ) *CCE1 [ "-" ] "]"
  const parseCharClassExpr = (): string => {
    expect("[");
    const negated = peek() === "^";
    position += negated ? 1 : 0;

    const leadingDash = peek() === "-";
    position += leadingDash ? 1 : 0;

    const items: string[] = leadingDash ? ["-"] : [parseCCE1()];
    while (peek() !== "]" && !(peek() === "-" && peek(1) === "]")) {
      items.push(parseCCE1());
    }

    const trailingDash = peek() === "-";
    position += trailingDash ? 1 : 0;
    expect("]");

    return `[${negated ? "^" : ""}${items.join("")}${trailingDash ? "-" : ""}]`;
  };

  // CCE1 = ( CCchar [ "-" CCchar ] ) / charClassEsc
  const parseCCE1 = (): string => {
    if (peek() === "\\" && (peek(1) === "p" || peek(1) === "P")) {
      return parseEscape();
    }

    const start = parseCCChar();
    if (peek() === "-" && peek(1) !== "]") {
      position++;
      const end = parseCCChar();
      if (end.codePoint < start.codePoint) {
        fail("character class range is out of order");
      }
      return `${start.source}-${end.source}`;
    }
    return start.source;
  };

  // CCchar = ( %x00-2C / %x2E-5A / %x5E-D7FF / %xE000-10FFFF ) / SingleCharEsc
  const parseCCChar = (): { source: string; codePoint: number } => {
    const char = peek();

    if (char === "\\") {
      if (peek(1) === "p" || peek(1) === "P") {
        fail("a character category cannot be a range endpoint");
      }
      const escapeSequence = parseEscape();
      const escaped = escapeSequence.slice(1);
      const codePoint = { n: 0x0a, r: 0x0d, t: 0x09 }[escaped] ?? (escaped.codePointAt(0) as number);
      return { source: escapeSequence, codePoint };
    }

    if (char === undefined || char === "-" || char === "[" || char === "]") {
      return fail(char === undefined ? "unterminated character class" : `unexpected "${char}" in character class`);
    }

    if (isSurrogate(char)) {
      fail("lone surrogate code points are not allowed");
    }

    position++;
    return { source: char, codePoint: char.codePointAt(0) as number };
  };

  const result = parseRegexp();
  if (position < chars.length) {
    fail(`unexpected "${peek()}"`);
  }

  return `^(?:${result.source})$`;
}

/**
 * Checks a pattern against the I-Regexp grammar (RFC 9485) and translates it to ECMAScript.
 *
 * @returns `{ valid: true, ecmaScript }` with a pattern to run with the `u` flag,
 *   or `{ valid: false, error, position }` where `position` is the code point index of the problem.
 */
export function parseIRegexp(pattern: string): IRegexpParseResult {
  try {
    return { valid: true, ecmaScript: parse(pattern) };
  } catch (error) {
    if (error instanceof IRegexpSyntaxError) {
      return { valid: false, error: error.message, position: error.position };
    }
    throw error;
  }
}

/**
 * Returns whether a pattern is a valid I-Regexp (RFC 9485) that dynz accepts.
 *
 * @example
 * isIRegexp("[0-9]{5}"); // true
 * isIRegexp("\\d{5}"); // false: \d is not part of I-Regexp
 */
export function isIRegexp(pattern: string): boolean {
  return parseIRegexp(pattern).valid;
}

/**
 * Checks that a pattern is a valid I-Regexp (RFC 9485) that dynz accepts.
 *
 * @returns The ECMAScript translation, to run with the `u` flag.
 * @throws If the pattern is not a valid I-Regexp.
 */
export function assertIRegexp(pattern: string): string {
  const result = parseIRegexp(pattern);
  if (!result.valid) {
    throw new Error(`Invalid I-Regexp pattern "${pattern}": ${result.error} at position ${result.position}`);
  }
  return result.ecmaScript;
}

/**
 * Compiles an I-Regexp (RFC 9485) to a JavaScript `RegExp` that matches the whole value.
 *
 * @throws If the pattern is not a valid I-Regexp.
 */
export function compileIRegexp(pattern: string): RegExp {
  return new RegExp(assertIRegexp(pattern), "u");
}
