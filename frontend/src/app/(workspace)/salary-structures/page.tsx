"use client";

import * as React from "react";
import { Plus, Pencil, Trash2, IndianRupee } from "lucide-react";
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
import { SALARY_COMPONENTS } from "@/lib/data";
import type { SalaryComponent } from "@/lib/types";

const TYPE_LABEL: Record<SalaryComponent["type"], string> = {
  earning: "Earning",
  deduction: "Deduction",
  "employer-contribution": "Employer Contribution",
};

const CALC_LABEL: Record<SalaryComponent["calculationType"], string> = {
  fixed: "Fixed amount",
  "percentage-of-basic": "% of Basic",
  "percentage-of-ctc": "% of CTC",
  "percentage-of-remaining": "% of Remaining",
  slab: "Slab-based",
};

export default function SalaryStructuresPage() {
  const [components] = React.useState<SalaryComponent[]>(SALARY_COMPONENTS);

  return (
    <div>
      <PageHeader
        title="Salary Structures"
        description="Configure reusable earning and deduction components"
        actions={
          <Button>
            <Plus className="h-4 w-4" strokeWidth={1.5} />
            New Structure
          </Button>
        }
      />

      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle>Default Structure â€” 2020Technologies</CardTitle>
          <Badge variant="slate">Active</Badge>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Component</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Calculation</TableHead>
                <TableHead className="text-right">Value</TableHead>
                <TableHead>Taxable</TableHead>
                <TableHead>Statutory</TableHead>
                <TableHead className="w-20" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {components.map((c) => (
                <TableRow key={c.id}>
                  <TableCell className="font-medium">{c.name}</TableCell>
                  <TableCell>
                    <Badge
                      variant={
                        c.type === "earning"
                          ? "success"
                          : c.type === "deduction"
                          ? "warning"
                          : "info"
                      }
                    >
                      {TYPE_LABEL[c.type]}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {CALC_LABEL[c.calculationType]}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {c.calculationType === "fixed" ? (
                      <span className="inline-flex items-center gap-0.5">
                        <IndianRupee className="h-3 w-3" strokeWidth={1.5} />
                        {c.value.toLocaleString("en-IN")}
                      </span>
                    ) : (
                      `${c.value}%`
                    )}
                  </TableCell>
                  <TableCell>{c.taxable ? "Yes" : "No"}</TableCell>
                  <TableCell>{c.statutory ? "Yes" : "No"}</TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1">
                      <Button variant="ghost" size="icon" className="h-7 w-7">
                        <Pencil className="h-3.5 w-3.5" strokeWidth={1.5} />
                      </Button>
                      <Button variant="ghost" size="icon" className="h-7 w-7 text-[#B91C1C]">
                        <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle>CTC breakup example</CardTitle>
          </CardHeader>
          <CardContent className="text-[12px] text-muted-foreground">
            Basic â‚¹15,000 Â· HRA 40% of remaining Â· Special 60% of remaining Â·
            Employer PF â‚¹1,800 (not deducted from net pay). Gross = Basic + HRA +
            Special.
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle>Statutory caps</CardTitle>
          </CardHeader>
          <CardContent className="text-[12px] text-muted-foreground">
            PF computed on wages up to â‚¹15,000. ESIC applies below â‚¹21,000 gross.
            Professional Tax slabs vary by state (MH â‚¹200, KA â‚¹200, HR â‚¹200).
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
