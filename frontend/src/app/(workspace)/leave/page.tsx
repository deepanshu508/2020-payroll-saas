"use client";

import * as React from "react";
import { Plus } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { StatusPill } from "@/components/ui/status-pill";
import { LEAVE_REQUESTS, CURRENT_USER } from "@/lib/data";
import { formatDate } from "@/lib/format";
import { apiFetch } from "@/lib/api";

const BALANCES = [
  { label: "Earned Leave", used: 8, total: 20 },
  { label: "Sick Leave", used: 2, total: 7 },
  { label: "Casual Leave", used: 3, total: 7 },
];

interface LeaveRow {
  id: string;
  employee: string;
  type: string;
  from: string;
  to: string;
  days: number;
  reason: string;
  status: string;
}

const seedRows: LeaveRow[] = LEAVE_REQUESTS.map((l) => ({
  id: l.id,
  employee: l.employee,
  type: l.type,
  from: l.from,
  to: l.to,
  days: l.days,
  reason: l.reason,
  status: l.status,
}));

export default function LeavePage() {
  const [rows, setRows] = React.useState<LeaveRow[]>(seedRows);

  React.useEffect(() => {
    let mounted = true;
    apiFetch<{ data: any[] }>("/api/leave")
      .then((res) => {
        if (mounted && res.data?.length) {
          setRows(
            res.data.map((l) => ({
              id: l.id,
              employee: l.employee
                ? `${l.employee.firstName} ${l.employee.lastName}`
                : "Employee",
              type: l.type,
              from: l.from?.slice(0, 10) ?? "",
              to: l.to?.slice(0, 10) ?? "",
              days: l.days,
              reason: l.reason ?? "",
              status: l.status,
            }))
          );
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  return (
    <div>
      <PageHeader
        title="Leave"
        description="Leave requests, balances and approvals"
        actions={
          <Button>
            <Plus className="h-4 w-4" strokeWidth={1.5} />
            Apply Leave
          </Button>
        }
      />

      {/* Balances */}
      <div className="mb-4 grid grid-cols-1 gap-3 md:grid-cols-3">
        {BALANCES.map((b) => (
          <Card key={b.label}>
            <CardContent className="p-3.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-muted-foreground">{b.label}</span>
                <span className="text-[13px] font-semibold tabular-nums">
                  {b.total - b.used} / {b.total}
                </span>
              </div>
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                <div
                  className="h-full rounded-full bg-accent"
                  style={{ width: `${((b.total - b.used) / b.total) * 100}%` }}
                />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Employee</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>From</TableHead>
                <TableHead>To</TableHead>
                <TableHead className="text-right">Days</TableHead>
                <TableHead>Reason</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((l) => (
                <TableRow key={l.id}>
                  <TableCell className="font-medium">{l.employee}</TableCell>
                  <TableCell className="text-muted-foreground">{l.type}</TableCell>
                  <TableCell className="tabular-nums text-muted-foreground">{formatDate(l.from)}</TableCell>
                  <TableCell className="tabular-nums text-muted-foreground">{formatDate(l.to)}</TableCell>
                  <TableCell className="text-right tabular-nums font-medium">{l.days}</TableCell>
                  <TableCell className="text-muted-foreground">{l.reason}</TableCell>
                  <TableCell>
                    <StatusPill status={l.status} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <p className="mt-3 text-[11px] text-muted-foreground">
        Logged in as {CURRENT_USER.name}. In Employee Self-Service mode, only your
        own requests are shown.
      </p>
    </div>
  );
}
