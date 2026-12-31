"use client";

import { useEffect, useRef } from "react";
import { register } from "@/actions/registration";
import { formText, registrationSchema, toFieldErrors } from "@/lib/validation";
import { FormMessage, TextField } from "./fields";
import { useValidatedForm } from "./use-validated-form";

export type Availability = "open" | "full" | "started" | "ended";

const CLOSED: Record<Exclude<Availability, "open">, [string, string]> = {
  full: ["This event is full", "Every seat has been taken."],
  started: ["Registration has closed", "This event has already started."],
  ended: ["This event has ended", "Registration is closed."],
};

const validate = (data: FormData) => {
  const result = registrationSchema.safeParse(formText(data));
  return result.success ? {} : toFieldErrors(result.error);
};

export function RegistrationPanel({
  slug,
  availability,
  seatsLeft,
}: {
  slug: string;
  availability: Availability;
  seatsLeft: number | null;
}) {
  const { state, pending, errors, message, formProps } = useValidatedForm(
    register,
    validate,
  );
  const doneRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (state.ok) doneRef.current?.focus();
  }, [state.ok]);

  // Before availability: taking the last seat also marks the event as full.
  if (state.ok) {
    return (
      <div role="status">
        <h2
          ref={doneRef}
          tabIndex={-1}
          className="text-2xl font-bold outline-none"
        >
          You are registered
        </h2>
        <p className="mt-2 break-words">
          Your seat is booked under {state.values?.email}.
        </p>
      </div>
    );
  }

  if (availability !== "open") {
    const [title, text] = CLOSED[availability];
    return (
      <div>
        <h2 className="text-2xl font-bold">{title}</h2>
        <p className="mt-2">{text}</p>
      </div>
    );
  }

  return (
    <form {...formProps} aria-labelledby="register-title" className="space-y-4">
      <div>
        <h2 id="register-title" className="text-2xl font-bold">
          Register
        </h2>
        {seatsLeft !== null && (
          <p className="mt-1">
            {seatsLeft} {seatsLeft === 1 ? "seat" : "seats"} left
          </p>
        )}
      </div>
      <input type="hidden" name="slug" value={slug} />
      <FormMessage>{message}</FormMessage>
      <TextField
        name="name"
        label="Name"
        required
        autoComplete="name"
        defaultValue={state.values?.name}
        error={errors.name}
      />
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
        name="phone"
        label="Phone"
        type="tel"
        required
        autoComplete="tel"
        defaultValue={state.values?.phone}
        error={errors.phone}
      />
      <button className="btn w-full" disabled={pending}>
        {pending ? "Registering…" : "Register"}
      </button>
    </form>
  );
}
