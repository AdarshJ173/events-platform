import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { EventFacts } from "@/components/event-facts";
import { EventImage } from "@/components/event-image";
import {
  RegistrationPanel,
  type Availability,
} from "@/components/registration-panel";
import { eventPhase } from "@/lib/time";
import { getPublicEvent } from "@/server/queries";

const loadEvent = cache(getPublicEvent);

export async function generateMetadata({
  params,
}: PageProps<"/events/[slug]">): Promise<Metadata> {
  const event = await loadEvent((await params).slug);
  if (!event) notFound();
  return { title: event.title, description: event.summary };
}

export default async function EventPage({
  params,
}: PageProps<"/events/[slug]">) {
  const event = await loadEvent((await params).slug);
  if (!event) notFound();

  const phase = eventPhase(event, new Date());
  const seatsLeft =
    event.capacity === null
      ? null
      : Math.max(0, event.capacity - event.registeredCount);
  let availability: Availability = seatsLeft === 0 ? "full" : "open";
  if (phase === "live") availability = "started";
  if (phase === "past") availability = "ended";

  return (
    <article className="shell pt-6 pb-20">
      <Link
        href={phase === "past" ? "/events?when=past" : "/events"}
        className="link"
      >
        {phase === "past" ? "All past events" : "All upcoming events"}
      </Link>
      <h1 className="display mt-6 text-4xl break-words sm:text-6xl">
        {event.title}
      </h1>
      <p className="mt-4 max-w-3xl text-xl">{event.summary}</p>
      <EventImage
        kind="banner"
        imageKey={event.bannerKey}
        priority
        className="mt-8 h-auto w-full"
      />
      <div className="mt-8 grid items-start gap-x-10 gap-y-8 lg:grid-cols-[1fr_22rem] lg:grid-rows-[auto_1fr]">
        <EventFacts event={event} />
        <aside
          aria-label="Registration"
          className={`p-6 lg:sticky lg:top-6 lg:col-start-2 lg:row-span-2 lg:row-start-1 ${
            phase === "upcoming" ? "bg-sheet" : "bg-arrivals"
          }`}
        >
          <RegistrationPanel
            slug={event.slug}
            availability={availability}
            seatsLeft={seatsLeft}
          />
        </aside>
        <div className="min-w-0">
          <div className="max-w-[68ch] text-lg leading-relaxed break-words whitespace-pre-line">
            {event.description}
          </div>
          <p className="mt-8 text-soft">Organised by {event.owner.name}</p>
        </div>
      </div>
    </article>
  );
}
