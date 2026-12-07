"use client";

import * as React from "react";
import Link from "next/link";
import { Clock, CalendarOff, UserX } from "lucide-react";
import { cn } from "@/lib/utils";
import type { DashboardSummary } from "@/lib/types";

type SummaryKey = "Late" | "On Leave" | "Absent";

const META: Record<
  SummaryKey,
  { icon: typeof Clock; label: string; accent: string; href: string }
> = {
  Late: {
    icon: Clock,
    label: "Late Arrivals",
    accent: "text-[#B45309] bg-[#FFFBEB]",
    href: "/attendance",
  },
  "On Leave": {
    icon: CalendarOff,
    label: "On Leave",
    accent: "text-[#1D4ED8] bg-[#EFF6FF]",
    href: "/attendance",
  },
  Absent: {
    icon: UserX,
    label: "Absent",
    accent: "text-[#B91C1C] bg-[#FEF2F2]",
    href: "/attendance",
  },
};

export function AttendanceSnapshot({ data }: { data: DashboardSummary | null }) {
  const counts: Record<SummaryKey, number> = {
    Late: data?.attendance.late ?? 0,
    "On Leave": data?.attendance.onLeave ?? 0,
    Absent: data?.attendance.absent ?? 0,
  };

  return (
    <div className="grid grid-cols-3 gap-3">
      {(Object.keys(META) as SummaryKey[]).map((key) => {
        const { icon: Icon, label, accent, href } = META[key];
        return (
          <Link
            key={key}
            href={href}
            className="group rounded-lg border border-slate-200 bg-white p-3 text-left transition-colors hover:border-slate-300"
          >
            <div className="flex items-center justify-between">
              <span className={cn("flex h-7 w-7 items-center justify-center rounded-md", accent)}>
                <Icon className="h-3.5 w-3.5" strokeWidth={1.5} />
              </span>
              <span className="text-[20px] font-semibold tabular-nums text-foreground">
                {counts[key]}
              </span>
            </div>
            <div className="mt-2 text-[12px] font-medium text-foreground">{label}</div>
            <div className="text-[11px] text-muted-foreground group-hover:text-accent">
              View details →
            </div>
          </Link>
        );
      })}
    </div>
  );
}
