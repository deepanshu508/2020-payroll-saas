"use client";

import * as React from "react";
import { Save, Download, Eye, FileText, Loader2 } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import type { Payslip } from "@/lib/types";
import { formatINR } from "@/lib/format";
import { toast } from "@/lib/toast";
import { SalarySlipModal } from "@/components/payroll/salary-slip-modal";
import { downloadPayslipPdf } from "@/lib/pdf";
import {
  useUser,
  fullName,
  initialsOf,
  type BankDetails,
} from "@/lib/user-context";

const ROLE_LABELS: Record<string, string> = {
  HR_ADMIN: "HR Admin",
  PAYROLL_MANAGER: "Payroll Manager",
  EMPLOYEE: "Employee",
};

function bankToText(bank: BankDetails): string {
  return [bank.bankName, bank.accountNumber].filter(Boolean).join(" · ");
}

function textToBank(text: string, previous: BankDetails): BankDetails {
  const parts = text.split("·").map((s) => s.trim());
  return {
    bankName: parts[0] ?? "",
    accountNumber: parts[1] ?? "",
    ifsc: previous.ifsc,
    accountHolder: previous.accountHolder,
  };
}

export default function MyProfilePage() {
  const { profile, save } = useUser();
  const [form, setForm] = React.useState({
    firstName: profile.firstName,
    lastName: profile.lastName,
    email: profile.email,
    phone: profile.phone,
    pan: profile.pan,
    uan: profile.uan,
    pfNumber: profile.pfNumber,
    bank: bankToText(profile.bank),
  });
  const [saving, setSaving] = React.useState(false);
  const [selected, setSelected] = React.useState<Payslip | null>(null);
  const [slipOpen, setSlipOpen] = React.useState(false);

  React.useEffect(() => {
    setForm({
      firstName: profile.firstName,
      lastName: profile.lastName,
      email: profile.email,
      phone: profile.phone,
      pan: profile.pan,
      uan: profile.uan,
      pfNumber: profile.pfNumber,
      bank: bankToText(profile.bank),
    });
  }, [profile]);

  const set = (key: keyof typeof form, value: string) =>
    setForm((f) => ({ ...f, [key]: value }));

  const handleSave = async () => {
    setSaving(true);
    try {
      await save({
        firstName: form.firstName,
        lastName: form.lastName,
        email: form.email,
        phone: form.phone,
        pan: form.pan,
        uan: form.uan,
        pfNumber: form.pfNumber,
        bank: textToBank(form.bank, profile.bank),
      });
      toast("Profile saved");
    } catch (e: any) {
      toast(e?.message ?? "Could not save profile", "error");
    } finally {
      setSaving(false);
    }
  };

  const name = fullName(profile);
  const initials = initialsOf(name);
  const role = ROLE_LABELS[profile.role] ?? profile.role;
  const payslips = profile.payslips;

  return (
    <div>
      <PageHeader
        title="My Profile"
        description="Personal, job and statutory details"
        actions={
          <Button onClick={handleSave} disabled={saving}>
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.5} />
            ) : (
              <Save className="h-4 w-4" strokeWidth={1.5} />
            )}
            Save Changes
          </Button>
        }
      />

      <div className="mb-4 flex items-center gap-3 rounded-lg border border-slate-200 bg-white p-4">
        <Avatar className="h-12 w-12">
          <AvatarFallback className="text-[14px]">{initials}</AvatarFallback>
        </Avatar>
        <div>
          <div className="text-[15px] font-semibold">{name}</div>
          <div className="text-[12px] text-muted-foreground">
            {role} · {profile.employeeId}
          </div>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle>Personal Information</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field
                label="First name"
                value={form.firstName}
                onChange={(v) => set("firstName", v)}
              />
              <Field
                label="Last name"
                value={form.lastName}
                onChange={(v) => set("lastName", v)}
              />
              <Field
                label="Email"
                value={form.email}
                onChange={(v) => set("email", v)}
              />
              <Field
                label="Phone"
                value={form.phone}
                onChange={(v) => set("phone", v)}
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle>Bank &amp; Statutory</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="PAN" value={form.pan} onChange={(v) => set("pan", v)} />
              <Field label="UAN" value={form.uan} onChange={(v) => set("uan", v)} />
              <Field
                label="PF Number"
                value={form.pfNumber}
                onChange={(v) => set("pfNumber", v)}
              />
              <Field label="Bank" value={form.bank} onChange={(v) => set("bank", v)} />
            </div>
          </CardContent>
        </Card>
      </div>

      <Card className="mt-4">
        <CardHeader className="flex-row items-center justify-between space-y-0 pb-3">
          <CardTitle className="flex items-center gap-1.5">
            <FileText className="h-4 w-4 text-muted-foreground" strokeWidth={1.5} />
            My Payslips
          </CardTitle>
        </CardHeader>
        <CardContent>
          {payslips.length === 0 ? (
            <p className="py-6 text-center text-[12px] text-muted-foreground">
              No payslips yet.
            </p>
          ) : (
            <div className="divide-y divide-slate-200">
              {payslips.map((p) => (
                <div key={p.id ?? p.employeeId} className="flex items-center justify-between py-2.5">
                  <div>
                    <div className="text-[13px] font-medium">{p.period ?? "Payslip"}</div>
                    <div className="text-[11px] text-muted-foreground">
                      Net {formatINR(p.netPay)}
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7"
                      title="Download PDF"
                      onClick={() => downloadPayslipPdf(p, p.period ?? "")}
                    >
                      <Download className="h-3.5 w-3.5" strokeWidth={1.5} />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 text-accent hover:bg-[#EFF6FF]"
                      onClick={() => {
                        setSelected(p);
                        setSlipOpen(true);
                      }}
                    >
                      <Eye className="h-3.5 w-3.5" strokeWidth={1.5} />
                      View
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <SalarySlipModal
        payslip={selected}
        period={selected?.period ?? ""}
        open={slipOpen}
        onOpenChange={setSlipOpen}
      />
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      <Input value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}
