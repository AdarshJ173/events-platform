import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth-form";
import { safeNextPath } from "@/lib/filters";
import { getCurrentUser, homeFor } from "@/server/auth";

export const metadata = { title: "Create an account" };

export default async function SignupPage({ searchParams }: PageProps<"/signup">) {
  const user = await getCurrentUser();
  if (user) redirect(homeFor(user));
  const { next } = await searchParams;
  return (
    <div className="shell py-12 sm:py-16">
      <h1 className="display text-4xl sm:text-5xl">Create an account</h1>
      <p className="mt-3 max-w-prose text-lg">
        Members can submit events. An admin checks each one before it goes public.
      </p>
      <AuthForm mode="signup" next={safeNextPath(next)} />
    </div>
  );
}
