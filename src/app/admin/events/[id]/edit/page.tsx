import { notFound, redirect } from "next/navigation";
import { EditEvent } from "@/components/edit-event";
import { canEdit } from "@/lib/event-policy";
import { requireAdmin } from "@/server/auth";
import { findManagedEvent, policyView } from "@/server/events";

export const metadata = { title: "Edit event" };

export default async function AdminEditEventPage({
  params,
}: PageProps<"/admin/events/[id]/edit">) {
  const { id } = await params;
  const user = await requireAdmin(`/admin/events/${id}/edit`);
  const event = await findManagedEvent(user, id);
  if (!event) notFound();
  if (!canEdit(user, policyView(event), new Date())) {
    redirect(`/admin/events/${id}`);
  }
  return <EditEvent event={event} role={user.role} />;
}
