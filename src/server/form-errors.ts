import "server-only";
import type { FormState } from "@/lib/form-state";
import { toFieldErrors } from "@/lib/validation";
import type { ZodError } from "zod";
import { AppError } from "./errors";

export const CHECK_FIELDS = "Check the highlighted fields.";

export const invalidState = (
  error: ZodError,
  values?: Record<string, string>,
): FormState => ({
  message: CHECK_FIELDS,
  fieldErrors: toFieldErrors(error),
  values,
});

/** Expected failures become form messages. Anything else is a bug and is rethrown. */
export function failureState(
  error: unknown,
  values?: Record<string, string>,
): FormState {
  if (!(error instanceof AppError)) throw error;
  return { message: error.message, fieldErrors: error.fieldErrors, values };
}
