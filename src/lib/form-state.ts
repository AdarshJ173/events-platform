import type { FieldErrors } from "./validation";

export type FormState = {
  ok?: boolean;
  message?: string;
  fieldErrors?: FieldErrors;
  /** Echoed back so the form keeps its text when JavaScript is off. */
  values?: Record<string, string>;
};
