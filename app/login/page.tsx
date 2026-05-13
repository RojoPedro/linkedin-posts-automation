import { redirect } from "next/navigation";
import { isAuthenticated } from "@/lib/dashboard-auth";
import { LoginForm } from "@/components/login-form";

export const dynamic = "force-dynamic";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const authed = await isAuthenticated();
  const params = await searchParams;
  if (authed) redirect(params.next ?? "/");

  return (
    <div className="mx-auto mt-16 w-full max-w-sm">
      <div className="rounded-xl border border-border bg-card p-6">
        <h1 className="text-lg font-semibold">Accesso amministratore</h1>
        <p className="mt-1 text-xs text-muted">
          Quest&apos;area e&apos; riservata. Le pagine pubbliche (overview, history)
          non richiedono login.
        </p>
        <div className="mt-5">
          <LoginForm next={params.next ?? "/"} />
        </div>
      </div>
    </div>
  );
}
