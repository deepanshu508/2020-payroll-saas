"use client";

import * as React from "react";
import { Save, Download, Eye, FileText } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { CURRENT_USER } from "@/lib/data";
import type { Payslip } from "@/lib/types";
import { formatINR } from "@/lib/format";
import { apiFetch } from "@/lib/api";
import { SalarySlipModal } from "@/components/payroll/salary-slip-modal";
import { downloadPayslipPdf } from "@/lib/pdf";

export default function MyProfilePage() {
  const [payslips, setPayslips] = React.useState<Payslip[]>([]);
  const [selected, setSelected] = React.useState<Payslip | null>(null);
  const [slipOpen, setSlipOpen] = React.useState(false);

  React.useEffect(() => {
    apiFetch<{ data: Payslip[] }>("/api/payroll/mine/payslips")
      .then((res) => setPayslips(res.data ?? []))
      .catch(() => setPayslips([]));
  }, []);

  return (
    <div>
      <PageHeader
        title="My Profile"
        description="Personal, job and statutory details"
        actions={
          <Button>
            <Save className="h-4 w-4" strokeWidth={1.5} />
            Save Changes
          </Button>
        }
      />

      <div className="mb-4 flex items-center gap-3 rounded-lg border border-slate-200 bg-white p-4">
        <Avatar className="h-12 w-12">
          <AvatarFallback className="text-[14px]">RS</AvatarFallback>
        </Avatar>
        <div>
          <div className="text-[15px] font-semibold">{CURRENT_USER.name}</div>
          <div className="text-[12px] text-muted-foreground">
            {CURRENT_USER.role} · {CURRENT_USER.employeeId}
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
              <Field label="First name" value="Rajeev" />
              <Field label="Last name" value="Sharma" />
              <Field label="Email" value={CURRENT_USER.email} />
              <Field label="Phone" value="+91 98100 11223" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle>Bank &amp; Statutory</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="PAN" value="AKXPS2345L" />
              <Field label="UAN" value="100482913344" />
              <Field label="PF Number" value="HR/DL/2020/0001" />
              <Field label="Bank" value="HDFC Bank · XXXX1234" />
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

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      <Input defaultValue={value} />
    </div>
  );
}
