import type { Role } from "@/lib/event-policy";
import { utcToZonedInput } from "@/lib/time";
import type { ManagedEvent } from "@/server/events";
import { listKnownCities } from "@/server/queries";
import { EventForm } from "./event-form";

export async function NewEvent({ role }: { role: Role }) {
  return (
    <div className="shell pt-8 pb-20">
      <h1 className="display mb-8 text-4xl sm:text-5xl">
        {role === "admin" ? "New event" : "Submit an event"}
      </h1>
      <EventForm role={role} cities={await listKnownCities()} />
    </div>
  );
}

export async function EditEvent({
  event,
  role,
}: {
  event: ManagedEvent;
  role: Role;
}) {
  const { timezone } = event;
  return (
    <div className="shell pt-8 pb-20">
      <h1 className="display mb-8 text-4xl sm:text-5xl">Edit event</h1>
      {role === "member" && event.status === "published" && (
        <p className="mb-8 max-w-prose bg-sheet p-4 font-medium">
          Saving changes sends this event back to review. It leaves the public
          page until an admin approves it again. Registrations are kept.
        </p>
      )}
      <EventForm
        role={role}
        cities={await listKnownCities()}
        event={{
          id: event.id,
          version: event.version,
          status: event.status,
          bannerKey: event.bannerKey,
          thumbnailKey: event.thumbnailKey,
          text: {
            title: event.title,
            summary: event.summary,
            description: event.description,
            type: event.type,
            city: event.city,
            venue: event.venue,
            timezone,
            startsAt: utcToZonedInput(event.startsAt, timezone),
            endsAt: utcToZonedInput(event.endsAt, timezone),
            capacity: event.capacity?.toString() ?? "",
          },
        }}
      />
    </div>
  );
}
