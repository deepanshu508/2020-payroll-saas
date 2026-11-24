"use client";

import * as React from "react";
import { Clock, Download, ChevronLeft, ChevronRight } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { StatusPill } from "@/components/ui/status-pill";
import { ATTENDANCE_TODAY, EMPLOYEES } from "@/lib/data";
import { cn } from "@/lib/utils";

const SUMMARY = [
  { label: "Present", count: 8, accent: "bg-[#F0FDF4] text-[#15803D]" },
  { label: "Late", count: 2, accent: "bg-[#FFFBEB] text-[#B45309]" },
  { label: "On Leave", count: 2, accent: "bg-[#EFF6FF] text-[#1D4ED8]" },
  { label: "Absent", count: 0, accent: "bg-[#FEF2F2] text-[#B91C1C]" },
];

export default function AttendancePage() {
  return (
    <div>
      <PageHeader
        title="Attendance"
        description="Daily attendance register · 21 November 2024"
        actions={
          <>
            <Button variant="outline">
              <Download className="h-4 w-4" strokeWidth={1.5} />
              Export
            </Button>
            <Button variant="outline">
              <Clock className="h-4 w-4" strokeWidth={1.5} />
              Mark Attendance
            </Button>
          </>
        }
      />

      {/* Summary */}
      <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
        {SUMMARY.map((s) => (
          <Card key={s.label}>
            <CardContent className="p-3.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-muted-foreground">{s.label}</span>
                <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-medium", s.accent)}>
                  {s.count}
                </span>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Date nav */}
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-1">
          <Button variant="outline" size="icon" className="h-7 w-7">
            <ChevronLeft className="h-4 w-4" strokeWidth={1.5} />
          </Button>
          <span className="px-2 text-[13px] font-medium">21 Nov 2024</span>
          <Button variant="outline" size="icon" className="h-7 w-7">
            <ChevronRight className="h-4 w-4" strokeWidth={1.5} />
          </Button>
        </div>
        <Badge variant="slate">General shift · 09:30 – 18:30</Badge>
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Employee</TableHead>
                <TableHead>Shift</TableHead>
                <TableHead>Clock In</TableHead>
                <TableHead>Clock Out</TableHead>
                <TableHead className="text-right">Work Hours</TableHead>
                <TableHead className="text-right">OT</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {ATTENDANCE_TODAY.map((r) => {
                const emp = EMPLOYEES.find((e) => e.id === r.employeeId);
                return (
                  <TableRow key={r.id}>
                    <TableCell className="font-medium">
                      {emp ? `${emp.firstName} ${emp.lastName}` : r.employeeId}
                    </TableCell>
                    <TableCell className="text-muted-foreground">{r.shift}</TableCell>
                    <TableCell className="tabular-nums">{r.clockIn}</TableCell>
                    <TableCell className="tabular-nums text-muted-foreground">
                      {r.clockOut}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{r.workHours}h</TableCell>
                    <TableCell className="text-right tabular-nums text-muted-foreground">
                      {r.overtimeHours ? `${r.overtimeHours}h` : "—"}
                    </TableCell>
                    <TableCell>
                      <StatusPill status={r.status} />
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
