"use client";

import * as React from "react";
import { Clock, CalendarOff, UserX } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Badge } from "@/components/ui/badge";
import { ATTENDANCE_TODAY, EMPLOYEES } from "@/lib/data";
import { cn } from "@/lib/utils";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

type SummaryKey = "Late" | "Leave" | "Absent";

const META: Record<SummaryKey, { icon: typeof Clock; label: string; accent: string }> = {
  Late: { icon: Clock, label: "Late Arrivals", accent: "text-[#B45309] bg-[#FFFBEB]" },
  Leave: { icon: CalendarOff, label: "On Leave", accent: "text-[#1D4ED8] bg-[#EFF6FF]" },
  Absent: { icon: UserX, label: "Absent", accent: "text-[#B91C1C] bg-[#FEF2F2]" },
};

export function AttendanceSnapshot() {
  const [open, setOpen] = React.useState<SummaryKey | null>(null);

  const counts = {
    Late: ATTENDANCE_TODAY.filter((a) => a.status === "Late").length,
    Leave: ATTENDANCE_TODAY.filter((a) => a.status === "Leave").length,
    Absent: ATTENDANCE_TODAY.filter((a) => a.status === "Absent").length,
  };

  const openList = open
    ? ATTENDANCE_TODAY.filter((a) => a.status === open)
    : [];

  return (
    <div className="grid grid-cols-3 gap-3">
      {(Object.keys(META) as SummaryKey[]).map((key) => {
        const { icon: Icon, label, accent } = META[key];
        return (
          <button
            key={key}
            onClick={() => setOpen(key)}
            className="group rounded-lg border border-slate-200 bg-white p-3 text-left transition-colors hover:border-slate-300"
          >
            <div className="flex items-center justify-between">
              <span className={cn("flex h-7 w-7 items-center justify-center rounded-md", accent)}>
                <Icon className="h-3.5 w-3.5" strokeWidth={1.5} />
              </span>
              <span className="text-[20px] font-semibold tabular-nums text-foreground">
                {counts[key]}
              </span>
            </div>
            <div className="mt-2 text-[12px] font-medium text-foreground">{label}</div>
            <div className="text-[11px] text-muted-foreground group-hover:text-accent">
              View details →
            </div>
          </button>
        );
      })}

      <Sheet open={!!open} onOpenChange={(v) => !v && setOpen(null)}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>{open ? META[open].label : ""}</SheetTitle>
          </SheetHeader>
          <div className="mt-4 flex-1 overflow-y-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Employee</TableHead>
                  <TableHead>Clock In</TableHead>
                  <TableHead>Hours</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {openList.map((r) => {
                  const emp = EMPLOYEES.find((e) => e.id === r.employeeId);
                  return (
                    <TableRow key={r.id}>
                      <TableCell className="font-medium">
                        {emp ? `${emp.firstName} ${emp.lastName}` : r.employeeId}
                      </TableCell>
                      <TableCell className="tabular-nums text-muted-foreground">
                        {r.clockIn === "—" ? "—" : r.clockIn}
                      </TableCell>
                      <TableCell className="tabular-nums text-muted-foreground">
                        {r.workHours}h
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
