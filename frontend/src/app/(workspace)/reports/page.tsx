"use client";

import * as React from "react";
import { Download, Users, UserPlus, UserMinus, IndianRupee, Clock } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

const REPORTS = [
  { id: "1", name: "Headcount Report", desc: "Active, new joiner and exit counts by department", icon: Users },
  { id: "2", name: "Payroll Register", desc: "Gross, deductions and net pay per employee", icon: IndianRupee },
  { id: "3", name: "Attrition Analysis", desc: "Voluntary vs involuntary attrition trends", icon: UserMinus },
  { id: "4", name: "Attendance Summary", desc: "Present, late, leave and absent by day", icon: Clock },
  { id: "5", name: "New Joiner Report", desc: "Onboarding pipeline and joining status", icon: UserPlus },
  { id: "6", name: "Statutory Compliance", desc: "PF, ESIC, PT and TDS filing status", icon: IndianRupee },
];

export default function ReportsPage() {
  return (
    <div>
      <PageHeader
        title="Workforce Reports"
        description="Exportable HR and payroll analytics"
        actions={
          <Button variant="outline">
            <Download className="h-4 w-4" strokeWidth={1.5} />
            Export All
          </Button>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {REPORTS.map((r) => {
          const Icon = r.icon;
          return (
            <Card key={r.id} className="group cursor-pointer transition-colors hover:border-slate-300">
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2">
                  <span className={cn("flex h-7 w-7 items-center justify-center rounded-md bg-[#F1F5F9]")}>
                    <Icon className="h-3.5 w-3.5 text-[#475569]" strokeWidth={1.5} />
                  </span>
                  {r.name}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-[12px] text-muted-foreground">{r.desc}</p>
                <div className="mt-3 flex items-center gap-2">
                  <Button size="sm" variant="outline" className="h-7">
                    <Download className="h-3.5 w-3.5" strokeWidth={1.5} />
                    CSV
                  </Button>
                  <Button size="sm" variant="ghost" className="h-7">
                    View
                  </Button>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
