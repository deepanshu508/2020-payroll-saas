"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/layout/app-shell";
import { apiFetch, getToken, clearSession } from "@/lib/api";

// Client-side route guard: the middleware already blocks requests without a
// cookie, but this validates the token against the backend (`/api/auth/me`)
// so an expired/invalid session never renders the workspace shell. While the
// check is in flight we render nothing — never the dashboard shell with a
// "Loading…" placeholder — and immediately redirect to /login on 401.
export default function WorkspaceLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const router = useRouter();
  const [authorized, setAuthorized] = React.useState(false);

  React.useEffect(() => {
    let mounted = true;

    const token = getToken();
    if (!token) {
      if (mounted) router.replace("/login");
      return;
    }

    apiFetch("/api/auth/me")
      .then(() => {
        if (mounted) setAuthorized(true);
      })
      .catch(() => {
        clearSession();
        if (mounted) router.replace("/login");
      });

    return () => {
      mounted = false;
    };
  }, [router]);

  if (!authorized) {
    return null;
  }

  return <AppShell>{children}</AppShell>;
}
