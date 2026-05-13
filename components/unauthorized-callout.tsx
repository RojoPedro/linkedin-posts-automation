import Link from "next/link";

export function UnauthorizedCallout({
  title = "Area riservata",
  next,
}: {
  title?: string;
  next: string;
}) {
  return (
    <div className="rounded-xl border border-dashed border-border bg-card p-10 text-center">
      <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full border border-border text-muted">
        <LockIcon />
      </div>
      <h2 className="mt-4 text-base font-medium">{title}</h2>
      <p className="mx-auto mt-1 max-w-sm text-sm text-muted">
        Non hai l&apos;autorizzazione a vedere i contenuti di questa pagina.
      </p>
      <Link
        href={`/login?next=${encodeURIComponent(next)}`}
        className="mt-5 inline-block rounded-lg border border-border px-4 py-1.5 text-sm hover:bg-muted/10"
      >
        Accedi
      </Link>
    </div>
  );
}

function LockIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
    </svg>
  );
}
