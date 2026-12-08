"use client";

import * as React from "react";
import { Upload, X, Loader2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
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
import { formatINR } from "@/lib/format";
import {
  parseImportFile,
  toPayload,
  type ImportResult,
} from "@/lib/import-parser";

export function ImportCsvDialog({
  open,
  onOpenChange,
  onImport,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onImport: () => void | Promise<void>;
}) {
  const [file, setFile] = React.useState<File | null>(null);
  const [dragging, setDragging] = React.useState(false);
  const [result, setResult] = React.useState<ImportResult | null>(null);
  const [parsing, setParsing] = React.useState(false);
  const [importing, setImporting] = React.useState(false);

  const reset = () => {
    setFile(null);
    setResult(null);
  };

  const handleFile = async (f: File | null) => {
    if (!f) return;
    setFile(f);
    setParsing(true);
    setResult(null);
    try {
      const parsed = await parseImportFile(f);
      if (!parsed.rows.length) {
        toast("No importable rows found (a Full Name is required)", "error");
      }
      setResult(parsed);
    } catch (e: any) {
      toast(e?.message ?? "Could not parse file", "error");
      setFile(null);
    } finally {
      setParsing(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    handleFile(e.dataTransfer.files?.[0] ?? null);
  };

  const confirm = async () => {
    if (!result || result.rows.length === 0 || importing) return;
    setImporting(true);
    try {
      const res = await apiFetch<{
        importedCount: number;
        created?: number;
        updated?: number;
        errors?: { row: number; message: string }[];
      }>("/api/employees/bulk", {
        method: "POST",
        body: JSON.stringify({
          mode: "upsert",
          employees: result.rows.map(toPayload),
        }),
      });
      const created = res.created ?? 0;
      const updated = res.updated ?? 0;
      const errors = res.errors ?? [];
      const parts: string[] = [];
      if (created) parts.push(`${created} created`);
      if (updated) parts.push(`${updated} updated`);
      const summary = parts.join(", ") || "0 changes";
      const errorText = errors.length
        ? ` · ${errors.length} error(s)${errors
            .slice(0, 3)
            .map((e) => ` (row ${e.row}: ${e.message})`)
            .join("")}`
        : "";
      toast(`Import complete — ${summary}${errorText}`, errors.length ? "error" : "success");
      await onImport();
      onOpenChange(false);
      reset();
    } catch (e: any) {
      toast(e?.message ?? "Import failed", "error");
    } finally {
      setImporting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Import employees from Excel / CSV</DialogTitle>
          <DialogDescription>
            Drop a <span className="font-medium">.xlsx</span>,{" "}
            <span className="font-medium">.xls</span> or{" "}
            <span className="font-medium">.csv</span> file. Columns are
            auto-mapped (Name, Email, Department, Designation, CTC, UAN, PAN,
            Bank details) and existing employees are updated on re-import.
          </DialogDescription>
        </DialogHeader>

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          className={`flex flex-col items-center justify-center gap-2 rounded-md border border-dashed p-8 text-center ${
            dragging ? "border-accent bg-[#EFF6FF]" : "border-slate-300 bg-[#F8FAFC]"
          }`}
        >
          <Upload className="h-5 w-5 text-muted-foreground" strokeWidth={1.5} />
          {file ? (
            <div className="flex items-center gap-2 text-[13px]">
              <span className="font-medium text-foreground">{file.name}</span>
              <button
                onClick={reset}
                className="text-muted-foreground hover:text-foreground"
              >
                <X className="h-3.5 w-3.5" strokeWidth={1.5} />
              </button>
            </div>
          ) : (
            <>
              <div className="text-[13px] font-medium text-foreground">
                Drag &amp; drop a spreadsheet here, or{" "}
                <label className="cursor-pointer text-accent hover:underline">
                  browse
                  <input
                    type="file"
                    accept=".xlsx,.xls,.csv"
                    className="hidden"
                    onChange={(e) => handleFile(e.target.files?.[0] ?? null)}
                  />
                </label>
              </div>
              <div className="text-[11px] text-muted-foreground">
                Monthly CTC (e.g. ₹23,600) is auto-annualised ×12.
              </div>
            </>
          )}
        </div>

        {parsing && (
          <div className="flex items-center justify-center gap-2 py-2 text-[13px] text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.5} />
            Parsing file…
          </div>
        )}

        {result && result.rows.length > 0 && (
          <div className="space-y-2">
            <div className="text-[12px] text-muted-foreground">
              {result.fileName} · {result.rows.length} employee
              {result.rows.length === 1 ? "" : "s"} ready to import
            </div>
            <div className="max-h-64 overflow-auto rounded-lg border border-slate-200">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Employee Code</TableHead>
                    <TableHead>Full Name</TableHead>
                    <TableHead className="text-right">Monthly CTC</TableHead>
                    <TableHead className="text-right">Annual CTC</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {result.rows.map((r, i) => (
                    <TableRow key={i}>
                      <TableCell className="tabular-nums text-muted-foreground">
                        {r.employeeCode || "—"}
                      </TableCell>
                      <TableCell className="font-medium">{r.fullName}</TableCell>
                      <TableCell className="text-right tabular-nums">
                        {r.monthlyCtc ? formatINR(r.monthlyCtc) : "—"}
                      </TableCell>
                      <TableCell className="text-right tabular-nums font-medium">
                        {r.annualCtc ? formatINR(r.annualCtc) : "—"}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            disabled={!result || result.rows.length === 0 || importing}
            onClick={confirm}
          >
            {importing ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.5} />
                Importing…
              </>
            ) : (
              `Import ${result?.rows.length ?? 0} employee${
                result?.rows.length === 1 ? "" : "s"
              }`
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
