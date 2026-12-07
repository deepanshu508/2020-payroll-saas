"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bell, ChevronsUpDown, Search, Check, LogOut, Settings, User } from "lucide-react";
import { cn } from "@/lib/utils";
import { TENANTS, CURRENT_USER } from "@/lib/data";
import { getTenantDomain, setTenantDomain, logout } from "@/lib/api";
import { useUser, fullName } from "@/lib/user-context";
import { toast } from "@/lib/toast";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";

export type RoleMode = "hr-admin" | "employee";

const ROLE_LABELS: Record<string, string> = {
  HR_ADMIN: "HR Admin",
  PAYROLL_MANAGER: "Payroll Manager",
  EMPLOYEE: "Employee",
};

function initials(name: string) {
  return name
    .split(" ")
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

export function TopBar({
  roleMode,
  onRoleModeChange,
}: {
  roleMode: RoleMode;
  onRoleModeChange: (mode: RoleMode) => void;
}) {
  const router = useRouter();
  const [tenantId, setTenantId] = React.useState<string>(() => getTenantDomain());
  const activeTenant =
    TENANTS.find((t) => t.id === tenantId) ?? TENANTS[0];

  const { profile, loading } = useUser();
  const userName = loading ? "" : fullName(profile);
  const userRole = loading ? "" : ROLE_LABELS[profile.role] ?? CURRENT_USER.role;

  const switchTenant = (id: string) => {
    setTenantId(id);
    setTenantDomain(id);
    window.location.reload();
  };

  const handleSignOut = async () => {
    await logout();
    toast("Signed out securely");
    router.push("/login");
  };

  return (
    <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center gap-3 border-b border-slate-200 bg-white px-4">
      {/* Mobile brand */}
      <div className="flex items-center lg:hidden">
        <img
          src="/2020-logo.png"
          alt="2020Technologies"
          className="h-8 w-auto object-contain"
        />
      </div>

      {/* Tenant switcher */}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button className="flex items-center gap-2 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-[13px] font-medium text-foreground hover:bg-[#F8FAFC]">
            <span className="hidden text-[11px] text-muted-foreground sm:inline">
              {activeTenant.logoText}
            </span>
            <span className="hidden md:inline">{activeTenant.name}</span>
            <ChevronsUpDown className="h-3.5 w-3.5 text-muted-foreground" strokeWidth={1.5} />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-64">
          <DropdownMenuLabel>Switch tenant</DropdownMenuLabel>
          {TENANTS.map((t) => (
            <DropdownMenuItem
              key={t.id}
              onClick={() => switchTenant(t.id)}
              className="flex items-center justify-between"
            >
              <div className="flex items-center gap-2">
                <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[#1E293B] text-[10px] font-semibold text-white">
                  {t.logoText}
                </span>
                <div>
                  <div className="text-[13px]">{t.name}</div>
                  <div className="text-[11px] text-muted-foreground">{t.domain}</div>
                </div>
              </div>
              {t.id === tenantId && <Check className="h-3.5 w-3.5 text-accent" strokeWidth={1.5} />}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>

      {/* Command search */}
      <button className="flex h-8 flex-1 max-w-sm items-center gap-2 rounded-md border border-slate-200 bg-[#F8FAFC] px-2.5 text-[13px] text-muted-foreground hover:border-slate-300">
        <Search className="h-3.5 w-3.5" strokeWidth={1.5} />
        <span className="hidden sm:inline">Search employees, payroll, reports...</span>
        <kbd className="ml-auto hidden rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground sm:inline">
          ⌘K
        </kbd>
      </button>

      <div className="ml-auto flex items-center gap-2">
        {/* Role mode segmented toggle */}
        <div className="hidden items-center rounded-md bg-[#F1F5F9] p-0.5 md:flex">
          {(["hr-admin", "employee"] as const).map((mode) => (
            <button
              key={mode}
              onClick={() => onRoleModeChange(mode)}
              className={cn(
                "rounded-sm px-2.5 py-1 text-[12px] font-medium transition-colors",
                roleMode === mode
                  ? "bg-white text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {mode === "hr-admin" ? "HR Admin" : "Employee Self-Service"}
            </button>
          ))}
        </div>

        {/* Notifications */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="relative">
              <Bell className="h-4 w-4 text-[#475569]" strokeWidth={1.5} />
              <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-destructive" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-80">
            <DropdownMenuLabel>Notifications</DropdownMenuLabel>
            <NotificationRow
              title="Payroll cutoff approaching"
              body="November payroll is ready to run. Approve & disburse before 30 Nov."
              time="2h ago"
            />
            <NotificationRow
              title="Leave request awaiting approval"
              body="5 leave requests are pending your review."
              time="5h ago"
            />
            <NotificationRow
              title="PF challan due"
              body="November PF contribution due on 15 Dec."
              time="1d ago"
            />
          </DropdownMenuContent>
        </DropdownMenu>

        {/* Profile */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button className="flex items-center gap-2 rounded-md p-1 hover:bg-[#F1F5F9]">
              <Avatar>
                <AvatarFallback>{initials(userName)}</AvatarFallback>
              </Avatar>
              <span className="hidden text-left leading-tight md:block">
                <span className="block text-[12px] font-medium">
                  {loading ? "Loading…" : userName}
                </span>
                <span className="block text-[11px] text-muted-foreground">
                  {loading ? "" : userRole}
                </span>
              </span>
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuLabel>Account</DropdownMenuLabel>
            <DropdownMenuItem>
              <User className="h-4 w-4 text-muted-foreground" strokeWidth={1.5} />
              <Link href="/my-profile">My Profile</Link>
            </DropdownMenuItem>
            <DropdownMenuItem>
              <Settings className="h-4 w-4 text-muted-foreground" strokeWidth={1.5} />
              <Link href="/settings">Settings</Link>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              className="text-destructive"
              onClick={handleSignOut}
            >
              <LogOut className="h-4 w-4" strokeWidth={1.5} />
              Sign out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}

function NotificationRow({ title, body, time }: { title: string; body: string; time: string }) {
  return (
    <div className="flex cursor-pointer flex-col gap-0.5 rounded-sm px-2 py-2 hover:bg-slate-50">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[13px] font-medium">{title}</span>
        <span className="shrink-0 text-[11px] text-muted-foreground">{time}</span>
      </div>
      <span className="text-[12px] text-muted-foreground">{body}</span>
    </div>
  );
}
