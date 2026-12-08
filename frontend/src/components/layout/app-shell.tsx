"use client";

import * as React from "react";
import { Sidebar } from "@/components/layout/sidebar";
import { TopBar, type RoleMode } from "@/components/layout/top-bar";
import { RightRail } from "@/components/layout/right-rail";
import { clearStaleDummyCaches } from "@/lib/api";
import { CompanyProvider } from "@/lib/company-context";
import { UserProvider } from "@/lib/user-context";

export function AppShell({ children }: { children: React.ReactNode }) {
  const [roleMode, setRoleMode] = React.useState<RoleMode>("hr-admin");

  // Clear legacy demo caches on mount. Authentication is now strictly via the
  // login page (no auto/demo sign-in).
  React.useEffect(() => {
    clearStaleDummyCaches();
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
