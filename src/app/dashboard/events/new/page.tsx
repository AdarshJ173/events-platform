import { redirect } from "next/navigation";
import { NewEvent } from "@/components/edit-event";
import { requireUser } from "@/server/auth";

export const metadata = { title: "Submit an event" };

export default async function MemberNewEventPage() {
  const user = await requireUser("/dashboard/events/new");
  if (user.role === "admin") redirect("/admin/events/new");
  return <NewEvent role="member" />;
}
