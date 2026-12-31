import Link from "next/link";

export function Pagination({
  page,
  pages,
  hrefFor,
}: {
  page: number;
  pages: number;
  hrefFor: (page: number) => string;
}) {
  if (pages <= 1) return null;
  return (
    <nav
      aria-label="Pages"
      className="flex items-center justify-between gap-4 py-6"
    >
      {page > 1 ? (
        <Link href={hrefFor(page - 1)} rel="prev" className="btn btn-plain">
          Previous
        </Link>
      ) : (
        <span />
      )}
      <span>
        Page {page} of {pages}
      </span>
      {page < pages ? (
        <Link href={hrefFor(page + 1)} rel="next" className="btn btn-plain">
          Next
        </Link>
      ) : (
        <span />
      )}
    </nav>
  );
}
