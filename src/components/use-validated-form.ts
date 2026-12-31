"use client";

import {
  startTransition,
  useActionState,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import type { FormState } from "@/lib/form-state";
import type { FieldErrors } from "@/lib/validation";

type Action = (state: FormState, data: FormData) => Promise<FormState>;

/**
 * Validates in the browser, then calls the server action. Submitting by hand
 * instead of through `action` stops React from clearing the form (and chosen
 * files) when the server finds a problem. Without JavaScript the plain
 * `action` still works.
 *
 * Pass the action itself, never `action.bind(...)`: a new bound action on each
 * render makes React retry forever while answering a post without JavaScript,
 * which blocks the whole server. Send ids as hidden fields instead.
 */
export function useValidatedForm(
  action: Action,
  validate: (data: FormData) => FieldErrors,
) {
  const [state, formAction, pending] = useActionState(action, {});
  const [clientErrors, setClientErrors] = useState<FieldErrors | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  const errors = clientErrors ?? state.fieldErrors ?? {};

  useEffect(() => {
    formRef.current
      ?.querySelector<HTMLElement>('[aria-invalid="true"]')
      ?.focus();
  }, [state, clientErrors]);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const submitter = (event.nativeEvent as SubmitEvent).submitter;
    const data = new FormData(event.currentTarget, submitter);
    const found = validate(data);
    if (Object.keys(found).length > 0) {
      setClientErrors(found);
      return;
    }
    setClientErrors(null);
    startTransition(() => formAction(data));
  }

  return {
    state,
    pending,
    errors,
    message: clientErrors ? "Check the highlighted fields." : state.message,
    formProps: { ref: formRef, action: formAction, onSubmit, noValidate: true },
  };
}
