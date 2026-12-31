import Link from "next/link";

export const metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <div className="shell py-20">
      <h1 className="display text-4xl sm:text-6xl">Page not found</h1>
      <p className="mt-4 max-w-prose text-lg">
        The address may be wrong, or the event may have been taken down.
      </p>
      <Link href="/events" className="btn mt-8">
        See upcoming events
      </Link>
    </div>
  );
}
