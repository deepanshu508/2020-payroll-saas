"use client";

import * as React from "react";
import { FileDown, Landmark, ShieldCheck, AlertTriangle } from "lucide-react";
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
import { STATUTORY_RATES } from "@/lib/data";
import { formatINR, formatDate } from "@/lib/format";
import { apiFetch } from "@/lib/api";

interface Filing {
  id: string;
  name: string;
  period: string;
  due: string;
  amount: number;
  status: string;
}

const seedFilings: Filing[] = [
  { id: "f1", name: "PF (EPF) — ECR Challan", period: "Oct 2026", due: "15 Nov 2026", amount: 214250, status: "Filed" },
  { id: "f2", name: "ESIC Contribution", period: "Oct 2026", due: "15 Nov 2026", amount: 142500, status: "Filed" },
  { id: "f3", name: "Professional Tax (Multiple states)", period: "Oct 2026", due: "20 Nov 2026", amount: 28400, status: "Filed" },
  { id: "f4", name: "TDS Return — Form 24Q", period: "Q3 2026", due: "15 Jan 2027", amount: 705600, status: "Due" },
  { id: "f5", name: "PF (EPF) — ECR Challan", period: "Nov 2026", due: "15 Dec 2026", amount: 214250, status: "Due" },
  { id: "f6", name: "ESIC Contribution", period: "Nov 2026", due: "15 Dec 2026", amount: 142500, status: "Due" },
];

export default function StatutoryPage() {
  const [filings, setFilings] = React.useState<Filing[]>(seedFilings);

  React.useEffect(() => {
    let mounted = true;
    apiFetch<{ data: any[] }>("/api/statutory/filings")
      .then((res) => {
        if (mounted && res.data?.length) {
          setFilings(
            res.data.map((f) => ({
              id: f.id,
              name: f.name,
              period: f.period,
              due: f.dueDate ? formatDate(f.dueDate) : "",
              amount: f.amount,
              status: f.status,
            }))
          );
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  const dueCount = filings.filter((f) => f.status === "Due").length;

  return (
    <div>
      <PageHeader
        title="Statutory & Tax"
        description="PF, ESIC, Professional Tax and TDS compliance for India"
        actions={
          <>
            <Button variant="outline">
              <FileDown className="h-4 w-4" strokeWidth={1.5} />
              Download Challans
            </Button>
            <Button>
              <ShieldCheck className="h-4 w-4" strokeWidth={1.5} />
              Run Compliance Check
            </Button>
          </>
        }
      />

      {/* Rates */}
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <RateCard label="Employee PF" value={`${STATUTORY_RATES.pfEmployee}%`} sub={`Ceiling ₹${STATUTORY_RATES.pfWageCeiling.toLocaleString("en-IN")}`} />
        <RateCard label="Employer PF" value={`${STATUTORY_RATES.pfEmployer}%`} sub="EPF + EPS + EDLI" />
        <RateCard label="ESIC" value={`${STATUTORY_RATES.esicEmployee}% / ${STATUTORY_RATES.esicEmployer}%`} sub={`Ceiling ₹${STATUTORY_RATES.esicWageCeiling.toLocaleString("en-IN")}`} />
        <RateCard label="TDS Regimes" value="Old / New" sub="115BAC + 80C deductions" />
      </div>

      {/* Filings */}
      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle>Upcoming & Recent Filings</CardTitle>
          <div className="flex items-center gap-2">
            <Badge variant="danger" className="inline-flex items-center gap-1">
              <AlertTriangle className="h-3 w-3" strokeWidth={1.5} />
              {dueCount} due
            </Badge>
          </div>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Filing</TableHead>
                <TableHead>Period</TableHead>
                <TableHead>Due Date</TableHead>
                <TableHead className="text-right">Amount</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="w-24" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {filings.map((f) => (
                <TableRow key={f.id}>
                  <TableCell className="font-medium">{f.name}</TableCell>
                  <TableCell className="text-muted-foreground">{f.period}</TableCell>
                  <TableCell className="tabular-nums text-muted-foreground">{f.due}</TableCell>
                  <TableCell className="text-right tabular-nums font-medium">
                    {formatINR(f.amount)}
                  </TableCell>
                  <TableCell>
                    <Badge variant={f.status === "Filed" ? "success" : "warning"}>
                      {f.status}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <Button variant="outline" size="sm" className="h-7 w-full">
                      <Landmark className="h-3.5 w-3.5" strokeWidth={1.5} />
                      Pay
                    </Button>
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

function RateCard({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <Card>
      <CardContent className="p-3.5">
        <div className="text-[11px] font-medium text-muted-foreground">{label}</div>
        <div className="mt-1 text-[18px] font-semibold tabular-nums">{value}</div>
        <div className="mt-0.5 text-[11px] text-muted-foreground">{sub}</div>
      </CardContent>
    </Card>
  );
}
