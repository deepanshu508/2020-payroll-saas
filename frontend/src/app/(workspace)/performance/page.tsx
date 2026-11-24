"use client";

import * as React from "react";
import { Target, TrendingUp } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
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

const REVIEWS = [
  { id: "r1", employee: "Ananya Iyer", cycle: "H2 2024", rating: 4.6, status: "Completed", manager: "Vikram Singh" },
  { id: "r2", employee: "Mohammed Rizwan", cycle: "H2 2024", rating: 4.2, status: "In Review", manager: "Rohit Malhotra" },
  { id: "r3", employee: "Priyanka Deshmukh", cycle: "H2 2024", rating: 4.8, status: "Completed", manager: "Rajeev Sharma" },
  { id: "r4", employee: "Arjun Nair", cycle: "H2 2024", rating: 3.9, status: "Self Review", manager: "Amit Verma" },
  { id: "r5", employee: "Sneha Kulkarni", cycle: "H2 2024", rating: 4.4, status: "In Review", manager: "Rohit Malhotra" },
];

export default function PerformancePage() {
  return (
    <div>
      <PageHeader
        title="Performance"
        description="Appraisal cycles, ratings and goal tracking"
      />

      <div className="mb-4 grid grid-cols-3 gap-3">
        <StatCard label="Avg. Rating" value="4.4" icon={Target} />
        <StatCard label="Completed Reviews" value="68%" icon={TrendingUp} />
        <StatCard label="Active Cycle" value="H2 2024" icon={Target} />
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle>Review Cycle — H2 2024</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Employee</TableHead>
                <TableHead>Cycle</TableHead>
                <TableHead className="text-right">Rating</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Manager</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {REVIEWS.map((r) => (
                <TableRow key={r.id}>
                  <TableCell className="font-medium">{r.employee}</TableCell>
                  <TableCell className="text-muted-foreground">{r.cycle}</TableCell>
                  <TableCell className="text-right tabular-nums font-medium">{r.rating}</TableCell>
                  <TableCell>
                    <Badge
                      variant={
                        r.status === "Completed"
                          ? "success"
                          : r.status === "In Review"
                          ? "info"
                          : "warning"
                      }
                    >
                      {r.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-muted-foreground">{r.manager}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}

function StatCard({ label, value, icon: Icon }: { label: string; value: string; icon: typeof Target }) {
  return (
    <Card>
      <CardContent className="p-3.5">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-medium text-muted-foreground">{label}</span>
          <Icon className="h-3.5 w-3.5 text-muted-foreground" strokeWidth={1.5} />
        </div>
        <div className="mt-2 text-[20px] font-semibold tabular-nums">{value}</div>
      </CardContent>
    </Card>
  );
}
