"use client";

import * as React from "react";
import Link from "next/link";
import {
  Users,
  IndianRupee,
  ShieldCheck,
  TrendingDown,
  Inbox,
  ChevronRight,
  ArrowUpRight,
  ArrowDownRight,
  Clock,
  CalendarOff,
  UserX,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { formatINR, formatPercent } from "@/lib/format";

const KPIS = [
  {
    key: "headcount",
    label: "Active Headcount",
    value: "142",
    sub: "+3 this month",
    delta: "+2.1%",
    up: true,
    icon: Users,
  },
  {
    key: "payroll",
    label: "Monthly Net Payroll",
    value: formatINR(12458000, { compact: true }),
    sub: "October 2024",
    delta: "+1.8%",
    up: true,
    icon: IndianRupee,
  },
  {
    key: "compliance",
    label: "Statutory Compliance",
    value: formatPercent(96.4, 0),
    sub: "PF · ESIC · PT · TDS",
    delta: "4 filings due",
    up: false,
    icon: ShieldCheck,
  },
  {
    key: "attrition",
    label: "Attrition Rate",
    value: formatPercent(8.2, 1),
    sub: "Trailing 12 months",
    delta: "-0.4%",
    up: true,
    icon: TrendingDown,
  },
  {
    key: "approvals",
    label: "Pending Approvals",
    value: "14",
    sub: "4 leave · 6 overtime · 4 reg.",
    delta: "3 urgent",
    up: false,
    icon: Inbox,
  },
];

export function KpiCards() {
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
      {KPIS.map((kpi) => {
        const Icon = kpi.icon;
        return (
          <Card key={kpi.key} className="overflow-hidden">
            <CardContent className="p-3.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-muted-foreground">
                  {kpi.label}
                </span>
                <Icon className="h-3.5 w-3.5 text-muted-foreground" strokeWidth={1.5} />
              </div>
              <div className="mt-2 text-[22px] font-semibold tabular-nums tracking-tight text-foreground">
                {kpi.value}
              </div>
              <div className="mt-1 flex items-center justify-between gap-1">
                <span className="truncate text-[11px] text-muted-foreground">
                  {kpi.sub}
                </span>
                <span
                  className={cn(
                    "flex shrink-0 items-center gap-0.5 text-[11px] font-medium tabular-nums",
                    kpi.up ? "text-[#15803D]" : "text-[#B45309]"
                  )}
                >
                  {kpi.up ? (
                    <ArrowUpRight className="h-3 w-3" strokeWidth={1.5} />
                  ) : (
                    <ArrowDownRight className="h-3 w-3" strokeWidth={1.5} />
                  )}
                  {kpi.delta}
                </span>
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
