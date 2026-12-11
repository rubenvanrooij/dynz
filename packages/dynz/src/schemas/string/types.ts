import type { Rule } from "../../rules";

import type { BaseSchema, PrivateSchema, SchemaType } from "../../types";

export type StringSchema = BaseSchema<string, typeof SchemaType.STRING, Rule[]> &
  PrivateSchema & {
    coerce?: boolean | undefined;
    /**
     * Strip leading and trailing ASCII whitespace (space, `\t`, `\n`, `\v`, `\f`, `\r`) before the
     * rules run. The trimmed value is what `ref()` sees and what ends up in the validated output.
     */
    trim?: boolean | undefined;
    /**
     * Treat an empty or whitespace-only string as no value, so `default` and `required` apply.
     * Overrides `ValidateOptions.blankAsAbsent` for this field.
     */
    blankAsAbsent?: boolean | undefined;
  };
