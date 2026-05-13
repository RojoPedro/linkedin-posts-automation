"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";

export function AuthLink({ authed }: { authed: boolean }) {
  const router = useRouter();

  if (!authed) {
    return (
      <Link href="/login" className="hover:text-foreground">
        Accedi
      </Link>
    );
  }

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/");
    router.refresh();
  }

  return (
    <button onClick={logout} className="hover:text-foreground">
      Esci
    </button>
  );
}
