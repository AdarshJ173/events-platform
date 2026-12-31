"use client";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <div className="shell py-20">
      <h1 className="display text-4xl sm:text-6xl">This page did not load</h1>
      <p className="mt-4 max-w-prose text-lg">
        Something failed on our side. Nothing you entered was saved.
      </p>
      <button type="button" onClick={reset} className="btn mt-8">
        Try again
      </button>
    </div>
  );
}
