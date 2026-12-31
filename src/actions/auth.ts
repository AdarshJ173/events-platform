"use server";

import { redirect } from "next/navigation";
import { safeNextPath } from "@/lib/filters";
import type { FormState } from "@/lib/form-state";
import { formText, loginSchema, signupSchema } from "@/lib/validation";
import { endSession, homeFor, startSession } from "@/server/auth";
import { db, isUniqueViolation } from "@/server/db";
import { invalidState } from "@/server/form-errors";
import { loginThrottle } from "@/server/login-throttle";
import { hashPassword, verifyPassword } from "@/server/password";

const withoutPassword = (values: Record<string, string>) => {
  const rest = { ...values };
  delete rest.password;
  return rest;
};

export async function login(
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  const text = formText(formData);
  const values = withoutPassword(text);
  const parsed = loginSchema.safeParse(text);
  if (!parsed.success) return invalidState(parsed.error, values);

  const { email, password } = parsed.data;
  if (loginThrottle.isBlocked(email)) {
    return {
      message: "Too many failed attempts. Try again in 15 minutes.",
      values,
    };
  }
  const user = await db.user.findUnique({ where: { email } });
  if (!(await verifyPassword(password, user?.passwordHash)) || !user) {
    loginThrottle.recordFailure(email);
    return { message: "Email or password is incorrect.", values };
  }
  loginThrottle.clear(email);
  await startSession(user.id);

  const next = safeNextPath(text.next);
  const allowed = next && (user.role === "admin" || !next.startsWith("/admin"));
  redirect(allowed ? next : homeFor(user));
}

export async function signup(
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  const text = formText(formData);
  const values = withoutPassword(text);
  const parsed = signupSchema.safeParse(text);
  if (!parsed.success) return invalidState(parsed.error, values);

  const { name, email, password } = parsed.data;
  let userId: string;
  try {
    // The role is never read from the form: everyone who signs up is a member.
    const user = await db.user.create({
      data: {
        name,
        email,
        passwordHash: await hashPassword(password),
        role: "member",
      },
    });
    userId = user.id;
  } catch (error) {
    if (!isUniqueViolation(error)) throw error;
    return {
      message: "Check the highlighted fields.",
      fieldErrors: { email: "An account with this email already exists." },
      values,
    };
  }
  await startSession(userId);

  const next = safeNextPath(text.next);
  redirect(next && !next.startsWith("/admin") ? next : "/dashboard");
}

export async function logout(): Promise<void> {
  await endSession();
  redirect("/events");
}
