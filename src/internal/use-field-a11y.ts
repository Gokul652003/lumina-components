import { useId } from "react";
import type { AriaAttributes } from "react";

interface FieldA11yOptions extends Pick<AriaAttributes, "aria-describedby" | "aria-invalid"> {
  id?: string;
  error?: string;
  helperText?: string;
}

/**
 * Connects a form field to its label and its error or helper text.
 * Spread `fieldProps` after the consumer's props: it already includes their
 * `id`, `aria-describedby` and `aria-invalid`.
 */
export function useFieldA11y({
  id,
  error,
  helperText,
  "aria-describedby": describedBy,
  "aria-invalid": invalid,
}: FieldA11yOptions) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  const messageId = `${fieldId}-message`;

  return {
    fieldId,
    messageId,
    fieldProps: {
      id: fieldId,
      "aria-invalid": error ? true : invalid,
      "aria-describedby":
        [describedBy, (error || helperText) && messageId].filter(Boolean).join(" ") || undefined,
    },
  };
}
