"use server";

import { revalidatePath } from "next/cache";
import type { FormState } from "@/lib/form-state";
import { formText, registrationSchema } from "@/lib/validation";
import { failureState, invalidState } from "@/server/form-errors";
import { registerForEvent } from "@/server/registrations";

export async function register(
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  const values = formText(formData);
  const parsed = registrationSchema.safeParse(values);
  if (!parsed.success) return invalidState(parsed.error, values);
  try {
    await registerForEvent(values.slug ?? "", parsed.data);
    return { ok: true, values: { email: parsed.data.email } };
  } catch (error) {
    return failureState(error, values);
  } finally {
    // Seats, or whether registration is open, may have changed either way.
    revalidatePath("/events", "layout");
  }
}
