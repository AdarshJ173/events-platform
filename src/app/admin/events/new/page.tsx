import { NewEvent } from "@/components/edit-event";
import { requireAdmin } from "@/server/auth";

export const metadata = { title: "New event" };

export default async function AdminNewEventPage() {
  await requireAdmin("/admin/events/new");
  return <NewEvent role="admin" />;
}
