"use client";

import * as React from "react";
import { Search, Loader2, Download, Calculator } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { apiFetch } from "@/lib/api";
import { toast } from "@/lib/toast";
import { istMonth } from "@/lib/ist";
import type { Payslip } from "@/lib/types";
import { downloadPayslipPdf } from "@/lib/pdf";
import {
  computeBackdatedBreakup,
  daysInMonth,
  lastDayOfMonth,
  monthLabel,
} from "@/lib/backdated-payslip";

interface BackdatedForm {
  employeeId: string | null;
  employeeCode: string;
  name: string;
  designation: string;
  department: string;
  dateOfJoining: string;
  pan: string;
  uan: string;
  bankAccount: string;
  ifsc: string;
  bankName: string;
  month: string; // YYYY-MM
  paymentDate: string; // YYYY-MM-DD
  paidDays: number;
  lopDays: number;
  monthlyCtc: number;
  basic: number;
  hra: number;
  specialAllowance: number;
  bonus: number;
  employeePf: number;
  employerPf: number;
  esic: number;
  pt: number;
  tds: number;
  medicalAllowance: number;
  lopDeduction: number;
  otherDeductions: number;
}

function num(v: string): number {
  if (v === "") return 0;
  const n = Number(v);
  return Number.isFinite(n) ? Math.max(0, n) : 0;
}

const emptyForm = (): BackdatedForm => ({
  employeeId: null,
  employeeCode: "",
  name: "",
  designation: "",
  department: "",
  dateOfJoining: "",
  pan: "",
  uan: "",
  bankAccount: "",
  ifsc: "",
  bankName: "",
  month: istMonth(),
  paymentDate: lastDayOfMonth(istMonth()),
  paidDays: daysInMonth(istMonth()),
  lopDays: 0,
  monthlyCtc: 0,
  basic: 0,
  hra: 0,
  specialAllowance: 0,
  bonus: 0,
  employeePf: 0,
  employerPf: 0,
  esic: 0,
  pt: 0,
  tds: 0,
  medicalAllowance: 0,
  lopDeduction: 0,
  otherDeductions: 0,
});

export function BackdatedPayslipModal({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
}) {
  const [form, setForm] = React.useState<BackdatedForm>(emptyForm);
  const [employees, setEmployees] = React.useState<any[]>([]);
  const [search, setSearch] = React.useState("");
  const [mode, setMode] = React.useState<"select" | "manual">("select");
  const [lopManual, setLopManual] = React.useState(false);
  const [saving, setSaving] = React.useState(false);

  const set = <K extends keyof BackdatedForm>(key: K, value: BackdatedForm[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  // Load employees for the searchable dropdown.
  React.useEffect(() => {
    if (!open) return;
    let mounted = true;
    apiFetch<{ data: any[] }>("/api/employees")
      .then((res) => {
        if (mounted) setEmployees(Array.isArray(res.data) ? res.data : []);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [open]);

  // Reset the form whenever the modal is (re)opened.
  React.useEffect(() => {
    if (open) {
      setForm(emptyForm());
      setSearch("");
      setMode("select");
      setLopManual(false);
    }
  }, [open]);

  const totalDays = daysInMonth(form.month);
  const grossEarnings =
    form.basic + form.hra + form.specialAllowance + form.bonus + form.medicalAllowance;
  const totalDeductions =
    form.employeePf + form.esic + form.pt + form.tds + form.lopDeduction + form.otherDeductions;
  const netPay = Math.max(0, Math.round(grossEarnings - totalDeductions));
  const period = monthLabel(form.month);

  const autoLop = (gross: number, lop: number, total: number) =>
    total > 0 ? Math.round((gross * lop) / total) : 0;

  // Auto-derive the LOP deduction whenever LOP days, total days, or earnings
  // change — unless the HR has manually overridden the LOP amount.
  React.useEffect(() => {
    if (lopManual) return;
    const total = daysInMonth(form.month);
    const gross =
      form.basic + form.hra + form.specialAllowance + form.bonus + form.medicalAllowance;
    setForm((f) => ({
      ...f,
      lopDeduction: autoLop(gross, f.lopDays, total),
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    form.lopDays,
    form.month,
    form.basic,
    form.hra,
    form.specialAllowance,
    form.bonus,
    form.medicalAllowance,
    lopManual,
  ]);

  const applyBreakup = (monthlyCtc: number) => {
    const b = computeBackdatedBreakup(monthlyCtc);
    setForm((f) => {
      const total = daysInMonth(f.month);
      const lop = Math.max(0, Math.min(total, f.lopDays));
      return {
        ...f,
        monthlyCtc,
        basic: b.basic,
        hra: b.hra,
        specialAllowance: b.specialAllowance,
        employeePf: b.employeePf,
        employerPf: b.employerPf,
        bonus: 0,
        esic: 0,
        pt: 0,
        tds: 0,
        medicalAllowance: 0,
        otherDeductions: 0,
        lopDeduction: autoLop(b.grossEarnings, lop, total),
      };
    });
    setLopManual(false);
  };

  const applyEmployee = (e: any) => {
    const annual = Number(e.annualCtc ?? e.salary?.annualCTC ?? 0);
    const monthly = annual > 0 ? Math.round(annual / 12) : 0;
    const b = computeBackdatedBreakup(monthly);
    setForm((f) => {
      const total = daysInMonth(f.month);
      const lop = Math.max(0, Math.min(total, f.lopDays));
      return {
        ...f,
        employeeId: e.id,
        employeeCode: e.employeeCode ?? "",
        name: `${e.firstName ?? ""} ${e.lastName ?? ""}`.trim(),
        designation: e.designation ?? "",
        department: e.department ?? "",
        dateOfJoining: e.dateOfJoining?.slice(0, 10) ?? "",
        pan: e.pan ?? "",
        uan: e.uan ?? "",
        bankAccount: e.accountNumber ?? "",
        ifsc: e.ifsc ?? "",
        bankName: e.bankName ?? "",
        monthlyCtc: monthly,
        basic: b.basic,
        hra: b.hra,
        specialAllowance: b.specialAllowance,
        employeePf: b.employeePf,
        employerPf: b.employerPf,
        bonus: 0,
        esic: 0,
        pt: 0,
        tds: 0,
        medicalAllowance: 0,
        otherDeductions: 0,
        lopDeduction: autoLop(b.grossEarnings, lop, total),
      };
    });
    setLopManual(false);
    setSearch("");
    setMode("select");
  };

  const handleMonthChange = (value: string) => {
    if (!value) return;
    const total = daysInMonth(value);
    setForm((f) => ({
      ...f,
      month: value,
      paymentDate: lastDayOfMonth(value),
      paidDays: total,
      lopDays: 0,
      lopDeduction: 0,
    }));
    setLopManual(false);
  };

  const handleLopDays = (value: string) => {
    const lop = Math.max(0, Math.min(totalDays, num(value)));
    setForm((f) => ({
      ...f,
      lopDays: lop,
      paidDays: Math.max(0, totalDays - lop),
    }));
  };

  const handlePaidDays = (value: string) => {
    const paid = Math.max(0, Math.min(totalDays, num(value)));
    setForm((f) => ({
      ...f,
      paidDays: paid,
      lopDays: Math.max(0, totalDays - paid),
    }));
  };

  const filtered = employees.filter((e) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    const name = `${e.firstName ?? ""} ${e.lastName ?? ""}`.toLowerCase();
    return (
      name.includes(q) ||
      String(e.employeeCode ?? "").toLowerCase().includes(q)
    );
  });

  const buildPayslip = (): Payslip => ({
    employeeId: form.employeeId ?? "",
    employeeCode: form.employeeCode || "MANUAL",
    name: form.name || "Employee",
    department: form.department,
    designation: form.designation,
    dateOfJoining: form.dateOfJoining,
    pan: form.pan,
    uan: form.uan,
    esicNumber: "",
    bankAccount: form.bankAccount,
    ifsc: form.ifsc,
    bankName: form.bankName,
    paidDays: form.paidDays,
    lopDays: form.lopDays,
    earnings: {
      basic: form.basic,
      hra: form.hra,
      specialAllowance: form.specialAllowance,
      conveyance: 0,
      medicalAllowance: form.medicalAllowance,
      otherAllowance: 0,
      bonus: form.bonus,
      grossEarnings,
    },
    deductions: {
      epf: form.employeePf,
      esic: form.esic,
      pt: form.pt,
      tds: form.tds,
      lop: form.lopDeduction,
      other: form.otherDeductions,
      employerPf: form.employerPf,
      totalDeductions,
    },
    netPay,
    status: "Generated",
  });

  const handleSaveAndDownload = async () => {
    if (!form.name.trim()) {
      toast("Please enter or select an employee name", "error");
      return;
    }
    setSaving(true);
    try {
      await apiFetch("/api/payroll/backdated-payslip", {
        method: "POST",
        body: JSON.stringify({
          employeeId: form.employeeId,
          employeeCode: form.employeeCode,
          name: form.name,
          designation: form.designation,
          department: form.department,
          dateOfJoining: form.dateOfJoining || null,
          pan: form.pan,
          uan: form.uan,
          esicNumber: "",
          bankAccount: form.bankAccount,
          ifsc: form.ifsc,
          bankName: form.bankName,
          month: form.month,
          paymentDate: form.paymentDate || null,
          totalDays,
          paidDays: form.paidDays,
          lopDays: form.lopDays,
          basic: form.basic,
          hra: form.hra,
          specialAllowance: form.specialAllowance,
          bonus: form.bonus,
          medicalAllowance: form.medicalAllowance,
          epf: form.employeePf,
          employerPf: form.employerPf,
          esic: form.esic,
          pt: form.pt,
          tds: form.tds,
          lopDeduction: form.lopDeduction,
          otherDeductions: form.otherDeductions,
        }),
      });
      await downloadPayslipPdf(buildPayslip(), period);
      toast("Backdated payslip saved & downloaded");
      onOpenChange(false);
    } catch (e: any) {
      toast(e?.message ?? "Failed to save backdated payslip", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Backdated Payslip</DialogTitle>
          <DialogDescription>
            Generate an official payslip for a past month without disrupting the
            current payroll run.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* -------- Employee selection -------- */}
          <div className="inline-flex w-full items-center rounded-lg bg-[#F1F5F9] p-1">
            <button
              type="button"
              onClick={() => setMode("select")}
              className={cn(
                "flex-1 rounded-md px-3 py-1.5 text-[12px] font-medium transition-colors",
                mode === "select"
                  ? "bg-white text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              Select Employee
            </button>
            <button
              type="button"
              onClick={() => setMode("manual")}
              className={cn(
                "flex-1 rounded-md px-3 py-1.5 text-[12px] font-medium transition-colors",
                mode === "manual"
                  ? "bg-white text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              Manual / Ex-Employee Entry
            </button>
          </div>

          {mode === "select" && (
            <div className="space-y-1.5">
              <Label>Search employee</Label>
              <div className="relative">
                <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" strokeWidth={1.5} />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search by name or employee code…"
                  className="pl-8"
                />
              </div>
              {search && filtered.length > 0 && (
                <div className="max-h-48 overflow-y-auto rounded-md border border-slate-200 bg-white">
                  {filtered.slice(0, 20).map((e) => (
                    <button
                      key={e.id}
                      type="button"
                      onClick={() => applyEmployee(e)}
                      className="block w-full px-3 py-2 text-left text-[13px] hover:bg-[#F8FAFC]"
                    >
                      <span className="font-medium">{e.employeeCode}</span>
                      <span className="text-muted-foreground">
                        {" "}
                        - {e.firstName} {e.lastName}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* -------- Employee details -------- */}
          <div className="grid grid-cols-2 gap-3">
            <Field label="Employee Name">
              <Input
                value={form.name}
                onChange={(e) => set("name", e.target.value)}
                placeholder="Sachin Yadav"
              />
            </Field>
            <Field label="Employee Code">
              <Input
                value={form.employeeCode}
                onChange={(e) => set("employeeCode", e.target.value)}
                placeholder="392"
              />
            </Field>
            <Field label="Designation">
              <Input
                value={form.designation}
                onChange={(e) => set("designation", e.target.value)}
              />
            </Field>
            <Field label="Department">
              <Input
                value={form.department}
                onChange={(e) => set("department", e.target.value)}
              />
            </Field>
            <Field label="Date of Joining">
              <Input
                type="date"
                value={form.dateOfJoining}
                onChange={(e) => set("dateOfJoining", e.target.value)}
              />
            </Field>
            <Field label="PAN / UAN">
              <div className="grid grid-cols-2 gap-2">
                <Input
                  value={form.pan}
                  onChange={(e) => set("pan", e.target.value)}
                  placeholder="PAN"
                />
                <Input
                  value={form.uan}
                  onChange={(e) => set("uan", e.target.value)}
                  placeholder="UAN"
                />
              </div>
            </Field>
            <Field label="Bank Account">
              <Input
                value={form.bankAccount}
                onChange={(e) => set("bankAccount", e.target.value)}
              />
            </Field>
            <Field label="Bank / IFSC">
              <div className="grid grid-cols-2 gap-2">
                <Input
                  value={form.bankName}
                  onChange={(e) => set("bankName", e.target.value)}
                  placeholder="Bank"
                />
                <Input
                  value={form.ifsc}
                  onChange={(e) => set("ifsc", e.target.value)}
                  placeholder="IFSC"
                />
              </div>
            </Field>
          </div>

          {/* -------- Backdate period & dates -------- */}
          <SectionLabel>Backdate Period &amp; Dates</SectionLabel>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Payslip Month & Year">
              <Input
                type="month"
                value={form.month}
                onChange={(e) => handleMonthChange(e.target.value)}
              />
            </Field>
            <Field label="Payslip Issue / Payment Date">
              <Input
                type="date"
                value={form.paymentDate}
                onChange={(e) => set("paymentDate", e.target.value)}
              />
            </Field>
            <Field label="Total Days in Month">
              <Input value={totalDays} readOnly className="bg-[#F8FAFC]" />
            </Field>
            <div className="grid grid-cols-2 gap-2">
              <Field label="Paid Days">
                <Input
                  type="number"
                  min={0}
                  value={form.paidDays || ""}
                  onChange={(e) => handlePaidDays(e.target.value)}
                />
              </Field>
              <Field label="LOP Days">
                <Input
                  type="number"
                  min={0}
                  value={form.lopDays || ""}
                  onChange={(e) => handleLopDays(e.target.value)}
                />
              </Field>
            </div>
          </div>

          {/* -------- Salary breakup -------- */}
          <SectionLabel>Salary Breakup</SectionLabel>
          <div className="rounded-md border border-slate-200 bg-[#F8FAFC] p-3">
            <div className="flex items-end gap-2">
              <div className="flex-1 space-y-1.5">
                <Label>Monthly CTC (₹)</Label>
                <Input
                  type="number"
                  min={0}
                  value={form.monthlyCtc || ""}
                  onChange={(e) => set("monthlyCtc", num(e.target.value))}
                  placeholder="30000"
                />
              </div>
              <Button
                type="button"
                variant="outline"
                onClick={() => applyBreakup(form.monthlyCtc)}
                disabled={form.monthlyCtc <= 0}
              >
                <Calculator className="h-4 w-4" strokeWidth={1.5} />
                Auto-Calculate
              </Button>
            </div>
            <p className="mt-2 text-[11px] text-muted-foreground">
              Basic ₹15,000 (50% if CTC &lt; ₹30,000) · Employer PF ₹1,800 ·
              Employee PF ₹1,800 · HRA 40% of remaining · Special Allowance =
              balance.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <NumField label="Basic Salary" value={form.basic} onChange={(v) => set("basic", v)} />
            <NumField label="HRA" value={form.hra} onChange={(v) => set("hra", v)} />
            <NumField
              label="Special Allowance"
              value={form.specialAllowance}
              onChange={(v) => set("specialAllowance", v)}
            />
            <NumField label="Bonus / Incentive" value={form.bonus} onChange={(v) => set("bonus", v)} />
            <NumField
              label="Employee PF"
              value={form.employeePf}
              onChange={(v) => set("employeePf", v)}
            />
            <NumField
              label="Employer PF"
              value={form.employerPf}
              onChange={(v) => set("employerPf", v)}
            />
            <NumField
              label="LOP Deduction"
              value={form.lopDeduction}
              onChange={(v) => {
                setLopManual(true);
                set("lopDeduction", v);
              }}
            />
            <NumField
              label="Other Deductions"
              value={form.otherDeductions}
              onChange={(v) => set("otherDeductions", v)}
            />
          </div>

          {/* -------- Live summary -------- */}
          <div className="grid grid-cols-3 gap-3">
            <Summary label="Gross Earnings" value={grossEarnings} />
            <Summary label="Total Deductions" value={totalDeductions} negative />
            <Summary label="Net Payable" value={netPay} highlight />
          </div>
        </div>

        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleSaveAndDownload} disabled={saving} variant="accent">
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.5} />
            ) : (
              <Download className="h-4 w-4" strokeWidth={1.5} />
            )}
            Save &amp; Download PDF
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      {children}
    </div>
  );
}

function NumField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
}) {
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      <Input
        type="number"
        min={0}
        value={value || ""}
        onChange={(e) => onChange(num(e.target.value))}
      />
    </div>
  );
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
      {children}
    </div>
  );
}

function Summary({
  label,
  value,
  negative,
  highlight,
}: {
  label: string;
  value: number;
  negative?: boolean;
  highlight?: boolean;
}) {
  return (
    <div
      className={cn(
        "rounded-md border border-slate-200 p-3",
        highlight && "border-[#D1FAE5] bg-[#F0FDF4]"
      )}
    >
      <div className="text-[11px] text-muted-foreground">{label}</div>
      <div
        className={cn(
          "mt-1 text-[15px] font-semibold tabular-nums",
          negative ? "text-[#B45309]" : "text-foreground"
        )}
      >
        ₹{value.toLocaleString("en-IN")}
      </div>
    </div>
  );
}
