import Link from "next/link";
import { EventTable } from "@/components/event-table";
import { Pagination } from "@/components/pagination";
import {
  EVENT_STATUSES,
  STATUS_LABELS,
  type EventStatus,
} from "@/lib/event-policy";
import { parsePage } from "@/lib/filters";
import { requireAdmin } from "@/server/auth";
import { listAdminEvents } from "@/server/queries";

export const metadata = { title: "Admin" };

const adminHref = (status: EventStatus | null, page = 1) => {
  const params = new URLSearchParams();
  if (status) params.set("status", status);
  if (page > 1) params.set("page", String(page));
  return params.size > 0 ? `/admin?${params}` : "/admin";
};

export default async function AdminPage({ searchParams }: PageProps<"/admin">) {
  await requireAdmin("/admin");
  const params = await searchParams;
  const status = EVENT_STATUSES.find((s) => s === params.status) ?? null;
  const { events, page, pages, counts } = await listAdminEvents(
    status,
    parsePage(params.page),
  );
  const all = Object.values(counts).reduce((sum, count) => sum + count, 0);
  const waiting = counts.pending_review;

  const tab = (value: EventStatus | null, label: string, count: number) => (
    <Link
      key={label}
      href={adminHref(value)}
      aria-current={status === value ? "page" : undefined}
      className={`flex min-h-11 items-center border-2 border-ink px-3 font-semibold ${
        status === value ? "bg-ink text-white" : "hover:bg-sheet-tint"
      }`}
    >
      {label} ({count})
    </Link>
  );

  return (
    <div className="shell pt-8 pb-20">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="display text-4xl sm:text-5xl">Events</h1>
        <Link href="/admin/events/new" className="btn">
          New event
        </Link>
      </div>
      {waiting > 0 && status !== "pending_review" && (
        <p className="mt-6 bg-sheet px-4 py-3 font-medium">
          {waiting === 1
            ? "1 event is waiting for review. "
            : `${waiting} events are waiting for review. `}
          <Link href={adminHref("pending_review")} className="link">
            Review now
          </Link>
        </p>
      )}
      <nav aria-label="Status" className="mt-8 mb-6 flex flex-wrap gap-2">
        {tab(null, "All", all)}
        {EVENT_STATUSES.map((s) => tab(s, STATUS_LABELS[s], counts[s]))}
      </nav>
      {events.length > 0 ? (
        <EventTable events={events} basePath="/admin/events" now={new Date()} />
      ) : (
        <p className="border-t-4 border-ink py-10 text-lg">
          {status === "pending_review"
            ? "Nothing is waiting for review."
            : "No events here yet."}
        </p>
      )}
      <Pagination
        page={page}
        pages={pages}
        hrefFor={(target) => adminHref(status, target)}
      />
    </div>
  );
}
