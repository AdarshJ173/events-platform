"use client";

import Link from "next/link";
import { login, signup } from "@/actions/auth";
import {
  formText,
  loginSchema,
  signupSchema,
  toFieldErrors,
} from "@/lib/validation";
import { FormMessage, TextField } from "./fields";
import { useValidatedForm } from "./use-validated-form";

export function AuthForm({
  mode,
  next,
}: {
  mode: "login" | "signup";
  next: string | null;
}) {
  const isSignup = mode === "signup";
  const { state, pending, errors, message, formProps } = useValidatedForm(
    isSignup ? signup : login,
    (data) => {
      const result = (isSignup ? signupSchema : loginSchema).safeParse(
        formText(data),
      );
      return result.success ? {} : toFieldErrors(result.error);
    },
  );
  const query = next ? `?next=${encodeURIComponent(next)}` : "";

  return (
    <form {...formProps} className="mt-8 max-w-md space-y-5">
      <FormMessage>{message}</FormMessage>
      {next && <input type="hidden" name="next" value={next} />}
      {isSignup && (
        <TextField
          name="name"
          label="Name"
          required
          autoComplete="name"
          hint="Shown as the organiser on events you publish."
          defaultValue={state.values?.name}
          error={errors.name}
        />
      )}
      <TextField
        name="email"
        label="Email"
        type="email"
        required
        autoComplete="email"
        defaultValue={state.values?.email}
        error={errors.email}
      />
      <TextField
        name="password"
        label="Password"
        type="password"
        required
        autoComplete={isSignup ? "new-password" : "current-password"}
        hint={isSignup ? "At least 10 characters." : undefined}
        error={errors.password}
      />
      <button className="btn w-full" disabled={pending}>
        {isSignup ? "Create account" : "Sign in"}
      </button>
      <p>
        {isSignup ? "Already have an account? " : "New here? "}
        <Link href={`${isSignup ? "/login" : "/signup"}${query}`} className="link">
          {isSignup ? "Sign in" : "Create an account"}
        </Link>
      </p>
    </form>
  );
}
