"use client";

import { changeEventStatus } from "@/actions/events";
import type { EventAction } from "@/lib/event-policy";
import { rejectionSchema, toFieldErrors } from "@/lib/validation";
import { FormMessage, TextArea } from "./fields";
import { useValidatedForm } from "./use-validated-form";

const LABELS: Record<EventAction, string> = {
  submit: "Submit for review",
  withdraw: "Withdraw from review",
  publish: "Publish",
  unpublish: "Unpublish",
  approve: "Approve and publish",
  reject: "Reject",
};

type Target = { id: string; version: number };

function HiddenFields({ id, version, action }: Target & { action: EventAction }) {
  return (
    <>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="version" value={version} />
      <input type="hidden" name="action" value={action} />
    </>
  );
}

const noFields = () => ({});

function ActionButton({ action, ...target }: Target & { action: EventAction }) {
  const { pending, message, formProps } = useValidatedForm(
    changeEventStatus,
    noFields,
  );
  const primary = ["submit", "publish", "approve"].includes(action);
  return (
    <form {...formProps} className="space-y-3">
      <HiddenFields {...target} action={action} />
      <button
        disabled={pending}
        className={primary ? "btn w-full" : "btn btn-plain w-full"}
      >
        {LABELS[action]}
      </button>
      <FormMessage>{message}</FormMessage>
    </form>
  );
}

const validateReason = (data: FormData) => {
  const result = rejectionSchema.safeParse({ reason: data.get("reason") });
  return result.success ? {} : toFieldErrors(result.error);
};

function RejectForm({ takedown, ...target }: Target & { takedown: boolean }) {
  const { state, pending, errors, message, formProps } = useValidatedForm(
    changeEventStatus,
    validateReason,
  );
  return (
    <details open={Boolean(message) || undefined}>
      <summary className="btn btn-plain w-full list-none">
        {takedown ? "Take down…" : "Reject…"}
      </summary>
      <form {...formProps} className="mt-4 space-y-3">
        <HiddenFields {...target} action="reject" />
        <FormMessage>{message}</FormMessage>
        <TextArea
          name="reason"
          label="Reason"
          rows={4}
          required
          maxLength={500}
          hint="The member sees this."
          defaultValue={state.values?.reason}
          error={errors.reason}
        />
        <button className="btn w-full" disabled={pending}>
          {takedown ? "Take down" : "Reject event"}
        </button>
      </form>
    </details>
  );
}

export function StatusActions({
  actions,
  takedown,
  ...target
}: Target & { actions: EventAction[]; takedown: boolean }) {
  return (
    <div className="space-y-3">
      {actions.map((action) =>
        action === "reject" ? (
          <RejectForm key={action} {...target} takedown={takedown} />
        ) : (
          <ActionButton key={action} {...target} action={action} />
        ),
      )}
    </div>
  );
}
