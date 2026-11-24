"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { NAV_GROUPS } from "@/lib/navigation";
import { TENANTS } from "@/lib/data";

export function Sidebar() {
  const pathname = usePathname();
  const tenant = TENANTS[0];

  return (
    <aside className="hidden w-[232px] shrink-0 flex-col border-r border-slate-200 bg-white lg:flex">
      {/* Brand */}
      <div className="flex h-14 items-center gap-2.5 border-b border-slate-200 px-4">
        <div className="flex h-7 w-7 items-center justify-center rounded-md bg-primary text-[11px] font-semibold tracking-tight text-white">
          20
        </div>
        <div className="leading-tight">
          <div className="text-[13px] font-semibold text-foreground">
            2020 Technologies
          </div>
          <div className="text-[10px] uppercase tracking-wider text-muted-foreground">
            HRMS & Payroll SaaS
          </div>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto scrollbar-thin px-2 py-3">
        {NAV_GROUPS.map((group) => (
          <div key={group.label} className="mb-4">
            <div className="px-2 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              {group.label}
            </div>
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const active =
                  pathname === item.href ||
                  (item.href !== "/dashboard" &&
                    pathname.startsWith(item.href));
                const Icon = item.icon;
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      className={cn(
                        "group relative flex items-center gap-2.5 rounded-md px-2 py-1.5 text-[13px] font-medium text-[#475569] transition-colors hover:bg-[#F1F5F9] hover:text-foreground",
                        active && "bg-[#F1F5F9] text-foreground"
                      )}
                    >
                      {active && (
                        <span className="absolute left-0 top-1/2 h-4 w-0.5 -translate-y-1/2 rounded-r bg-accent" />
                      )}
                      <Icon
                        className={cn(
                          "h-4 w-4 shrink-0 text-[#64748B]",
                          active && "text-accent"
                        )}
                        strokeWidth={1.5}
                      />
                      {item.title}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      {/* Plan indicator */}
      <div className="border-t border-slate-200 p-3">
        <div className="rounded-md border border-slate-200 bg-[#F8FAFC] p-3">
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-medium text-foreground">
              Enterprise SaaS
            </span>
            <span className="text-[11px] tabular-nums text-muted-foreground">
              {tenant.seats} / {tenant.maxSeats} seats
            </span>
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
            <div
              className="h-full rounded-full bg-accent"
              style={{
                width: `${(tenant.seats / tenant.maxSeats) * 100}%`,
              }}
            />
          </div>
        </div>
      </div>
    </aside>
  );
}
