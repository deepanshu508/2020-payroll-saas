"use client";

import * as React from "react";
import Link from "next/link";
import { PlayCircle, ChevronDown, ChevronUp, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { KpiCards } from "@/components/dashboard/kpi-cards";
import { AttendanceSnapshot } from "@/components/dashboard/attendance-snapshot";
import { QuickAccess } from "@/components/dashboard/quick-access";
import { PendingApprovals } from "@/components/dashboard/pending-approvals";
import { BackdatedPayslipModal } from "@/components/payroll/backdated-payslip-modal";
import { SETUP_STEPS } from "@/lib/data";
import { useUser } from "@/lib/user-context";
import { todayLabel } from "@/lib/format";
import { apiFetch } from "@/lib/api";
import type { DashboardSummary } from "@/lib/types";

export default function DashboardPage() {
  const [setupOpen, setSetupOpen] = React.useState(true);
  const [backdatedOpen, setBackdatedOpen] = React.useState(false);
  const { profile, loading } = useUser();
  const [summary, setSummary] = React.useState<DashboardSummary | null>(null);
  const doneCount = SETUP_STEPS.filter((s) => s.done).length;
  const greeting =
    loading || !profile.firstName
      ? "Good morning"
      : `Good morning, ${profile.firstName}`;

  React.useEffect(() => {
    let mounted = true;
    apiFetch<{ data: DashboardSummary }>("/api/dashboard/summary")
      .then((res) => {
        if (mounted) setSummary(res.data ?? null);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  const payrollPeriod = summary?.latestPayrollPeriod
    ? `Run ${summary.latestPayrollPeriod} Payroll`
    : "Run Payroll";

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-[18px] font-semibold tracking-tight text-foreground">
            {greeting}
          </h1>
          <p className="mt-0.5 text-[12px] text-muted-foreground">{todayLabel()}</p>
        </div>
        <Button size="lg" asChild>
          <Link href="/payroll">
            <PlayCircle className="h-4 w-4" strokeWidth={1.5} />
            {payrollPeriod}
          </Link>
        </Button>
      </div>

      {/* Setup progress */}
      <Card className="overflow-hidden">
        <button
          className="flex w-full items-center justify-between px-4 py-3 text-left hover:bg-[#F8FAFC]"
          onClick={() => setSetupOpen((v) => !v)}
        >
          <div className="flex items-center gap-2">
            <span className="text-[13px] font-medium text-foreground">
              Workspace Configuration
            </span>
            <span className="text-[12px] text-muted-foreground">
              — {doneCount} of {SETUP_STEPS.length} steps completed
            </span>
          </div>
          {setupOpen ? (
            <ChevronUp className="h-4 w-4 text-muted-foreground" strokeWidth={1.5} />
          ) : (
            <ChevronDown className="h-4 w-4 text-muted-foreground" strokeWidth={1.5} />
          )}
        </button>
        {setupOpen && (
          <div className="border-t border-slate-200 px-4 py-3">
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {SETUP_STEPS.map((step) => (
                <div key={step.id} className="flex items-center gap-2">
                  <span
                    className={`flex h-4 w-4 items-center justify-center rounded-full ${
                      step.done ? "bg-[#15803D] text-white" : "border border-slate-300 bg-white"
                    }`}
                  >
                    {step.done && <Check className="h-2.5 w-2.5" strokeWidth={2} />}
                  </span>
                  <span
                    className={`text-[12px] ${
                      step.done ? "text-foreground" : "text-muted-foreground"
                    }`}
                  >
                    {step.label}
                  </span>
                </div>
              ))}
            </div>
            <Progress value={(doneCount / SETUP_STEPS.length) * 100} className="mt-3" />
          </div>
        )}
      </Card>

      <KpiCards data={summary} />

      {/* Attendance snapshot */}
      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0 pb-3">
          <CardTitle>Today&apos;s Attendance</CardTitle>
          <Link
            href="/attendance"
            className="text-[12px] font-medium text-accent hover:underline"
          >
            View full report
          </Link>
        </CardHeader>
        <CardContent>
          <AttendanceSnapshot data={summary} />
        </CardContent>
      </Card>

      {/* Quick access */}
      <QuickAccess onBackdatedPayslip={() => setBackdatedOpen(true)} />

      {/* Approvals */}
      <PendingApprovals />

      <BackdatedPayslipModal
        open={backdatedOpen}
        onOpenChange={setBackdatedOpen}
      />
    </div>
  );
}
