"use client";

import * as React from "react";
import Link from "next/link";
import { getToken } from "@/lib/api";

// Landing-page CTA link. Resolves to /dashboard only when an authenticated
// token exists, otherwise routes to /login. The destination is resolved after
// mount (via effect) to avoid a hydration mismatch with the statically
// generated landing page.
export function AuthDashboardLink({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  const [target, setTarget] = React.useState("/login");

  React.useEffect(() => {
    setTarget(getToken() ? "/dashboard" : "/login");
  }, []);

  return (
    <Link href={target} className={className}>
      {children}
    </Link>
  );
}
