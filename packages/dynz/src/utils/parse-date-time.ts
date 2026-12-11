/**
 * An RFC 3339 `full-date` (`2024-03-01`), optionally followed by a time with seconds and an offset
 * (`T12:00:00Z`, `T13:00:00.250+01:00`). `T` and `Z` may be lowercase. A date-time without an offset
 * doesn't match: its instant would depend on the time zone of the machine that reads it.
 */
const RFC_3339 =
  /^(\d{4})-(\d{2})-(\d{2})(?:[Tt](\d{2}):(\d{2}):(\d{2})(?:\.(\d+))?(?:([Zz])|([+-])(\d{2}):(\d{2})))?$/;

const MINUTE_MS = 60_000;

const isLeapYear = (year: number): boolean => (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;

const daysInMonth = (year: number, month: number): number => {
  if (month === 2) {
    return isLeapYear(year) ? 29 : 28;
  }
  return [4, 6, 9, 11].includes(month) ? 30 : 31;
};

const inRange = (value: number, min: number, max: number): boolean => value >= min && value <= max;

/**
 * Parses an RFC 3339 date or date-time string into a `Date`.
 *
 * Accepted:
 * - a date only, `2024-03-01`, meaning midnight UTC;
 * - a date-time with seconds and an explicit offset, `2024-03-01T12:00:00Z` or `2024-03-01T13:00:00+01:00`.
 *   Fractional seconds are kept to the millisecond; further digits are dropped.
 *
 * Returns `undefined` for anything else: other formats (`03/01/2024`), a date-time without an offset
 * (`2024-03-01T12:00`), and days or times that don't exist (`2023-02-31`, `T24:00:00Z`, a leap second
 * `T23:59:60Z`). The `Date` is built from the parts in UTC, never with `new Date(string)`, so the
 * result is the same in every runtime and time zone.
 *
 * @category Helper
 */
export function parseDateTime(value: string): Date | undefined {
  const match = RFC_3339.exec(value);
  if (!match) {
    return undefined;
  }

  const [
    ,
    year,
    month,
    day,
    hours = "0",
    minutes = "0",
    seconds = "0",
    fraction = "",
    ,
    sign,
    offsetH = "0",
    offsetM = "0",
  ] = match;
  const [y, mo, d, h, mi, s, oh, om] = [year, month, day, hours, minutes, seconds, offsetH, offsetM].map(Number);

  const valid =
    inRange(mo, 1, 12) &&
    inRange(d, 1, daysInMonth(y, mo)) &&
    inRange(h, 0, 23) &&
    inRange(mi, 0, 59) &&
    inRange(s, 0, 59) &&
    inRange(oh, 0, 23) &&
    inRange(om, 0, 59);
  if (!valid) {
    return undefined;
  }

  const ms = Number(fraction.slice(0, 3).padEnd(3, "0"));
  const offsetMs = (sign === "-" ? -1 : 1) * (oh * 60 + om) * MINUTE_MS;

  // setUTCFullYear, unlike Date.UTC, doesn't map the years 0-99 to 1900-1999.
  const date = new Date(0);
  date.setUTCFullYear(y, mo - 1, d);
  date.setUTCHours(h, mi, s, ms);
  return new Date(date.getTime() - offsetMs);
}
