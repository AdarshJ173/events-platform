import type { FieldErrors } from "@/lib/validation";

export type AppErrorCode =
  | "not_found"
  | "forbidden"
  | "conflict"
  | "invalid"
  | "closed"
  | "full"
  | "duplicate";

/** An expected failure whose message is safe to show to the user. */
export class AppError extends Error {
  constructor(
    readonly code: AppErrorCode,
    message: string,
    readonly fieldErrors: FieldErrors = {},
  ) {
    super(message);
    this.name = "AppError";
  }
}
