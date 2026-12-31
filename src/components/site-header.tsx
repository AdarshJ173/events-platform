import Link from "next/link";
import { logout } from "@/actions/auth";
import { SITE } from "@/lib/site";
import { getCurrentUser, homeFor } from "@/server/auth";

export async function SiteHeader() {
  const user = await getCurrentUser();
  return (
    <header className="border-b-2 border-ink">
      <div className="shell flex flex-wrap items-center justify-between gap-x-6 gap-y-1 py-3">
        <Link href="/events" className="display text-xl">
          {SITE.name}
        </Link>
        <nav
          aria-label="Main"
          className="flex flex-wrap items-center gap-x-5 gap-y-1 text-[0.95rem]"
        >
          <Link href="/events" className="link py-1">
            Events
          </Link>
          {user ? (
            <>
              <Link href={homeFor(user)} className="link py-1">
                {user.role === "admin" ? "Admin" : "My events"}
              </Link>
              <form action={logout}>
                <button className="link py-1" title={user.email}>
                  Sign out
                </button>
              </form>
            </>
          ) : (
            <>
              <Link href="/dashboard/events/new" className="link py-1">
                Submit an event
              </Link>
              <Link href="/login" className="link py-1">
                Sign in
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
