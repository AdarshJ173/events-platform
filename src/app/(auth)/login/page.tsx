import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth-form";
import { safeNextPath } from "@/lib/filters";
import { getCurrentUser, homeFor } from "@/server/auth";

export const metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const user = await getCurrentUser();
  if (user) redirect(homeFor(user));
  const { next } = await searchParams;
  return (
    <div className="shell py-12 sm:py-16">
      <h1 className="display text-4xl sm:text-5xl">Sign in</h1>
      <p className="mt-3 max-w-prose text-lg">
        Sign in to submit events and follow their review.
      </p>
      <AuthForm mode="login" next={safeNextPath(next)} />
    </div>
  );
}
