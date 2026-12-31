import { notFound } from "next/navigation";
import { ManageEvent } from "@/components/manage-event";
import { requireAdmin } from "@/server/auth";
import { findManagedEvent } from "@/server/events";

export const metadata = { title: "Manage event" };

export default async function AdminEventPage({
  params,
  searchParams,
}: PageProps<"/admin/events/[id]">) {
  const { id } = await params;
  const user = await requireAdmin(`/admin/events/${id}`);
  const event = await findManagedEvent(user, id);
  if (!event) notFound();
  return (
    <ManageEvent event={event} actor={user} searchParams={await searchParams} />
  );
}
