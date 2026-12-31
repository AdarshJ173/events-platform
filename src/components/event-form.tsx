"use client";

import Link from "next/link";
import { saveEvent } from "@/actions/events";
import type { EventStatus, Role } from "@/lib/event-policy";
import { DEFAULT_TIMEZONE, TIMEZONES } from "@/lib/time";
import {
  checkImageFile,
  eventSchema,
  EVENT_TYPE_LABELS,
  EVENT_TYPES,
  formText,
  toFieldErrors,
  type FieldErrors,
} from "@/lib/validation";
import { FormMessage, SelectField, TextArea, TextField } from "./fields";
import { ImageField } from "./image-field";
import { useValidatedForm } from "./use-validated-form";

export type EventFormValues = {
  id: string;
  version: number;
  status: EventStatus;
  bannerKey: string;
  thumbnailKey: string;
  text: Record<string, string>;
};

type Button = { intent: "submit" | "save"; label: string };

function buttonsFor(role: Role, status: EventStatus): Button[] {
  const submit: Button = {
    intent: "submit",
    label: role === "admin" ? "Publish" : "Submit for review",
  };
  if (status === "draft" || (status === "rejected" && role === "member")) {
    return [submit, { intent: "save", label: "Save draft" }];
  }
  return [{ intent: "save", label: "Save changes" }];
}

export function EventForm({
  role,
  cities,
  event,
}: {
  role: Role;
  cities: string[];
  event?: EventFormValues;
}) {
  const validate = (data: FormData): FieldErrors => {
    const result = eventSchema.safeParse(formText(data));
    const errors = result.success ? {} : toFieldErrors(result.error);
    for (const kind of ["banner", "thumbnail"] as const) {
      const file = data.get(kind);
      if (file instanceof File && file.name) {
        const problem = checkImageFile(kind, file);
        if (problem) errors[kind] = problem;
      } else if (!event) {
        errors[kind] = `Add a ${kind} image.`;
      }
    }
    return errors;
  };

  const { state, pending, errors, message, formProps } = useValidatedForm(
    saveEvent,
    validate,
  );
  const value = (name: string) =>
    state.values?.[name] ?? event?.text[name] ?? "";
  const buttons = buttonsFor(role, event?.status ?? "draft");
  const home = role === "admin" ? "/admin" : "/dashboard";

  return (
    <form
      {...formProps}
      className="grid items-start gap-x-12 gap-y-8 lg:grid-cols-[1fr_20rem]"
    >
      {event && (
        <>
          <input type="hidden" name="id" value={event.id} />
          <input type="hidden" name="version" value={event.version} />
        </>
      )}
      <div className="space-y-6">
        <TextField
          name="title"
          label="Title"
          required
          maxLength={100}
          defaultValue={value("title")}
          error={errors.title}
        />
        <TextField
          name="summary"
          label="Summary"
          required
          maxLength={180}
          hint="One sentence for the events list."
          defaultValue={value("summary")}
          error={errors.summary}
        />
        <TextArea
          name="description"
          label="Description"
          required
          rows={9}
          maxLength={5000}
          hint="What people will do, who it is for and what to bring. Plain text; line breaks are kept."
          defaultValue={value("description")}
          error={errors.description}
        />
        <div className="grid gap-6 sm:grid-cols-2">
          <SelectField
            name="type"
            label="Type"
            required
            defaultValue={value("type")}
            error={errors.type}
          >
            <option value="" disabled>
              Choose a type
            </option>
            {EVENT_TYPES.map((type) => (
              <option key={type} value={type}>
                {EVENT_TYPE_LABELS[type]}
              </option>
            ))}
          </SelectField>
          <TextField
            name="capacity"
            label="Capacity (optional)"
            inputMode="numeric"
            hint="Leave empty for no limit."
            defaultValue={value("capacity")}
            error={errors.capacity}
          />
          <TextField
            name="city"
            label="City"
            required
            list="known-cities"
            maxLength={60}
            hint="Use Online for remote events."
            defaultValue={value("city")}
            error={errors.city}
          />
          <datalist id="known-cities">
            {[...new Set([...cities, "Online"])].map((city) => (
              <option key={city} value={city} />
            ))}
          </datalist>
          <TextField
            name="venue"
            label="Venue"
            required
            maxLength={160}
            hint="Street address, or the platform for remote events."
            defaultValue={value("venue")}
            error={errors.venue}
          />
          <TextField
            name="startsAt"
            label="Starts"
            type="datetime-local"
            required
            defaultValue={value("startsAt")}
            error={errors.startsAt}
          />
          <TextField
            name="endsAt"
            label="Ends"
            type="datetime-local"
            required
            defaultValue={value("endsAt")}
            error={errors.endsAt}
          />
          <SelectField
            name="timezone"
            label="Time zone"
            required
            hint="The start and end times above are in this zone."
            defaultValue={value("timezone") || DEFAULT_TIMEZONE}
            error={errors.timezone}
          >
            {TIMEZONES.map((zone) => (
              <option key={zone.value} value={zone.value}>
                {zone.label}
              </option>
            ))}
          </SelectField>
        </div>
      </div>

      <div className="space-y-8">
        <ImageField
          kind="banner"
          currentKey={event?.bannerKey}
          error={errors.banner}
        />
        <ImageField
          kind="thumbnail"
          currentKey={event?.thumbnailKey}
          error={errors.thumbnail}
        />
      </div>

      <div className="space-y-4 border-t-2 border-ink pt-6 lg:col-span-2">
        <FormMessage>{message}</FormMessage>
        <div className="flex flex-wrap items-center gap-3">
          {buttons.map((button, index) => (
            <button
              key={button.intent}
              name="intent"
              value={button.intent}
              disabled={pending}
              className={index === 0 ? "btn" : "btn btn-plain"}
            >
              {button.label}
            </button>
          ))}
          <Link
            href={event ? `${home}/events/${event.id}` : home}
            className="link px-3 py-2"
          >
            Cancel
          </Link>
          {pending && <span role="status">Saving…</span>}
        </div>
      </div>
    </form>
  );
}
