"use client";

import * as React from "react";
import { CreditCard, Check } from "lucide-react";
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
import { formatINR, formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";

const PLANS = [
  { id: "p1", name: "Business", price: 99, seats: "Up to 100", features: ["Core HR", "Attendance", "Payroll", "Standard support"] },
  { id: "p2", name: "Enterprise", price: 199, seats: "Unlimited", features: ["Everything in Business", "Multi-location", "Advanced statutory", "API access", "Dedicated CSM"], featured: true },
];

const INVOICES = [
  { id: "inv-2024-011", date: "2024-11-01", amount: 28258, status: "Paid" },
  { id: "inv-2024-010", date: "2024-10-01", amount: 28258, status: "Paid" },
  { id: "inv-2024-009", date: "2024-09-01", amount: 28258, status: "Paid" },
];

export default function BillingPage() {
  return (
    <div>
      <PageHeader
        title="Subscription & Billing"
        description="Plan, seats and invoice history"
      />

      <div className="mb-4 grid gap-3 md:grid-cols-2">
        {PLANS.map((p) => (
          <Card key={p.id} className={cn(p.featured && "border-accent/40")}>
            <CardHeader className="flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle>{p.name}</CardTitle>
              {p.featured && <Badge variant="info">Current plan</Badge>}
            </CardHeader>
            <CardContent>
              <div className="text-[24px] font-semibold tabular-nums">
                {formatINR(p.price)}
                <span className="text-[12px] font-normal text-muted-foreground">/seat/mo</span>
              </div>
              <div className="mt-0.5 text-[12px] text-muted-foreground">{p.seats}</div>
              <ul className="mt-3 space-y-1.5">
                {p.features.map((f) => (
                  <li key={f} className="flex items-center gap-2 text-[12px] text-foreground">
                    <Check className="h-3.5 w-3.5 text-[#15803D]" strokeWidth={1.5} />
                    {f}
                  </li>
                ))}
              </ul>
              <Button variant={p.featured ? "default" : "outline"} className="mt-4 w-full" disabled={p.featured}>
                {p.featured ? "Current Plan" : "Downgrade"}
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-1.5">
            <CreditCard className="h-3.5 w-3.5 text-muted-foreground" strokeWidth={1.5} />
            Invoices
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Invoice</TableHead>
                <TableHead>Date</TableHead>
                <TableHead className="text-right">Amount</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="w-24" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {INVOICES.map((inv) => (
                <TableRow key={inv.id}>
                  <TableCell className="font-medium">{inv.id}</TableCell>
                  <TableCell className="tabular-nums text-muted-foreground">{formatDate(inv.date)}</TableCell>
                  <TableCell className="text-right tabular-nums font-medium">{formatINR(inv.amount)}</TableCell>
                  <TableCell>
                    <Badge variant="success">{inv.status}</Badge>
                  </TableCell>
                  <TableCell>
                    <Button variant="outline" size="sm" className="h-7 w-full">Download</Button>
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
