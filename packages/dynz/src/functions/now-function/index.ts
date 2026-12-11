export const nowFunctionType = "now";

export type NowFunction = {
  type: typeof nowFunctionType;
};

/**
 * Creates a transformer that evaluates to the current time: `validate`'s `now` option, or the
 * clock when `validate` started. Every `now()` in one `validate` call is the same moment.
 *
 * It is the instant, not the start of the day. Use `startOf(now(), "day")` for today at
 * 00:00 UTC.
 *
 * Outside `validate`, `now()` is the `now` given to the helper that resolves it (`isIncluded`,
 * `getOptions`, `getIncludedPaths`, …), or the clock each time it is resolved. A form built
 * with `useDynzForm` passes its `schemaOptions.now`, so its conditions agree with its validation.
 *
 * @category Transformer
 * @returns A Transformer that evaluates to a date
 *
 * @example
 * // A birth date can't be in the future
 * object({ birthDate: date().max(now(), "inFuture") })
 *
 * @example
 * // A delivery date at least two days from now
 * object({ deliveryDate: date().min(dateAdd(now(), 2, "day")) })
 *
 * @see {@link age} - Whole years from a date to `now`
 * @see {@link startOf} - The start of a day, month or year
 */
export function now(): NowFunction {
  return { type: nowFunctionType };
}

/** A copy of `current`, so a caller can't change the moment other rules see. */
export function nowFunction(current: Date = new Date()): Date {
  return new Date(current.getTime());
}
