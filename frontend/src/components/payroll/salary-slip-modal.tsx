"use client";

import * as React from "react";
import { Printer, Download } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import type { Payslip } from "@/lib/types";
import { formatINR, formatDate, numberToIndianWords } from "@/lib/format";
import { downloadPayslipPdf } from "@/lib/pdf";

const COMPANY = {
  name: "2020 Technologies Pvt. Ltd.",
  domain: "app.2020technologies.in",
  cin: "U72900HR2018PTC074521",
  pfCode: "HR/DL/2020",
  esicCode: "31-00-2020",
  address: "Unit 402, Tower B, Cyber Park, Sector 39, Gurugram, Haryana 122001",
};

function Line({
  label,
  value,
  strong,
  negative,
}: {
  label: string;
  value: number;
  strong?: boolean;
  negative?: boolean;
}) {
  return (
    <div
      className={`flex items-center justify-between py-1 text-[12px] ${
        strong ? "border-t border-slate-300 font-semibold text-foreground" : ""
      }`}
    >
      <span className="text-[#475569]">{label}</span>
      <span
        className={`tabular-nums ${
          strong ? "font-semibold text-foreground" : negative ? "text-[#B91C1C]" : "text-foreground"
        }`}
      >
        {negative ? "-" : ""}
        {formatINR(value)}
      </span>
    </div>
  );
}

export function SalarySlipModal({
  payslip,
  period,
  open,
  onOpenChange,
}: {
  payslip: Payslip | null;
  period: string;
  open: boolean;
  onOpenChange: (v: boolean) => void;
}) {
  if (!payslip) return null;

  const e = payslip.earnings;
  const d = payslip.deductions;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto p-0">
        <div id="payslip-print" className="p-6">
          {/* Company header */}
          <div className="border-b-2 border-slate-800 pb-4 text-center">
            <h2 className="text-[18px] font-bold tracking-tight text-[#0F172A]">
              {COMPANY.name}
            </h2>
            <p className="text-[11px] text-[#475569]">{COMPANY.address}</p>
            <p className="mt-1 text-[11px] text-[#475569]">
              CIN: {COMPANY.cin} · PF: {COMPANY.pfCode} · ESIC: {COMPANY.esicCode}
            </p>
            <p className="mt-2 text-[14px] font-semibold uppercase tracking-wide text-[#0F172A]">
              Salary Slip — {period}
            </p>
          </div>

          {/* Employee details */}
          <div className="mt-4 grid grid-cols-2 gap-x-6 gap-y-1.5 text-[11px] sm:grid-cols-3">
            <Detail label="Employee" value={payslip.name} />
            <Detail label="Employee ID" value={payslip.employeeCode} />
            <Detail label="Designation" value={payslip.designation} />
            <Detail label="Department" value={payslip.department} />
            <Detail label="Date of Joining" value={formatDate(payslip.dateOfJoining)} />
            <Detail label="PAN" value={payslip.pan} />
            <Detail label="UAN (PF)" value={payslip.uan} />
            <Detail label="ESIC No." value={payslip.esicNumber || "—"} />
            <Detail label="Bank & IFSC" value={`${payslip.bankName || ""} ${payslip.ifsc}`} />
            <Detail label="Bank Account" value={payslip.bankAccount} />
            <Detail label="Paid Days / LOP" value={`${payslip.paidDays} / ${payslip.lopDays}`} />
          </div>

          {/* Earnings / Deductions ledger */}
          <div className="mt-5 grid grid-cols-1 gap-6 sm:grid-cols-2">
            <div>
              <div className="rounded-t-md bg-[#F1F5F9] px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#0F172A]">
                Earnings
              </div>
              <div className="rounded-b-md border border-slate-200 border-t-0 px-3 py-2">
                <Line label="Basic Salary" value={e.basic} />
                <Line label="House Rent Allowance (HRA)" value={e.hra} />
                <Line label="Special Allowance" value={e.specialAllowance} />
                <Line label="Conveyance Allowance" value={e.conveyance} />
                <Line label="Medical Allowance" value={e.medicalAllowance} />
                {e.otherAllowance > 0 && <Line label="Other Allowance" value={e.otherAllowance} />}
                <Line label="Gross Earnings" value={e.grossEarnings} strong />
              </div>
            </div>
            <div>
              <div className="rounded-t-md bg-[#F1F5F9] px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#0F172A]">
                Deductions
              </div>
              <div className="rounded-b-md border border-slate-200 border-t-0 px-3 py-2">
                <Line label="Employee EPF (12%)" value={d.epf} negative />
                <Line label="ESIC (0.75%)" value={d.esic} negative />
                <Line label="Professional Tax (PT)" value={d.pt} negative />
                <Line label="Income Tax (TDS)" value={d.tds} negative />
                {d.lop > 0 && <Line label="LOP Deduction" value={d.lop} negative />}
                <Line label="Total Deductions" value={d.totalDeductions} strong negative />
              </div>
            </div>
          </div>

          {/* Net payable */}
          <div className="mt-5 flex items-center justify-between rounded-lg border border-slate-800 bg-[#0F172A] px-4 py-3 text-white">
            <div>
              <div className="text-[11px] uppercase tracking-wider text-white/70">
                Net Payable
              </div>
              <div className="text-[11px] italic text-white/70">
                {numberToIndianWords(payslip.netPay)}
              </div>
            </div>
            <div className="text-[22px] font-bold tabular-nums">{formatINR(payslip.netPay)}</div>
          </div>

          <p className="mt-4 text-center text-[10px] italic text-[#64748B]">
            This is a computer-generated payslip and does not require a physical signature.
          </p>
        </div>

        {/* Footer actions (hidden on print) */}
        <div className="border-t border-slate-200 px-6 py-3 print:hidden">
          <DialogHeader className="hidden">
            <DialogTitle>Salary Slip</DialogTitle>
          </DialogHeader>
          <div className="flex gap-2">
            <Button
              variant="outline"
              className="flex-1"
              onClick={() => downloadPayslipPdf(payslip, period)}
            >
              <Download className="h-4 w-4" strokeWidth={1.5} />
              Download PDF
            </Button>
            <Button className="flex-1" onClick={() => window.print()}>
              <Printer className="h-4 w-4" strokeWidth={1.5} />
              Print Slip
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col">
      <span className="text-[10px] uppercase tracking-wider text-[#64748B]">{label}</span>
      <span className="text-[12px] font-medium text-[#0F172A]">{value || "—"}</span>
    </div>
  );
}
