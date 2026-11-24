"use client";

import * as React from "react";
import { BadgeCheck, Banknote, Landmark } from "lucide-react";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { StatusPill } from "@/components/ui/status-pill";
import type { Employee } from "@/lib/types";
import { formatINR, formatDate, initials } from "@/lib/format";
import { Separator } from "@/components/ui/separator";

function Field({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <div className="text-[11px] uppercase tracking-wider text-muted-foreground">
        {label}
      </div>
      <div className="mt-0.5 text-[13px] text-foreground">{value || "—"}</div>
    </div>
  );
}

export function EmployeeDrawer({
  employee,
  open,
  onOpenChange,
}: {
  employee: Employee | null;
  open: boolean;
  onOpenChange: (v: boolean) => void;
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="max-w-md">
        {employee && (
          <>
            <SheetHeader className="border-b border-slate-200 pb-4">
              <div className="flex items-center gap-3">
                <Avatar className="h-10 w-10">
                  <AvatarFallback>
                    {initials(employee.firstName, employee.lastName)}
                  </AvatarFallback>
                </Avatar>
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <SheetTitle>
                      {employee.firstName} {employee.lastName}
                    </SheetTitle>
                    <BadgeCheck className="h-4 w-4 text-accent" strokeWidth={1.5} />
                  </div>
                  <div className="mt-0.5 text-[12px] text-muted-foreground">
                    {employee.designation} · {employee.employeeCode}
                  </div>
                </div>
              </div>
              <div className="mt-2 flex items-center gap-2">
                <StatusPill status={employee.status} />
                <span className="text-[12px] text-muted-foreground">
                  {employee.department} · {employee.location}
                </span>
              </div>
            </SheetHeader>

            <div className="flex-1 overflow-y-auto py-3 pr-1">
              <Tabs defaultValue="personal">
                <TabsList className="w-full">
                  <TabsTrigger value="personal" className="flex-1">Personal</TabsTrigger>
                  <TabsTrigger value="job" className="flex-1">Job</TabsTrigger>
                  <TabsTrigger value="salary" className="flex-1">Salary</TabsTrigger>
                  <TabsTrigger value="statutory" className="flex-1">Statutory</TabsTrigger>
                </TabsList>

                <TabsContent value="personal" className="space-y-4">
                  <div className="grid grid-cols-2 gap-3">
                    <Field label="Email" value={employee.email} />
                    <Field label="Phone" value={employee.phone} />
                    <Field label="Date of Birth" value={formatDate(employee.dateOfBirth)} />
                    <Field label="Gender" value={employee.gender} />
                    <Field label="Emergency Contact" value={employee.emergencyContact.name} />
                    <Field label="Relation" value={employee.emergencyContact.relation} />
                  </div>
                  <Separator />
                  <Field label="Address" value={employee.address} />
                </TabsContent>

                <TabsContent value="job" className="space-y-4">
                  <div className="grid grid-cols-2 gap-3">
                    <Field label="Department" value={employee.department} />
                    <Field label="Designation" value={employee.designation} />
                    <Field label="Reporting Manager" value={employee.manager} />
                    <Field label="Employment Type" value={employee.employmentType} />
                    <Field label="Date of Joining" value={formatDate(employee.dateOfJoining)} />
                    <Field label="Location" value={employee.location} />
                    <Field label="Attendance Rate" value={`${employee.attendanceRate}%`} />
                    <Field label="Leave Balance" value={`EL ${employee.leaveBalance.earned} · SL ${employee.leaveBalance.sick} · CL ${employee.leaveBalance.casual}`} />
                  </div>
                </TabsContent>

                <TabsContent value="salary" className="space-y-4">
                  <div className="flex items-center gap-2 rounded-md bg-[#F1F5F9] px-3 py-2">
                    <Banknote className="h-4 w-4 text-[#475569]" strokeWidth={1.5} />
                    <div>
                      <div className="text-[11px] text-muted-foreground">Annual CTC</div>
                      <div className="text-[16px] font-semibold tabular-nums">
                        {formatINR(employee.salary.annualCTC)}
                      </div>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <Field label="Basic" value={formatINR(employee.salary.basic)} />
                    <Field label="HRA" value={formatINR(employee.salary.hra)} />
                    <Field label="Special Allowance" value={formatINR(employee.salary.specialAllowance)} />
                    <Field label="Conveyance" value={formatINR(employee.salary.conveyance)} />
                    <Field label="Medical Allowance" value={formatINR(employee.salary.medicalAllowance)} />
                    <Field label="Other Allowance" value={formatINR(employee.salary.otherAllowance)} />
                  </div>
                  <Separator />
                  <div className="flex items-center justify-between">
                    <span className="text-[13px] text-muted-foreground">Gross Monthly</span>
                    <span className="text-[13px] font-semibold tabular-nums">
                      {formatINR(employee.salary.grossMonthly)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[13px] text-muted-foreground">Employer PF</span>
                    <span className="text-[13px] tabular-nums">
                      {formatINR(employee.salary.employerPf)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[13px] text-muted-foreground">Employer ESIC</span>
                    <span className="text-[13px] tabular-nums">
                      {formatINR(employee.salary.employerEsic)}
                    </span>
                  </div>
                </TabsContent>

                <TabsContent value="statutory" className="space-y-4">
                  <div className="flex items-center gap-2 rounded-md bg-[#F1F5F9] px-3 py-2">
                    <Landmark className="h-4 w-4 text-[#475569]" strokeWidth={1.5} />
                    <span className="text-[12px] text-muted-foreground">
                      Statutory &amp; Bank Details
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <Field label="PAN" value={employee.statutory.pan} />
                    <Field label="UAN" value={employee.statutory.uan} />
                    <Field label="PF Number" value={employee.statutory.pfNumber} />
                    <Field label="ESIC Number" value={employee.statutory.esicNumber} />
                    <Field label="Aadhaar" value={employee.statutory.aadhaar} />
                    <Field label="Bank Account" value={`${employee.bank.bankName} · ${employee.bank.accountNumber}`} />
                    <Field label="IFSC" value={employee.bank.ifsc} />
                    <Field label="Account Holder" value={employee.bank.accountHolder} />
                  </div>
                </TabsContent>
              </Tabs>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
