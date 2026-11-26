"use client";

import * as React from "react";
import Link from "next/link";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  FileText,
  PlayCircle,
  ShieldCheck,
  Loader2,
} from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { StatusPill } from "@/components/ui/status-pill";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Progress } from "@/components/ui/progress";
import { PAYROLL_RUNS } from "@/lib/data";
import type { PayrollRun } from "@/lib/types";
import { formatINR, formatDate } from "@/lib/format";
import { apiFetch } from "@/lib/api";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import { PayslipsDrawer } from "@/components/payroll/payslips-drawer";

const STEPS = [
  { id: 1, label: "Select Period" },
  { id: 2, label: "Input & Validate" },
  { id: 3, label: "Deductions & Statutory" },
  { id: 4, label: "Review & Confirm" },
];

export default function PayrollPage() {
  const [step, setStep] = React.useState(1);
  const [processing, setProcessing] = React.useState(false);
  const [completed, setCompleted] = React.useState(false);
  const [runs, setRuns] = React.useState<PayrollRun[]>(PAYROLL_RUNS);
  const [payslipsRun, setPayslipsRun] = React.useState<PayrollRun | null>(null);
  const [payslipsOpen, setPayslipsOpen] = React.useState(false);

  const now = new Date();
  const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  const currentPeriod = now.toLocaleString("en-IN", { month: "long", year: "numeric" });

  const openPayslips = (run: PayrollRun) => {
    setPayslipsRun(run);
    setPayslipsOpen(true);
  };

  const loadRuns = React.useCallback(() => {
    apiFetch<{ data: any[] }>("/api/payroll")
      .then((res) => {
        if (res.data?.length) {
          setRuns(
            res.data.map((r) => ({
              id: r.id,
              period: r.period,
              month: r.month,
              status: r.status,
              employees: r.employees,
              grossPay: r.grossPay,
              deductions: r.deductions,
              netPay: r.netPay,
              processedOn: r.processedOn ?? undefined,
            }))
          );
        }
      })
      .catch(() => {});
  }, []);

  React.useEffect(() => {
    loadRuns();
  }, [loadRuns]);

  const runPayroll = async () => {
    setProcessing(true);
    try {
      // Upsert the run for the current month and persist payslips.
      const res = await apiFetch<{ data: any; payslips: any[] }>("/api/payroll", {
        method: "POST",
        body: JSON.stringify({ period: currentPeriod, month: currentMonth }),
      });
      const run = res.data;
      await apiFetch(`/api/payroll/${run.id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status: "Paid" }),
      });
      toast("Payroll processed — payslips generated");
      loadRuns();
      setCompleted(true);
      setPayslipsRun({
        id: run.id,
        period: run.period,
        month: run.month,
        status: "Paid",
        employees: run.employees,
        grossPay: run.grossPay,
        deductions: run.deductions,
        netPay: run.netPay,
        processedOn: new Date().toISOString().slice(0, 10),
      });
      setPayslipsOpen(true);
    } catch (e: any) {
      toast(e?.message ?? "Payroll processing failed", "error");
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Run Payroll"
        description={`Process the ${currentPeriod} payroll cycle`}
        actions={
          <Link href="/salary-structures">
            <Button variant="outline">Salary Structures</Button>
          </Link>
        }
      />

      {/* History */}
      <Card className="mb-4">
        <CardHeader className="flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle>Payroll History</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Period</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Employees</TableHead>
                <TableHead className="text-right">Gross Pay</TableHead>
                <TableHead className="text-right">Deductions</TableHead>
                <TableHead className="text-right">Net Pay</TableHead>
                <TableHead>Processed On</TableHead>
                <TableHead className="w-28" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {runs.map((run) => (
                <TableRow key={run.id}>
                  <TableCell className="font-medium">{run.period}</TableCell>
                  <TableCell>
                    <StatusPill status={run.status} />
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{run.employees}</TableCell>
                  <TableCell className="text-right tabular-nums">{run.grossPay ? formatINR(run.grossPay) : "—"}</TableCell>
                  <TableCell className="text-right tabular-nums text-[#B45309]">
                    {run.deductions ? `-${formatINR(run.deductions)}` : "—"}
                  </TableCell>
                  <TableCell className="text-right tabular-nums font-semibold">
                    {run.netPay ? formatINR(run.netPay) : "—"}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {run.processedOn ? formatDate(run.processedOn) : "—"}
                  </TableCell>
                  <TableCell>
                    {run.status === "Paid" || run.status === "Completed" ? (
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-7"
                        onClick={() => openPayslips(run)}
                      >
                        View Payslips
                      </Button>
                    ) : (
                      <span className="text-[11px] text-muted-foreground">—</span>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Wizard */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle>New Payroll Run</CardTitle>
        </CardHeader>
        <CardContent>
          {/* Stepper */}
          <div className="mb-6 flex items-center">
            {STEPS.map((s, i) => (
              <React.Fragment key={s.id}>
                <div className="flex items-center gap-2">
                  <span
                    className={cn(
                      "flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-semibold",
                      step > s.id || completed
                        ? "bg-[#15803D] text-white"
                        : step === s.id
                        ? "bg-accent text-white"
                        : "border border-slate-300 bg-white text-muted-foreground"
                    )}
                  >
                    {step > s.id || completed ? (
                      <Check className="h-3 w-3" strokeWidth={2} />
                    ) : (
                      s.id
                    )}
                  </span>
                  <span
                    className={cn(
                      "text-[12px] font-medium",
                      step === s.id ? "text-foreground" : "text-muted-foreground"
                    )}
                  >
                    {s.label}
                  </span>
                </div>
                {i < STEPS.length - 1 && (
                  <div className="mx-3 h-px flex-1 bg-slate-200" />
                )}
              </React.Fragment>
            ))}
          </div>

          {completed ? (
            <div className="flex flex-col items-center justify-center py-10 text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#F0FDF4]">
                <Check className="h-6 w-6 text-[#15803D]" strokeWidth={1.5} />
              </span>
              <h3 className="mt-3 text-[15px] font-semibold">Payroll processed successfully</h3>
              <p className="mt-1 text-[12px] text-muted-foreground">
                November 2026 payroll has been approved and queued for bank transfer.
              </p>
              <div className="mt-4 flex gap-2">
                <Button variant="outline" onClick={() => { setCompleted(false); setStep(1); }}>
                  Run another
                </Button>
                <Button
                  onClick={() =>
                    openPayslips(payslipsRun ?? runs.find((r) => r.status === "Paid") ?? runs[0])
                  }
                >
                  <FileText className="h-4 w-4" strokeWidth={1.5} />
                  Generate Payslips
                </Button>
              </div>
            </div>
          ) : (
            <>
              {step === 1 && <StepPeriod />}
              {step === 2 && <StepValidate />}
              {step === 3 && <StepStatutory />}
              {step === 4 && <StepReview />}

              <div className="mt-6 flex items-center justify-between border-t border-slate-200 pt-4">
                <Button
                  variant="outline"
                  disabled={step === 1}
                  onClick={() => setStep((s) => s - 1)}
                >
                  <ChevronLeft className="h-4 w-4" strokeWidth={1.5} />
                  Back
                </Button>
                {step < 4 ? (
                  <Button onClick={() => setStep((s) => s + 1)}>
                    Continue
                    <ChevronRight className="h-4 w-4" strokeWidth={1.5} />
                  </Button>
                ) : (
                  <Button onClick={runPayroll} disabled={processing} variant="accent">
                    {processing ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.5} />
                        Processing…
                      </>
                    ) : (
                      <>
                        <PlayCircle className="h-4 w-4" strokeWidth={1.5} />
                        Approve &amp; Disburse
                      </>
                    )}
                  </Button>
                )}
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <PayslipsDrawer
        run={payslipsRun}
        open={payslipsOpen}
        onOpenChange={setPayslipsOpen}
      />
    </div>
  );
}

function StepPeriod() {
  return (
    <div className="space-y-3">
      <div className="rounded-md border border-slate-200 bg-[#F8FAFC] p-3">
        <div className="text-[12px] font-medium text-foreground">Pay period</div>
        <div className="mt-1 text-[13px] text-muted-foreground">
          November 2024 · 1 Nov – 30 Nov · 142 active employees
        </div>
      </div>
      <div className="rounded-md border border-slate-200 bg-[#F8FAFC] p-3">
        <div className="text-[12px] font-medium text-foreground">Pay-out date</div>
        <div className="mt-1 text-[13px] text-muted-foreground">30 Nov 2024 (Saturday)</div>
      </div>
      <div className="rounded-md border border-slate-200 bg-[#F8FAFC] p-3">
        <div className="text-[12px] font-medium text-foreground">Attendance lock</div>
        <div className="mt-1 text-[13px] text-muted-foreground">
          Attendance is locked for the cycle. 2 regularizations pending approval.
        </div>
      </div>
    </div>
  );
}

function StepValidate() {
  const rows = [
    { label: "Employees with active salary structures", value: "142 / 142", ok: true },
    { label: "Bank details verified", value: "141 / 142", ok: false },
    { label: "UAN & PAN verified", value: "139 / 142", ok: false },
    { label: "New joiners (prorated)", value: "3 employees", ok: true },
    { label: "Resignations (F&F pending)", value: "1 employee", ok: false },
  ];
  return (
    <div className="space-y-2">
      {rows.map((r) => (
        <div
          key={r.label}
          className="flex items-center justify-between rounded-md border border-slate-200 px-3 py-2.5"
        >
          <span className="text-[13px] text-foreground">{r.label}</span>
          <div className="flex items-center gap-2">
            <span className="text-[13px] tabular-nums text-muted-foreground">{r.value}</span>
            <Badge variant={r.ok ? "success" : "warning"}>
              {r.ok ? "OK" : "Review"}
            </Badge>
          </div>
        </div>
      ))}
      <div className="mt-3 flex items-center gap-2 rounded-md border border-[#FFFBEB] bg-[#FFFBEB] px-3 py-2.5">
        <ShieldCheck className="h-4 w-4 text-[#B45309]" strokeWidth={1.5} />
        <span className="text-[12px] text-[#B45309]">
          4 employees need attention before processing. You can continue and fix later.
        </span>
      </div>
    </div>
  );
}

function StepStatutory() {
  const rows = [
    { label: "Employee PF (12%)", value: formatINR(482000) },
    { label: "Employer PF (12%)", value: formatINR(482000) },
    { label: "ESIC (Employee 0.75% + Employer 3.25%)", value: formatINR(64000) },
    { label: "Professional Tax", value: formatINR(28400) },
    { label: "TDS (Income Tax)", value: formatINR(705600) },
  ];
  const total = 1762000;
  return (
    <div className="space-y-2">
      {rows.map((r) => (
        <div
          key={r.label}
          className="flex items-center justify-between rounded-md border border-slate-200 px-3 py-2.5"
        >
          <span className="text-[13px] text-foreground">{r.label}</span>
          <span className="text-[13px] font-medium tabular-nums text-[#B45309]">
            -{r.value}
          </span>
        </div>
      ))}
      <div className="mt-3 flex items-center justify-between rounded-md border border-slate-200 bg-[#F1F5F9] px-3 py-2.5">
        <span className="text-[13px] font-medium text-foreground">Total deductions</span>
        <span className="text-[14px] font-semibold tabular-nums text-foreground">
          {formatINR(total)}
        </span>
      </div>
      <div className="text-[11px] text-muted-foreground">
        PF wage ceiling ₹15,000 · ESIC wage ceiling ₹21,000 · PT as per state slabs.
      </div>
    </div>
  );
}

function StepReview() {
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-md border border-slate-200 p-3">
          <div className="text-[11px] text-muted-foreground">Gross Pay</div>
          <div className="mt-1 text-[16px] font-semibold tabular-nums">{formatINR(14220000)}</div>
        </div>
        <div className="rounded-md border border-slate-200 p-3">
          <div className="text-[11px] text-muted-foreground">Total Deductions</div>
          <div className="mt-1 text-[16px] font-semibold tabular-nums text-[#B45309]">
            {formatINR(1762000)}
          </div>
        </div>
        <div className="rounded-md border border-slate-200 bg-[#F1F5F9] p-3">
          <div className="text-[11px] text-muted-foreground">Net Payable</div>
          <div className="mt-1 text-[16px] font-semibold tabular-nums">{formatINR(12458000)}</div>
        </div>
      </div>
      <div className="rounded-md border border-slate-200 bg-[#F8FAFC] p-3">
        <div className="text-[12px] font-medium text-foreground">Salary register summary</div>
        <div className="mt-2">
          <div className="flex justify-between text-[12px] text-muted-foreground">
            <span>142 payslips will be generated</span>
            <span>Bank file (NACH/APS) ready</span>
          </div>
          <Progress value={100} className="mt-2" />
        </div>
      </div>
    </div>
  );
}
