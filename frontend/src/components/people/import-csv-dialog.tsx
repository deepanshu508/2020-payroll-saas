"use client";

import * as React from "react";
import { Upload, X } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

export function ImportCsvDialog({
  open,
  onOpenChange,
  onImport,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onImport: (count: number) => void;
}) {
  const [file, setFile] = React.useState<File | null>(null);
  const [dragging, setDragging] = React.useState(false);

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const f = e.dataTransfer.files?.[0];
    if (f) setFile(f);
  };

  const confirm = () => {
    // In production this parses the CSV and POSTs to the backend.
    onImport(12);
    onOpenChange(false);
    setFile(null);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Import employees from CSV</DialogTitle>
          <DialogDescription>
            Map columns to employee fields (Name, Email, Department, Designation,
            CTC, UAN, PAN, Bank details). Download the template first.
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
              <button onClick={() => setFile(null)} className="text-muted-foreground hover:text-foreground">
                <X className="h-3.5 w-3.5" strokeWidth={1.5} />
              </button>
            </div>
          ) : (
            <>
              <div className="text-[13px] font-medium text-foreground">
                Drag &amp; drop CSV here, or{" "}
                <label className="cursor-pointer text-accent hover:underline">
                  browse
                  <input
                    type="file"
                    accept=".csv"
                    className="hidden"
                    onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                  />
                </label>
              </div>
              <div className="text-[11px] text-muted-foreground">
                Supports bulk intake for the Hire-to-Pay flow.
              </div>
            </>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button disabled={!file} onClick={confirm}>
            Import {file ? `1 file` : ""}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
