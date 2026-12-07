"use client";

import * as React from "react";
import { Sidebar } from "@/components/layout/sidebar";
import { TopBar, type RoleMode } from "@/components/layout/top-bar";
import { RightRail } from "@/components/layout/right-rail";
import { getSession, login, clearStaleDummyCaches } from "@/lib/api";
import { CompanyProvider } from "@/lib/company-context";
import { UserProvider } from "@/lib/user-context";

export function AppShell({ children }: { children: React.ReactNode }) {
  const [roleMode, setRoleMode] = React.useState<RoleMode>("hr-admin");

  // Auto-bootstrap a demo HR Admin session if the user lands here unauthenticated
  // (e.g. "Start Free" → /dashboard). Fails silently so the app still renders
  // with mock/seed data when the backend is unavailable.
  React.useEffect(() => {
    clearStaleDummyCaches();
    if (getSession()) return;
    login("Salaryslips@2020technologies.in", "demo1234").catch(() => {});
  }, []);

  return (
    <CompanyProvider>
      <UserProvider>
        <div className="flex min-h-screen bg-[#F8FAFC]">
          <Sidebar />
          <div className="flex min-w-0 flex-1 flex-col">
            <TopBar roleMode={roleMode} onRoleModeChange={setRoleMode} />
            <div className="flex min-w-0 flex-1">
              <main className="min-w-0 flex-1 px-6 py-5">{children}</main>
              <RightRail />
            </div>
          </div>
        </div>
      </UserProvider>
    </CompanyProvider>
  );
}
