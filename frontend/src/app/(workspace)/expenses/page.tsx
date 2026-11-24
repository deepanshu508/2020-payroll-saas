"use client";

import * as React from "react";
import { Plus } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import { formatINR, formatDate } from "@/lib/format";

const CLAIMS = [
  { id: "x1", employee: "Mohammed Rizwan", category: "Travel", amount: 12400, date: "2024-11-14", status: "Pending", note: "Client visit — Delhi" },
  { id: "x2", employee: "Sneha Kulkarni", category: "Internet", amount: 1500, date: "2024-11-10", status: "Approved", note: "Home broadband" },
  { id: "x3", employee: "Vikram Singh", category: "Meals", amount: 3200, date: "2024-11-08", status: "Approved", note: "Team offsite lunch" },
  { id: "x4", employee: "Tanvi Joshi", category: "Office Supplies", amount: 840, date: "2024-11-05", status: "Rejected", note: "Duplicate invoice" },
  { id: "x5", employee: "Ananya Iyer", category: "Travel", amount: 8600, date: "2024-11-03", status: "Paid", note: "Flight — Bengaluru" },
];

const TOTALS = {
  pending: CLAIMS.filter((c) => c.status === "Pending").length,
  amount: CLAIMS.filter((c) => c.status === "Pending").reduce((s, c) => s + c.amount, 0),
};

export default function ExpensesPage() {
  return (
    <div>
      <PageHeader
        title="Expenses"
        description="Employee expense claims and reimbursements"
        actions={
          <Button>
            <Plus className="h-4 w-4" strokeWidth={1.5} />
            New Claim
          </Button>
        }
      />

      <div className="mb-4 grid grid-cols-2 gap-3">
        <Card>
          <CardHeader className="pb-1">
            <CardTitle className="text-[11px] font-medium text-muted-foreground">
              Pending Claims
            </CardTitle>
          </CardHeader>
          <CardContent>
            <span className="text-[20px] font-semibold tabular-nums">{TOTALS.pending}</span>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-1">
            <CardTitle className="text-[11px] font-medium text-muted-foreground">
              Pending Amount
            </CardTitle>
          </CardHeader>
          <CardContent>
            <span className="text-[20px] font-semibold tabular-nums">
              {formatINR(TOTALS.amount)}
            </span>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Employee</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Note</TableHead>
                <TableHead className="text-right">Amount</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {CLAIMS.map((c) => (
                <TableRow key={c.id}>
                  <TableCell className="font-medium">{c.employee}</TableCell>
                  <TableCell>
                    <Badge variant="slate">{c.category}</Badge>
                  </TableCell>
                  <TableCell className="tabular-nums text-muted-foreground">
                    {formatDate(c.date)}
                  </TableCell>
                  <TableCell className="text-muted-foreground">{c.note}</TableCell>
                  <TableCell className="text-right tabular-nums font-medium">
                    {formatINR(c.amount)}
                  </TableCell>
                  <TableCell>
                    <StatusPill status={c.status} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
