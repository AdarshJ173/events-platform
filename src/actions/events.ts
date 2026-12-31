"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { FormState } from "@/lib/form-state";
import type { NoticeCode } from "@/lib/notices";
import { eventSchema, formText, rejectionSchema } from "@/lib/validation";
import { getCurrentUser, homeFor } from "@/server/auth";
import { changeStatus, createEvent, updateEvent } from "@/server/events";
import { failureState, invalidState } from "@/server/form-errors";

// Not a redirect: that would throw away everything typed into the form.
const SIGNED_OUT: FormState = {
  message:
    "You have been signed out. Sign in again in another tab, then retry here.",
};

const versionSchema = z.coerce.number().int().positive();

/**
 * A file input left empty still submits a zero-byte file. Its name is not
 * reliable: by the time it gets here an empty one can read "undefined".
 */
const upload = (formData: FormData, name: string): File | null => {
  const value = formData.get(name);
  return value instanceof File && value.size > 0 ? value : null;
};

export async function saveEvent(
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  const user = await getCurrentUser();
  const values = formText(formData);
  if (!user) return { ...SIGNED_OUT, values };

  const parsed = eventSchema.safeParse(values);
  if (!parsed.success) return invalidState(parsed.error, values);

  const uploads = {
    banner: upload(formData, "banner"),
    thumbnail: upload(formData, "thumbnail"),
  };
  const options = { submit: values.intent === "submit" };

  let saved;
  try {
    if (!values.id) {
      saved = await createEvent(user, parsed.data, uploads, options);
    } else {
      const version = versionSchema.safeParse(values.version);
      if (!version.success) return { message: "Reload the page and try again." };
      saved = await updateEvent(
        user,
        values.id,
        version.data,
        parsed.data,
        uploads,
        options,
      );
    }
  } catch (error) {
    return failureState(error, values);
  }

  revalidatePath("/", "layout");
  const notices = {
    draft: "saved",
    pending_review: user.role === "admin" ? "saved" : "submitted",
    published: "published",
    rejected: "saved",
  } as const satisfies Record<typeof saved.status, NoticeCode>;
  redirect(
    `${homeFor(user)}/events/${saved.id}?notice=${notices[saved.status]}`,
  );
}

const actionSchema = z.object({
  id: z.string().min(1),
  version: versionSchema,
  action: z.enum([
    "submit",
    "withdraw",
    "publish",
    "unpublish",
    "approve",
    "reject",
  ]),
});

const ACTION_NOTICES = {
  submit: "submitted",
  withdraw: "withdrawn",
  publish: "published",
  unpublish: "unpublished",
  approve: "approved",
  reject: "rejected",
} as const satisfies Record<string, NoticeCode>;

export async function changeEventStatus(
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user) return SIGNED_OUT;

  const values = formText(formData);
  const parsed = actionSchema.safeParse(values);
  if (!parsed.success) return { message: "Reload the page and try again." };
  const { id, version, action } = parsed.data;

  let reason: string | undefined;
  if (action === "reject") {
    const rejection = rejectionSchema.safeParse(values);
    if (!rejection.success) return invalidState(rejection.error, values);
    reason = rejection.data.reason;
  }

  try {
    await changeStatus(user, id, version, action, { reason });
  } catch (error) {
    return failureState(error, values);
  }
  revalidatePath("/", "layout");
  redirect(`${homeFor(user)}/events/${id}?notice=${ACTION_NOTICES[action]}`);
}
