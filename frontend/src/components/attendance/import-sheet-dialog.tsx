"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  Upload,
  Loader2,
  Download,
  PlayCircle,
  AlertTriangle,
  CheckCircle2,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { apiFetch } from "@/lib/api";
import { toast } from "@/lib/toast";
import { formatINR, formatDate } from "@/lib/format";
import { istMonth, formatMonthLabel } from "@/lib/ist";
import { cn } from "@/lib/utils";
import * as XLSX from "xlsx";

interface ImportRow {
  empCode: string;
  name: string;
  doj: string | null;
  department: string;
  month: string;
  totalDays: number;
  paidDays: number;
  lopDays: number;
  annualCtc: number;
  monthlyGross: number;
  earnedGross: number;
  pf: number;
  esic: number;
  pt: number;
  tds: number;
  netPay: number;
  hasSalaryStructure: boolean;
}

interface ImportResult {
  ok: boolean;
  monthsDetected: string[];
  employeesSynced: number;
  rowsProcessed: number;
  summary: { totalGross: number; totalNetPay: number; totalLopDays: number };
  rows: ImportRow[];
}

const EXPECTED_COLUMNS = [
  "S.No.",
  "Employee Code",
  "Name",
  "DOJ",
  "Agency Name",
  "Salary Of (Month)",
  "Paid Days",
];

export function ImportSheetDialog({
  open,
  onOpenChange,
  defaultMonth,
  onImported,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  defaultMonth?: string;
  onImported?: () => void;
}) {
  const router = useRouter();
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = React.useState<string | null>(null);
  const [uploading, setUploading] = React.useState(false);
  const [dragging, setDragging] = React.useState(false);
  const [result, setResult] = React.useState<ImportResult | null>(null);

  const month = defaultMonth ?? istMonth();

  const reset = () => {
    setResult(null);
    setFileName(null);
    if (inputRef.current) inputRef.current.value = "";
  };

  React.useEffect(() => {
    if (open) reset();
  }, [open]);

  const handleFile = async (file: File | null | undefined) => {
    if (!file) return;
    setFileName(file.name);
    setResult(null);
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("defaultMonth", month);
      const res = await apiFetch<ImportResult>("/api/attendance/import-sheet", {
        method: "POST",
        body: fd,
      });
      setResult(res);
      toast(
        `Imported ${res.rowsProcessed} rows · ${res.employeesSynced} employees · ${res.monthsDetected.length} month(s)`
      );
      onImported?.();
    } catch (e: any) {
      toast(e?.message ?? "Import failed", "error");
    } finally {
      setUploading(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    handleFile(e.dataTransfer.files?.[0]);
  };

  const downloadCalculated = () => {
    if (!result) return;
    const sheetRows = result.rows.map((r) => ({
      "Employee Code": r.empCode,
      Name: r.name,
      DOJ: r.doj ?? "",
      "Agency Name": r.department,
      Month: r.month,
      "Total Days": r.totalDays,
      "Paid Days": r.paidDays,
      "LOP Days": r.lopDays,
      "Annual CTC": r.annualCtc,
      "Monthly Gross": r.monthlyGross,
      "Earned Gross": r.earnedGross,
      PF: r.pf,
      ESIC: r.esic,
      PT: r.pt,
      TDS: r.tds,
      "Net Pay": r.netPay,
    }));
    const ws = XLSX.utils.json_to_sheet(sheetRows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Calculated Payroll");
    XLSX.writeFile(wb, "Calculated_Payroll.xlsx");
  };

  const months = result
    ? [...new Set(result.rows.map((r) => r.month))].sort()
    : [];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] max-w-3xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Upload Attendance Sheet (.xlsx / .csv)</DialogTitle>
          <DialogDescription>
            Upload a <span className="font-medium text-foreground">2020 Nov.xlsx</span>-style
            agency/attendance sheet. We auto-detect columns, sync employees &amp; paid
            days, and calculate payroll instantly.
          </DialogDescription>
        </DialogHeader>

        {/* Expected columns */}
        <div className="flex flex-wrap items-center gap-1.5">
          {EXPECTED_COLUMNS.map((c) => (
            <span
              key={c}
              className="rounded-full border border-slate-200 bg-[#F8FAFC] px-2 py-0.5 text-[11px] text-muted-foreground"
            >
              {c}
            </span>
          ))}
        </div>

        {!result && (
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={handleDrop}
            className={cn(
              "flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed p-8 text-center transition-colors",
              dragging ? "border-accent bg-[#EFF6FF]" : "border-slate-300 bg-[#F8FAFC]"
            )}
          >
            {uploading ? (
              <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" strokeWidth={1.5} />
            ) : (
              <Upload className="h-5 w-5 text-muted-foreground" strokeWidth={1.5} />
            )}
            <div className="text-[13px] font-medium text-foreground">
              {uploading ? "Uploading & calculating…" : "Drag & drop your sheet here, or "}
              {!uploading && (
                <label className="cursor-pointer text-accent hover:underline">
                  browse
                  <input
                    ref={inputRef}
                    type="file"
                    accept=".xlsx,.xls,.csv"
                    className="hidden"
                    disabled={uploading}
                    onChange={(e) => handleFile(e.target.files?.[0])}
                  />
                </label>
              )}
            </div>
            <div className="text-[11px] text-muted-foreground">
              {fileName ?? "Accepts .xlsx, .xls and .csv — default month " + formatMonthLabel(month)}
            </div>
          </div>
        )}

        {/* Instant calculation summary */}
        {result && (
          <div className="space-y-4">
            <div className="flex items-center gap-2 rounded-md border border-[#F0FDF4] bg-[#F0FDF4] px-3 py-2 text-[13px] font-medium text-[#15803D]">
              <CheckCircle2 className="h-4 w-4" strokeWidth={1.5} />
              {result.rowsProcessed} rows · {result.employeesSynced} employees ·{" "}
              {result.monthsDetected.length} month(s) synced
            </div>

            <div className="grid grid-cols-3 gap-3">
              <SummaryStat label="Total Gross" value={formatINR(result.summary.totalGross)} />
              <SummaryStat label="Total Net Pay" value={formatINR(result.summary.totalNetPay)} />
              <SummaryStat label="Total LOP Days" value={String(result.summary.totalLopDays)} />
            </div>

            {months.map((m) => {
              const rows = result.rows.filter((r) => r.month === m);
              return (
                <div key={m} className="space-y-2">
                  <div className="text-[12px] font-semibold text-foreground">
                    {formatMonthLabel(m)} ({m})
                  </div>
                  <div className="rounded-lg border border-slate-200">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Emp Code</TableHead>
                          <TableHead>Name</TableHead>
                          <TableHead>DOJ</TableHead>
                          <TableHead className="text-right">Paid Days</TableHead>
                          <TableHead className="text-right">LOP Days</TableHead>
                          <TableHead className="text-right">Gross</TableHead>
                          <TableHead className="text-right">Deductions</TableHead>
                          <TableHead className="text-right">Net Pay</TableHead>
                          <TableHead>Status</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {rows.map((r, i) => {
                          const deductions = r.pf + r.esic + r.pt + r.tds;
                          const warn = r.annualCtc === 0 || !r.hasSalaryStructure;
                          return (
                            <TableRow key={`${r.empCode}-${r.month}-${i}`}>
                              <TableCell className="tabular-nums">{r.empCode}</TableCell>
                              <TableCell className="font-medium">{r.name}</TableCell>
                              <TableCell className="tabular-nums text-muted-foreground">
                                {r.doj ? formatDate(r.doj) : "—"}
                              </TableCell>
                              <TableCell className="text-right tabular-nums">{r.paidDays}</TableCell>
                              <TableCell className="text-right tabular-nums text-[#B91C1C]">
                                {r.lopDays}
                              </TableCell>
                              <TableCell className="text-right tabular-nums">
                                {formatINR(r.earnedGross)}
                              </TableCell>
                              <TableCell className="text-right tabular-nums text-[#B45309]">
                                {formatINR(deductions)}
                              </TableCell>
                              <TableCell className="text-right tabular-nums font-semibold">
                                {formatINR(r.netPay)}
                              </TableCell>
                              <TableCell>
                                {warn ? (
                                  <Badge variant="warning" className="whitespace-nowrap">
                                    <AlertTriangle className="h-3 w-3" strokeWidth={1.5} />
                                    {r.annualCtc === 0 ? "CTC ₹0" : "Pending structure"}
                                  </Badge>
                                ) : (
                                  <Badge variant="success">Ready</Badge>
                                )}
                              </TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <DialogFooter className="flex-col gap-2 sm:flex-row">
          {result && (
            <Button
              variant="outline"
              className="sm:mr-auto"
              onClick={() => {
                onOpenChange(false);
                router.push("/payroll");
              }}
            >
              <PlayCircle className="h-4 w-4" strokeWidth={1.5} />
              Proceed to Run Payroll
            </Button>
          )}
          {result && (
            <Button variant="outline" onClick={downloadCalculated}>
              <Download className="h-4 w-4" strokeWidth={1.5} />
              Download Calculated Sheet (.xlsx)
            </Button>
          )}
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function SummaryStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border border-slate-200 p-3">
      <div className="text-[11px] font-medium text-muted-foreground">{label}</div>
      <div className="mt-1 text-[16px] font-semibold tabular-nums">{value}</div>
    </div>
  );
}
