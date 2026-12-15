"use client";

import * as React from "react";
import { Loader2, TrendingDown, TrendingUp } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import type { Employee } from "@/lib/types";
import { formatINR } from "@/lib/format";
import { apiFetch } from "@/lib/api";
import { toast } from "@/lib/toast";

const STATUSES = ["Active", "Probation", "On Notice", "Resigned"];

function estimateMonthlyTds(annualCtc: number) {
  const standardDeduction = 50000;
  const sec80C = Math.min(150000, annualCtc * 0.05);
  const taxable = Math.max(0, annualCtc - standardDeduction - sec80C);
  let tax = 0;
  if (taxable > 250000) tax += Math.min(taxable - 250000, 250000) * 0.05;
  if (taxable > 500000) tax += Math.min(taxable - 500000, 500000) * 0.2;
  if (taxable > 1000000) tax += (taxable - 1000000) * 0.3;
  return Math.round(tax / 12);
}

// Mirrors the backend lib/salary computeSalary (Basic ₹15,000, HRA 40% of the
// post-Basic-and-₹1,800 amount, Employer PF ₹1,800 when "With PF").
function previewSalary(ctc: number, pfEnabled = true) {
  const monthlyCtc = Math.max(
    16800,
    ctc >= 100000 ? Math.round(ctc / 12) : Math.round(ctc)
  );
  const basic = 15000;
  const hra = Math.round(Math.max(0, monthlyCtc - basic - 1800) * 0.4);
  const employerPf = pfEnabled ? 1800 : 0;
  const special = Math.max(0, monthlyCtc - basic - hra - employerPf);
  const gross = basic + hra + special;
  const epf = pfEnabled ? Math.round(Math.min(basic, 15000) * 0.12) : 0;
  const esic = gross <= 21000 ? Math.round(gross * 0.0075) : 0;
  const pt = 200;
  const tds = estimateMonthlyTds(ctc);
  const net = gross - epf - esic - pt - tds;
  return { gross, basic, hra, special, employerPf, epf, esic, net };
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
      {children}
    </div>
  );
}

export function EditEmployeeDialog({
  employee,
  open,
  onOpenChange,
  onSaved,
}: {
  employee: Employee | null;
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onSaved: () => void;
}) {
  const [firstName, setFirstName] = React.useState("");
  const [lastName, setLastName] = React.useState("");
  const [employeeCode, setEmployeeCode] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [department, setDepartment] = React.useState("");
  const [designation, setDesignation] = React.useState("");
  const [status, setStatus] = React.useState("Active");
  const [joiningDate, setJoiningDate] = React.useState("");
  const [pan, setPan] = React.useState("");
  const [uan, setUan] = React.useState("");
  const [bankAccount, setBankAccount] = React.useState("");
  const [ifsc, setIfsc] = React.useState("");

  const [newCtc, setNewCtc] = React.useState<number>(0);
  const [pfEnabled, setPfEnabled] = React.useState<boolean>(true);
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    if (!employee) return;
    setFirstName(employee.firstName);
    setLastName(employee.lastName);
    setEmployeeCode(employee.employeeCode);
    setEmail(employee.email);
    setPhone(employee.phone);
    setDepartment(employee.department);
    setDesignation(employee.designation);
    setStatus(employee.status);
    setJoiningDate(employee.dateOfJoining);
    setPan(employee.statutory.pan);
    setUan(employee.statutory.uan);
    setBankAccount(employee.bank.accountNumber);
    setIfsc(employee.bank.ifsc);
    setNewCtc(employee.salary.annualCTC);
    setPfEnabled(employee.pfEnabled ?? true);
  }, [employee]);

  const currentCtc = employee?.salary.annualCTC ?? 0;
  const ctcChanged = newCtc !== currentCtc;
  const pfChanged = pfEnabled !== (employee?.pfEnabled ?? true);
  const preview = previewSalary(newCtc || 0, pfEnabled);
  const delta = newCtc - currentCtc;

  const quickAdjust = (pct: number) => {
    setNewCtc(Math.round(currentCtc * (1 + pct)));
  };

  const save = async () => {
    if (!employee) return;
    setSaving(true);
    try {
      await apiFetch(`/api/employees/${employee.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          firstName,
          lastName,
          employeeCode,
          email,
          phone,
          department,
          designation,
          status,
          joiningDate,
          pan,
          uan,
          bankAccount,
          ifsc,
          ctc: ctcChanged ? newCtc : undefined,
          pfEnabled: pfChanged ? pfEnabled : undefined,
        }),
      });
      toast(ctcChanged || pfChanged ? "Employee & salary updated" : "Employee updated");
      onSaved();
      onOpenChange(false);
    } catch (e: any) {
      toast(e?.message ?? "Update failed", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Edit Employee</DialogTitle>
          <DialogDescription>
            {employee
              ? `${employee.firstName} ${employee.lastName} · ${employee.employeeCode}`
              : ""}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5 pr-1">
          {/* Personal & Job details */}
          <div className="space-y-3">
            <SectionTitle>Personal &amp; Job Details</SectionTitle>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>First name</Label>
                <Input value={firstName} onChange={(e) => setFirstName(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label>Last name</Label>
                <Input value={lastName} onChange={(e) => setLastName(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label>Employee Code</Label>
                <Input
                  value={employeeCode}
                  onChange={(e) => setEmployeeCode(e.target.value)}
                  placeholder="e.g., 392 or EMP-001"
                />
              </div>
              <div className="space-y-1">
                <Label>Email</Label>
                <Input value={email} onChange={(e) => setEmail(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label>Phone</Label>
                <Input value={phone} onChange={(e) => setPhone(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label>Department</Label>
                <Input value={department} onChange={(e) => setDepartment(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label>Designation</Label>
                <Input value={designation} onChange={(e) => setDesignation(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label>Status</Label>
                <Select value={status} onValueChange={setStatus}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {STATUSES.map((s) => (
                      <SelectItem key={s} value={s}>
                        {s}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label>Date of joining</Label>
                <Input
                  type="date"
                  value={joiningDate}
                  onChange={(e) => setJoiningDate(e.target.value)}
                />
              </div>
            </div>
          </div>

          {/* Statutory & Bank */}
          <div className="space-y-3">
            <SectionTitle>Statutory &amp; Bank</SectionTitle>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>PAN</Label>
                <Input value={pan} onChange={(e) => setPan(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label>UAN</Label>
                <Input value={uan} onChange={(e) => setUan(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label>Bank account</Label>
                <Input value={bankAccount} onChange={(e) => setBankAccount(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label>IFSC</Label>
                <Input value={ifsc} onChange={(e) => setIfsc(e.target.value)} />
              </div>
            </div>
          </div>

          <Separator />

          {/* Salary & CTC Revision */}
          <div className="space-y-3">
            <SectionTitle>Salary &amp; CTC Revision</SectionTitle>

            <div className="flex items-center justify-between rounded-md bg-[#F1F5F9] px-3 py-2">
              <div>
                <div className="text-[11px] text-muted-foreground">Current CTC</div>
                <div className="text-[15px] font-semibold tabular-nums">
                  {formatINR(currentCtc)}
                </div>
              </div>
              {ctcChanged && (
                <div
                  className={`flex items-center gap-1 text-[12px] font-medium ${
                    delta > 0 ? "text-[#15803D]" : "text-[#B91C1C]"
                  }`}
                >
                  {delta > 0 ? (
                    <TrendingUp className="h-3.5 w-3.5" strokeWidth={1.5} />
                  ) : (
                    <TrendingDown className="h-3.5 w-3.5" strokeWidth={1.5} />
                  )}
                  {delta > 0 ? "+" : ""}
                  {formatINR(delta)}
                </div>
              )}
            </div>

            <div className="space-y-1">
              <Label>New CTC (₹ / year)</Label>
              <Input
                type="number"
                inputMode="numeric"
                value={newCtc || ""}
                onChange={(e) => setNewCtc(Number(e.target.value))}
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => quickAdjust(0.05)}>
                +5%
              </Button>
              <Button type="button" variant="outline" size="sm" onClick={() => quickAdjust(0.1)}>
                +10%
              </Button>
              <Button type="button" variant="outline" size="sm" onClick={() => quickAdjust(-0.05)}>
                -5%
              </Button>
              <span className="text-[11px] text-muted-foreground">
                or type a custom amount above
              </span>
            </div>

            <div className="space-y-1">
              <Label>PF Applicability</Label>
              <Select
                value={pfEnabled ? "with" : "without"}
                onValueChange={(v) => setPfEnabled(v === "with")}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="with">With PF (Default)</SelectItem>
                  <SelectItem value="without">Without PF</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Live preview */}
            <div className="rounded-md border border-slate-200 bg-[#F8FAFC] p-3">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Revised monthly preview
              </div>
              <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1.5 text-[12px]">
                <div className="flex justify-between text-muted-foreground">
                  <span>Basic (₹15,000)</span>
                  <span className="tabular-nums">{formatINR(preview.basic)}</span>
                </div>
                <div className="flex justify-between text-muted-foreground">
                  <span>HRA (40% of remaining)</span>
                  <span className="tabular-nums">{formatINR(preview.hra)}</span>
                </div>
                <div className="flex justify-between text-muted-foreground">
                  <span>Special Allowance</span>
                  <span className="tabular-nums">{formatINR(preview.special)}</span>
                </div>
                <div className="flex justify-between text-muted-foreground">
                  <span>Employer PF</span>
                  <span className="tabular-nums">{formatINR(preview.employerPf)}</span>
                </div>
                <div className="flex justify-between text-muted-foreground">
                  <span>Gross Monthly</span>
                  <span className="tabular-nums">{formatINR(preview.gross)}</span>
                </div>
              </div>
              <div className="mt-2 border-t border-slate-200 pt-2">
                <div className="flex items-center justify-between">
                  <span className="text-[12px] text-muted-foreground">Gross Pay</span>
                  <span className="text-[13px] font-semibold tabular-nums">
                    {formatINR(preview.gross)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[12px] text-muted-foreground">
                    Net Pay (after PF · ESIC · PT · TDS)
                  </span>
                  <span className="text-[13px] font-semibold tabular-nums text-[#15803D]">
                    {formatINR(preview.net)}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={save} disabled={saving} variant="accent">
            {saving ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.5} />
                Saving…
              </>
            ) : (
              "Save changes"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
