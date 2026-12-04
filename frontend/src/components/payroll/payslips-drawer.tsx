"use client";

import * as React from "react";
import { Download, Mail, Loader2, Eye, FileText, Files } from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { PayrollRun, Payslip, PayslipBatch } from "@/lib/types";
import { formatINR } from "@/lib/format";
import { apiFetch } from "@/lib/api";
import { toast } from "@/lib/toast";
import { SalarySlipModal } from "@/components/payroll/salary-slip-modal";
import { downloadPayslipPdf, downloadAllPayslipsPdf, payslipToPdfBase64 } from "@/lib/pdf";

interface EmailResult {
  sentCount: number;
  failedCount: number;
  errors: { email: string; reason: string }[];
}

export function PayslipsDrawer({
  run,
  open,
  onOpenChange,
}: {
  run: PayrollRun | null;
  open: boolean;
  onOpenChange: (v: boolean) => void;
}) {
  const [batch, setBatch] = React.useState<PayslipBatch | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [selected, setSelected] = React.useState<Payslip | null>(null);
  const [slipOpen, setSlipOpen] = React.useState(false);
  const [dispatching, setDispatching] = React.useState(false);
  const [emailingId, setEmailingId] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!open || !run) return;
    let mounted = true;
    setLoading(true);
    apiFetch<PayslipBatch>(`/api/payroll/${run.id}/payslips/generate`, {
      method: "POST",
      body: "{}",
    })
      .then((res) => {
        if (mounted) setBatch(res);
      })
      .catch(() => {
        if (mounted) setBatch(null);
        toast("Could not generate payslips — check backend", "error");
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [open, run]);

  const downloadNEFT = async () => {
    if (!batch || !run) return;
    const header = ["Employee Name", "Bank Account", "IFSC", "Net Payable Amount", "Narration"];
    const narration = `SALARY ${batch.period.toUpperCase()} 2020 TECHNOLOGIES`;
    const rows = batch.employees.map((p) => [
      p.name,
      p.bankAccount || "",
      p.ifsc || "",
      p.netPay,
      narration,
    ]);
    const csv = [header, ...rows]
      .map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `Bank_NEFT_${batch.period.replace(/\s+/g, "_")}.csv`;
    a.click();
    URL.revokeObjectURL(url);

    try {
      await apiFetch(`/api/payroll/${run.id}/payslips/notify`, {
        method: "POST",
        body: JSON.stringify({ type: "neft" }),
      });
    } catch {}
    toast("Bank NEFT CSV downloaded");
  };

  const handleEmailResult = (res: EmailResult, total: number) => {
    if (res.sentCount > 0) {
      toast(
        `Sent ${res.sentCount} of ${total} payslips from Salaryslips@2020technologies.in`
      );
    }
    if (res.failedCount > 0) {
      const reason = res.errors?.[0]?.reason ?? "unknown error";
      toast(`Failed to send ${res.failedCount} payslip(s): ${reason}`, "error");
    }
  };

  const CHUNK_SIZE = 5;

  const emailAll = async () => {
    if (!batch || !run) return;
    setDispatching(true);
    try {
      const items = await Promise.all(
        batch.employees.map(async (p) => {
          const { fileName, base64 } = await payslipToPdfBase64(p, batch.period);
          return {
            employeeId: p.employeeId,
            employeeCode: p.employeeCode,
            name: p.name,
            pdfBase64: base64,
            fileName,
          };
        })
      );

      let sentCount = 0;
      let failedCount = 0;
      const errors: { email: string; reason: string }[] = [];

      for (let i = 0; i < items.length; i += CHUNK_SIZE) {
        const chunk = items.slice(i, i + CHUNK_SIZE);
        const res = await apiFetch<EmailResult>("/api/payroll/email-payslips", {
          method: "POST",
          body: JSON.stringify({ period: batch.period, items: chunk }),
        });
        sentCount += res.sentCount ?? 0;
        failedCount += res.failedCount ?? 0;
        if (res.errors?.length) errors.push(...res.errors);
      }

      if (sentCount > 0) {
        toast(
          `Sent ${sentCount} of ${items.length} payslips from Salaryslips@2020technologies.in`
        );
      }
      if (failedCount > 0) {
        const reason = errors[0]?.reason ?? "unknown error";
        toast(`Failed to send ${failedCount} payslip(s): ${reason}`, "error");
      }
    } catch (e: any) {
      toast(e?.message ?? "Email dispatch failed — check backend", "error");
    } finally {
      setDispatching(false);
    }
  };

  const emailOne = async (p: Payslip) => {
    if (!batch) return;
    setEmailingId(p.employeeId);
    try {
      const { fileName, base64 } = await payslipToPdfBase64(p, batch.period);
      const res = await apiFetch<EmailResult>("/api/payroll/email-payslips", {
        method: "POST",
        body: JSON.stringify({
          period: batch.period,
          items: [
            {
              employeeId: p.employeeId,
              employeeCode: p.employeeCode,
              name: p.name,
              pdfBase64: base64,
              fileName,
            },
          ],
        }),
      });
      handleEmailResult(res, 1);
    } catch (e: any) {
      toast(e?.message ?? "Email failed — check backend", "error");
    } finally {
      setEmailingId(null);
    }
  };

  const openSlip = (p: Payslip) => {
    setSelected(p);
    setSlipOpen(true);
  };

  const downloadAll = () => {
    if (!batch || !batch.employees.length) return;
    downloadAllPayslipsPdf(batch.employees, batch.period);
    toast("Downloaded all payslips as PDF");
  };

  return (
    <>
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent className="max-w-xl">
          <SheetHeader>
            <SheetTitle className="flex items-center gap-2">
              <FileText className="h-4 w-4 text-muted-foreground" strokeWidth={1.5} />
              Generated Payslips
            </SheetTitle>
            <SheetDescription>
              {run?.period ?? ""} · {batch?.count ?? 0} employees
            </SheetDescription>
          </SheetHeader>

          <div className="mt-4 flex gap-2">
            <Button
              variant="outline"
              className="flex-1"
              disabled={!batch || loading}
              onClick={downloadNEFT}
            >
              <Download className="h-4 w-4" strokeWidth={1.5} />
              NEFT CSV
            </Button>
            <Button
              variant="outline"
              className="flex-1"
              disabled={!batch || !batch.employees.length || loading}
              onClick={downloadAll}
            >
              <Files className="h-4 w-4" strokeWidth={1.5} />
              Download All PDF
            </Button>
            <Button
              className="flex-1"
              disabled={!batch || loading || dispatching}
              onClick={emailAll}
            >
              {dispatching ? (
                <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.5} />
              ) : (
                <Mail className="h-4 w-4" strokeWidth={1.5} />
              )}
              Email All
            </Button>
          </div>

          <div className="mt-4 flex-1 overflow-y-auto">
            {loading ? (
              <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
                <Loader2 className="h-5 w-5 animate-spin" strokeWidth={1.5} />
                <span className="mt-2 text-[12px]">Generating payslips…</span>
              </div>
            ) : !batch ? (
              <div className="py-12 text-center text-[12px] text-muted-foreground">
                No payslips available.
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Employee</TableHead>
                    <TableHead className="text-right">Gross</TableHead>
                    <TableHead className="text-right">Deductions</TableHead>
                    <TableHead className="text-right">Net Pay</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="w-20" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {batch.employees.map((p) => (
                    <TableRow key={p.employeeId}>
                      <TableCell>
                        <div className="text-[13px] font-medium">{p.name}</div>
                        <div className="text-[11px] text-muted-foreground">
                          {p.employeeCode} · {p.department}
                        </div>
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatINR(p.earnings.grossEarnings)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums text-[#B45309]">
                        {formatINR(p.deductions.totalDeductions)}
                      </TableCell>
                      <TableCell className="text-right font-semibold tabular-nums">
                        {formatINR(p.netPay)}
                      </TableCell>
                      <TableCell>
                        <Badge variant="success">{p.status}</Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 text-accent hover:bg-[#EFF6FF]"
                            title="Email PDF"
                            disabled={emailingId === p.employeeId}
                            onClick={() => emailOne(p)}
                          >
                            {emailingId === p.employeeId ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.5} />
                            ) : (
                              <Mail className="h-3.5 w-3.5" strokeWidth={1.5} />
                            )}
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 text-accent hover:bg-[#EFF6FF]"
                            title="Download PDF"
                            onClick={() => downloadPayslipPdf(p, batch.period)}
                          >
                            <Download className="h-3.5 w-3.5" strokeWidth={1.5} />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-7 text-accent hover:bg-[#EFF6FF]"
                            onClick={() => openSlip(p)}
                          >
                            <Eye className="h-3.5 w-3.5" strokeWidth={1.5} />
                            View
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </div>
        </SheetContent>
      </Sheet>

      <SalarySlipModal
        payslip={selected}
        period={batch?.period ?? run?.period ?? ""}
        open={slipOpen}
        onOpenChange={setSlipOpen}
      />
    </>
  );
}
