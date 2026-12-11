// space, \t, \n, \v, \f, \r
const ASCII_WHITESPACE = new Set([0x20, 0x09, 0x0a, 0x0b, 0x0c, 0x0d]);

/**
 * Strips leading and trailing ASCII whitespace: space, tab (`\t`), line feed (`\n`), vertical tab
 * (`\v`), form feed (`\f`) and carriage return (`\r`). Other Unicode spaces such as the no-break
 * space (U+00A0) are kept, so every runtime can reproduce the result exactly.
 *
 * An index scan rather than a regex: `/[ \t…]+$/` backtracks quadratically on a long run of
 * whitespace that is not at the end (seconds for 50k spaces), and form values are untrusted input.
 */
export function trimAsciiWhitespace(str: string): string {
  let start = 0;
  let end = str.length;

  while (start < end && ASCII_WHITESPACE.has(str.charCodeAt(start))) {
    start++;
  }

  while (end > start && ASCII_WHITESPACE.has(str.charCodeAt(end - 1))) {
    end--;
  }

  return str.slice(start, end);
}

/**
 * Whether a string is blank: empty, or only the whitespace that {@link trimAsciiWhitespace} strips.
 */
export function isBlank(str: string): boolean {
  return trimAsciiWhitespace(str) === "";
}
