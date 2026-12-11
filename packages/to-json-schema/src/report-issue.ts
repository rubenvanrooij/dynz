import type { ConversionContext } from "./types";

/**
 * Reports an unsupported or unresolvable conversion according to the
 * configured error mode: throws, warns via `console.warn`, or is a no-op.
 * The message is prefixed with the path of the schema node it's about.
 */
export function reportIssue(context: ConversionContext, message: string): void {
  const located = `${context.path}: ${message}`;

  if (context.errorMode === "throw") {
    throw new Error(located);
  }

  if (context.errorMode === "warn") {
    console.warn(`[@dynz/to-json-schema] ${located}`);
  }
}
