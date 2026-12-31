import Link from "next/link";
import { redirect } from "next/navigation";
import { EventTable } from "@/components/event-table";
import { Pagination } from "@/components/pagination";
import { parsePage } from "@/lib/filters";
import { requireUser } from "@/server/auth";
import { listOwnEvents } from "@/server/queries";

export const metadata = { title: "My events" };

export default async function DashboardPage({
  searchParams,
}: PageProps<"/dashboard">) {
  const user = await requireUser("/dashboard");
  if (user.role === "admin") redirect("/admin");
  const { events, page, pages } = await listOwnEvents(
    user.id,
    parsePage((await searchParams).page),
  );
  return (
    <div className="shell pt-8 pb-20">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <h1 className="display text-4xl sm:text-5xl">My events</h1>
        <Link href="/dashboard/events/new" className="btn">
          Submit an event
        </Link>
      </div>
      {events.length > 0 ? (
        <EventTable
          events={events}
          basePath="/dashboard/events"
          now={new Date()}
        />
      ) : (
        <p className="border-t-4 border-ink py-10 text-lg">
          You have not submitted any events yet.
        </p>
      )}
      <Pagination
        page={page}
        pages={pages}
        hrefFor={(target) => `/dashboard?page=${target}`}
      />
    </div>
  );
}
