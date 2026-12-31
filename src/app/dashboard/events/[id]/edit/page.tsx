import { notFound, redirect } from "next/navigation";
import { EditEvent } from "@/components/edit-event";
import { canEdit } from "@/lib/event-policy";
import { requireUser } from "@/server/auth";
import { findManagedEvent, policyView } from "@/server/events";

export const metadata = { title: "Edit event" };

export default async function MemberEditEventPage({
  params,
}: PageProps<"/dashboard/events/[id]/edit">) {
  const { id } = await params;
  const user = await requireUser(`/dashboard/events/${id}/edit`);
  const event = await findManagedEvent(user, id);
  if (!event) notFound();
  if (!canEdit(user, policyView(event), new Date())) {
    redirect(`/dashboard/events/${id}`);
  }
  return <EditEvent event={event} role={user.role} />;
}
