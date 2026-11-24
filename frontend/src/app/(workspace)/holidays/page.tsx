"use client";

import * as React from "react";
import { Plus, CalendarRange } from "lucide-react";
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
import { HOLIDAYS } from "@/lib/data";
import { formatDate } from "@/lib/format";

export default function HolidaysPage() {
  return (
    <div>
      <PageHeader
        title="Holiday Calendar"
        description="National and state holidays for FY 2024–25"
        actions={
          <Button>
            <Plus className="h-4 w-4" strokeWidth={1.5} />
            Add Holiday
          </Button>
        }
      />

      <div className="mb-4 flex items-center gap-2">
        <CalendarRange className="h-4 w-4 text-muted-foreground" strokeWidth={1.5} />
        <span className="text-[13px] text-muted-foreground">
          Holidays are auto-applied to attendance across all locations.
        </span>
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Holiday</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Applicable States</TableHead>
                <TableHead>Type</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {HOLIDAYS.map((h) => (
                <TableRow key={h.id}>
                  <TableCell className="font-medium">{h.name}</TableCell>
                  <TableCell className="tabular-nums text-muted-foreground">
                    {formatDate(h.date)}
                  </TableCell>
                  <TableCell className="text-muted-foreground">{h.state}</TableCell>
                  <TableCell>
                    <Badge
                      variant={
                        h.type === "National"
                          ? "success"
                          : h.type === "State"
                          ? "info"
                          : "slate"
                      }
                    >
                      {h.type}
                    </Badge>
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
