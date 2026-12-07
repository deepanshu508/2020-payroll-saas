"use client";

import * as React from "react";
import {
  Users,
  IndianRupee,
  ShieldCheck,
  UserCheck,
  Inbox,
  ArrowUpRight,
  ArrowDownRight,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { formatINR } from "@/lib/format";
import type { DashboardSummary } from "@/lib/types";

function StatCard({
  label,
  value,
  sub,
  delta,
  up,
  icon: Icon,
}: {
  label: string;
  value: string;
  sub: string;
  delta?: string;
  up?: boolean;
  icon: typeof Users;
}) {
  return (
    <Card className="overflow-hidden">
      <CardContent className="p-3.5">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-medium text-muted-foreground">{label}</span>
          <Icon className="h-3.5 w-3.5 text-muted-foreground" strokeWidth={1.5} />
        </div>
        <div className="mt-2 text-[22px] font-semibold tabular-nums tracking-tight text-foreground">
          {value}
        </div>
        <div className="mt-1 flex items-center justify-between gap-1">
          <span className="truncate text-[11px] text-muted-foreground">{sub}</span>
          {delta && (
            <span
              className={cn(
                "flex shrink-0 items-center gap-0.5 text-[11px] font-medium tabular-nums",
                up ? "text-[#15803D]" : "text-[#B45309]"
              )}
            >
              {up ? (
                <ArrowUpRight className="h-3 w-3" strokeWidth={1.5} />
              ) : (
                <ArrowDownRight className="h-3 w-3" strokeWidth={1.5} />
              )}
              {delta}
            </span>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

export function KpiCards({ data }: { data: DashboardSummary | null }) {
  const headcount = data?.activeHeadcount ?? 0;
  const netPayroll = data?.latestMonthlyNetPayroll ?? 0;
  const payrollPeriod = data?.latestPayrollPeriod ?? "No payroll yet";
  const present = data?.attendance.present ?? 0;
  const late = data?.attendance.late ?? 0;
  const approvals = data?.pendingApprovals ?? 0;
  const statutoryDue = data?.statutory.due ?? 0;
  const statutoryTotal = data?.statutory.total ?? 0;

  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
      <StatCard
        label="Active Headcount"
        value={String(headcount)}
        sub="Active employees"
        icon={Users}
      />
      <StatCard
        label="Monthly Net Payroll"
        value={netPayroll > 0 ? formatINR(netPayroll, { compact: true }) : "—"}
        sub={payrollPeriod}
        icon={IndianRupee}
      />
      <StatCard
        label="Today Present"
        value={String(present)}
        sub={late > 0 ? `${late} arrived late` : "No late arrivals"}
        up
        delta={late > 0 ? `${late} late` : undefined}
        icon={UserCheck}
      />
      <StatCard
        label="Pending Approvals"
        value={String(approvals)}
        sub={approvals > 0 ? "Leave requests" : "All caught up"}
        icon={Inbox}
      />
      <StatCard
        label="Statutory Filings"
        value={`${Math.max(0, statutoryTotal - statutoryDue)}/${statutoryTotal}`}
        sub={statutoryDue > 0 ? `${statutoryDue} filings due` : "All filed"}
        up={statutoryDue === 0}
        delta={statutoryDue > 0 ? `${statutoryDue} due` : undefined}
        icon={ShieldCheck}
      />
    </div>
  );
}
