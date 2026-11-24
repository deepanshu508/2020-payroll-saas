"use client";

import * as React from "react";
import * as XLSX from "xlsx";
import {
  Upload,
  Download,
  FileSpreadsheet,
  UserPlus,
  Check,
  Loader2,
  CheckCircle2,
  Circle,
  FileText,
} from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { apiFetch } from "@/lib/api";
import { toast } from "@/lib/toast";

const DEPARTMENTS = ["Engineering", "Sales", "Finance", "Operations", "Human Resources"];

const STAGES = ["Offer Letter", "KYC & Docs", "Bank & Statutory", "Synced to Payroll"];

interface Hire {
  id: string;
  name: string;
  email: string;
  department: string;
  designation: string;
  ctc: number;
  stage: number;
}

interface ParsedRow {
  fullName: string;
  email: string;
  phone: string;
  department: string;
  designation: string;
  annualCtc: number;
  joiningDate: string;
  pan: string;
  uan: string;
  bankAccount: string;
  ifsc: string;
  missing: string[];
}

const REQUIRED: { key: keyof Omit<ParsedRow, "missing">; label: string }[] = [
  { key: "fullName", label: "Full Name" },
  { key: "email", label: "Email" },
  { key: "department", label: "Department" },
  { key: "designation", label: "Designation" },
  { key: "annualCtc", label: "CTC" },
  { key: "joiningDate", label: "Joining Date" },
  { key: "pan", label: "PAN" },
  { key: "uan", label: "UAN" },
];

const TEMPLATE_HEADERS = [
  "Full Name",
  "Work Email",
  "Phone",
  "Department",
  "Designation",
  "Annual CTC",
  "Joining Date",
  "PAN",
  "UAN",
  "Bank Account",
  "IFSC",
];

const TEMPLATE_ROWS = [
  ["Aditi Kapoor", "aditi.kapoor@2020technologies.in", "+91 98100 11223", "Engineering", "Frontend Engineer", 1400000, "2026-12-01", "ABCDK1234L", "101555123456", "XXXXXXX1234", "HDFC0001234"],
  ["Rohan Malhotra", "rohan.malhotra@2020technologies.in", "+91 99870 22334", "Sales", "Account Executive", 960000, "2026-12-01", "BCDLR5678M", "101555234567", "XXXXXXX5678", "ICIC0000441"],
  ["Sneha Kulkarni", "sneha.kulkarni@2020technologies.in", "+91 90290 33445", "Finance", "Finance Analyst", 1100000, "2026-12-01", "CDLSK9012N", "101555345678", "XXXXXXX9012", "SBIN0004455"],
];

const SAMPLE_ROWS: Omit<ParsedRow, "missing">[] = [
  { fullName: "Aditi Kapoor", email: "aditi.kapoor@2020technologies.in", phone: "+91 98100 11223", department: "Engineering", designation: "Frontend Engineer", annualCtc: 1400000, joiningDate: "2026-12-01", pan: "ABCDK1234L", uan: "101555123456", bankAccount: "XXXXXXX1234", ifsc: "HDFC0001234" },
  { fullName: "Rohan Malhotra", email: "rohan.malhotra@2020technologies.in", phone: "+91 99870 22334", department: "Sales", designation: "Account Executive", annualCtc: 960000, joiningDate: "2026-12-01", pan: "BCDLR5678M", uan: "101555234567", bankAccount: "XXXXXXX5678", ifsc: "ICIC0000441" },
  { fullName: "Sneha Kulkarni", email: "sneha.kulkarni@2020technologies.in", phone: "+91 90290 33445", department: "Finance", designation: "Finance Analyst", annualCtc: 1100000, joiningDate: "2026-12-01", pan: "CDLSK9012N", uan: "101555345678", bankAccount: "XXXXXXX9012", ifsc: "SBIN0004455" },
  { fullName: "Vikram Chauhan", email: "vikram.chauhan@2020technologies.in", phone: "+91 98110 55667", department: "Operations", designation: "Operations Associate", annualCtc: 720000, joiningDate: "2026-12-05", pan: "DVCK4456P", uan: "101555456789", bankAccount: "XXXXXXX4456", ifsc: "UTIB0000231" },
  { fullName: "Meera Nair", email: "meera.nair@2020technologies.in", phone: "+91 99880 77889", department: "Human Resources", designation: "HR Associate", annualCtc: 640000, joiningDate: "2026-12-05", pan: "EMNK7890Q", uan: "101555567890", bankAccount: "XXXXXXX7890", ifsc: "KKBK0000441" },
];

const EMPTY_FORM = {
  fullName: "",
  email: "",
  phone: "",
  department: "",
  designation: "",
  annualCtc: "",
  joiningDate: "",
  location: "Gurugram",
  pan: "",
  uan: "",
  bankAccount: "",
  ifsc: "",
};

function normalizeDate(v: any): string {
  if (!v) return "";
  if (v instanceof Date) {
    const y = v.getFullYear();
    const m = String(v.getMonth() + 1).padStart(2, "0");
    const d = String(v.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }
  if (typeof v === "number") {
    const d = new Date(Math.round((v - 25569) * 86400 * 1000));
    return d.toISOString().slice(0, 10);
  }
  return String(v).slice(0, 10);
}

function validateRow(r: Omit<ParsedRow, "missing">): string[] {
  const missing: string[] = [];
  for (const f of REQUIRED) {
    const val = r[f.key] as any;
    if (
      val === undefined ||
      val === null ||
      val === "" ||
      (typeof val === "number" && (isNaN(val) || val <= 0))
    ) {
      missing.push(f.label);
    }
  }
  return missing;
}

export default function OnboardingPage() {
  const [mode, setMode] = React.useState<"upload" | "single">("upload");

  // Smart upload state
  const [rows, setRows] = React.useState<ParsedRow[]>([]);
  const [fileName, setFileName] = React.useState<string | null>(null);
  const [importing, setImporting] = React.useState(false);
  const [dragging, setDragging] = React.useState(false);

  // Single form state
  const [form, setForm] = React.useState(EMPTY_FORM);
  const [adding, setAdding] = React.useState(false);

  // Pipeline tracker
  const [hires, setHires] = React.useState<Hire[]>([
    { id: "h1", name: "Aditi Kapoor", email: "aditi.kapoor@2020technologies.in", department: "Engineering", designation: "Frontend Engineer", ctc: 1400000, stage: 1 },
    { id: "h2", name: "Rohan Malhotra", email: "rohan.malhotra@2020technologies.in", department: "Sales", designation: "Account Executive", ctc: 960000, stage: 2 },
  ]);

  // Restore draft from localStorage
  React.useEffect(() => {
    try {
      const raw = localStorage.getItem("2020.onboarding.draft");
      if (raw) setForm({ ...EMPTY_FORM, ...JSON.parse(raw) });
    } catch {}
  }, []);

  const validRows = rows.filter((r) => r.missing.length === 0);

  const setFormField = (key: keyof typeof EMPTY_FORM, value: string) =>
    setForm((f) => ({ ...f, [key]: value }));

  const downloadTemplate = () => {
    const ws = XLSX.utils.aoa_to_sheet([TEMPLATE_HEADERS, ...TEMPLATE_ROWS]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Employees");
    XLSX.writeFile(wb, "2020_Employee_Onboarding_Template.xlsx");
  };

  const parseFile = async (file: File) => {
    const buf = await file.arrayBuffer();
    const wb = XLSX.read(buf, { type: "array", cellDates: true });
    const ws = wb.Sheets[wb.SheetNames[0]];
    const json = XLSX.utils.sheet_to_json<any>(ws, { defval: "" });
    const parsed = json.map((r: any) => {
      const base = {
        fullName: String(r["Full Name"] ?? "").trim(),
        email: String(r["Work Email"] ?? "").trim(),
        phone: String(r["Phone"] ?? "").trim(),
        department: String(r["Department"] ?? "").trim(),
        designation: String(r["Designation"] ?? "").trim(),
        annualCtc: Number(r["Annual CTC"] ?? 0),
        joiningDate: normalizeDate(r["Joining Date"]),
        pan: String(r["PAN"] ?? "").trim(),
        uan: String(r["UAN"] ?? "").trim(),
        bankAccount: String(r["Bank Account"] ?? "").trim(),
        ifsc: String(r["IFSC"] ?? "").trim(),
      };
      return { ...base, missing: validateRow(base) };
    });
    setRows(parsed);
    setFileName(file.name);
  };

  const handleFiles = (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    parseFile(file).catch(() => toast("Could not parse file", "error"));
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    handleFiles(e.dataTransfer.files);
  };

  const loadSample = () => {
    setRows(SAMPLE_ROWS.map((r) => ({ ...r, missing: validateRow(r) })));
    setFileName("sample-5-employees.xlsx");
  };

  const importBulk = async () => {
    if (validRows.length === 0) return;
    setImporting(true);
    try {
      const payload = validRows.map(({ missing, ...rest }) => rest);
      const res = await apiFetch<{ importedCount: number; employees: any[] }>(
        "/api/employees/bulk",
        { method: "POST", body: JSON.stringify({ employees: payload }) }
      );
      toast(`Imported ${res.importedCount} employees to workspace`);
      setHires((h) => [
        ...h,
        ...validRows.map((r, i) => ({
          id: `imp-${Date.now()}-${i}`,
          name: r.fullName,
          email: r.email,
          department: r.department,
          designation: r.designation,
          ctc: r.annualCtc,
          stage: 3,
        })),
      ]);
      setRows([]);
      setFileName(null);
    } catch (e: any) {
      toast(e?.message ?? "Import failed", "error");
    } finally {
      setImporting(false);
    }
  };

  const formMissing = validateRow({
    fullName: form.fullName,
    email: form.email,
    phone: form.phone,
    department: form.department,
    designation: form.designation,
    annualCtc: Number(form.annualCtc) || 0,
    joiningDate: form.joiningDate,
    pan: form.pan,
    uan: form.uan,
    bankAccount: form.bankAccount,
    ifsc: form.ifsc,
  });

  const addSingle = async () => {
    if (formMissing.length > 0) {
      toast(`Missing: ${formMissing.join(", ")}`, "error");
      return;
    }
    setAdding(true);
    try {
      const res = await apiFetch<{ data: any }>("/api/employees", {
        method: "POST",
        body: JSON.stringify({ ...form, annualCtc: Number(form.annualCtc) }),
      });
      toast(`${form.fullName} onboarded & synced to Payroll`);
      setHires((h) => [
        ...h,
        {
          id: res.data?.id ?? `s-${Date.now()}`,
          name: form.fullName,
          email: form.email,
          department: form.department,
          designation: form.designation,
          ctc: Number(form.annualCtc),
          stage: 3,
        },
      ]);
      setForm(EMPTY_FORM);
      localStorage.removeItem("2020.onboarding.draft");
    } catch (e: any) {
      toast(e?.message ?? "Onboarding failed", "error");
    } finally {
      setAdding(false);
    }
  };

  const saveDraft = () => {
    localStorage.setItem("2020.onboarding.draft", JSON.stringify(form));
    toast("Draft saved");
  };

  const setStage = (id: string, stage: number) =>
    setHires((h) => h.map((x) => (x.id === id ? { ...x, stage } : x)));

  return (
    <div>
      <PageHeader title="Onboarding" description="Hire-to-Pay — smart upload or single employee onboarding" />

      {/* Step header */}
      <div className="mb-5 flex items-center gap-3">
        <StepBadge n={1} label="Add Employees" active />
        <div className="h-px w-8 bg-slate-300" />
        <StepBadge n={2} label="Setup Salary & Payroll" />
      </div>

      {/* Mode toggle */}
      <div className="mb-4 inline-flex items-center rounded-lg bg-[#F1F5F9] p-1">
        <button
          onClick={() => setMode("upload")}
          className={cn(
            "rounded-md px-3 py-1.5 text-[13px] font-medium transition-colors",
            mode === "upload" ? "bg-white text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
          )}
        >
          Smart Upload (Excel / CSV)
        </button>
        <button
          onClick={() => setMode("single")}
          className={cn(
            "rounded-md px-3 py-1.5 text-[13px] font-medium transition-colors",
            mode === "single" ? "bg-white text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
          )}
        >
          + Add Individually
        </button>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        {/* Left / main */}
        <div className="lg:col-span-2">
          {mode === "upload" ? (
            <Card>
              <CardHeader className="flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="flex items-center gap-1.5">
                  <FileSpreadsheet className="h-4 w-4 text-muted-foreground" strokeWidth={1.5} />
                  Smart Upload
                </CardTitle>
                <Button variant="outline" size="sm" onClick={downloadTemplate}>
                  <Download className="h-4 w-4" strokeWidth={1.5} />
                  Download Sample Excel Template (.xlsx)
                </Button>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Dropzone */}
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
                  <Upload className="h-5 w-5 text-muted-foreground" strokeWidth={1.5} />
                  <div className="text-[13px] font-medium text-foreground">
                    Drag &amp; drop your Excel or CSV file here, or{" "}
                    <label className="cursor-pointer text-accent hover:underline">
                      browse
                      <input
                        type="file"
                        accept=".xlsx,.xls,.csv"
                        className="hidden"
                        onChange={(e) => handleFiles(e.target.files)}
                      />
                    </label>
                  </div>
                  <div className="text-[11px] text-muted-foreground">
                    Supports .xlsx, .xls and .csv
                  </div>
                  <button
                    onClick={loadSample}
                    className="mt-1 text-[12px] font-medium text-accent hover:underline"
                  >
                    Load Sample 5 Employees (1-Click Demo)
                  </button>
                </div>

                {fileName && (
                  <div className="flex items-center gap-2 text-[12px] text-muted-foreground">
                    <FileText className="h-3.5 w-3.5" strokeWidth={1.5} />
                    {fileName} · {rows.length} rows · {validRows.length} valid
                  </div>
                )}

                {/* Preview table */}
                {rows.length > 0 && (
                  <div className="rounded-lg border border-slate-200">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Employee</TableHead>
                          <TableHead>Department</TableHead>
                          <TableHead>Designation</TableHead>
                          <TableHead className="text-right">CTC</TableHead>
                          <TableHead>Validation</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {rows.map((r, i) => (
                          <TableRow key={i}>
                            <TableCell>
                              <div className="text-[13px] font-medium">{r.fullName || "—"}</div>
                              <div className="text-[11px] text-muted-foreground">{r.email || "—"}</div>
                            </TableCell>
                            <TableCell className="text-muted-foreground">{r.department || "—"}</TableCell>
                            <TableCell className="text-muted-foreground">{r.designation || "—"}</TableCell>
                            <TableCell className="text-right tabular-nums">
                              {r.annualCtc ? `₹${r.annualCtc.toLocaleString("en-IN")}` : "—"}
                            </TableCell>
                            <TableCell>
                              {r.missing.length === 0 ? (
                                <Badge variant="success">Valid</Badge>
                              ) : (
                                <Badge variant="warning">{r.missing.length} missing</Badge>
                              )}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}

                {rows.length > 0 && (
                  <Button
                    className="w-full"
                    disabled={validRows.length === 0 || importing}
                    onClick={importBulk}
                  >
                    {importing ? (
                      <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.5} />
                    ) : (
                      <Upload className="h-4 w-4" strokeWidth={1.5} />
                    )}
                    Import {validRows.length} Employee{validRows.length === 1 ? "" : "s"} to Workspace
                  </Button>
                )}
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-1.5">
                  <UserPlus className="h-4 w-4 text-muted-foreground" strokeWidth={1.5} />
                  Single Employee Onboarding
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Full name">
                    <Input value={form.fullName} onChange={(e) => setFormField("fullName", e.target.value)} placeholder="e.g. Aditi Kapoor" />
                  </Field>
                  <Field label="Work email">
                    <Input type="email" value={form.email} onChange={(e) => setFormField("email", e.target.value)} placeholder="aditi@2020technologies.in" />
                  </Field>
                  <Field label="Phone">
                    <Input value={form.phone} onChange={(e) => setFormField("phone", e.target.value)} placeholder="+91 98XXX XXXXX" />
                  </Field>
                  <Field label="Department">
                    <Select value={form.department || undefined} onValueChange={(v) => setFormField("department", v)}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select department" />
                      </SelectTrigger>
                      <SelectContent>
                        {DEPARTMENTS.map((d) => (
                          <SelectItem key={d} value={d}>{d}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </Field>
                  <Field label="Designation">
                    <Input value={form.designation} onChange={(e) => setFormField("designation", e.target.value)} placeholder="e.g. Frontend Engineer" />
                  </Field>
                  <Field label="Annual CTC (₹)">
                    <Input type="number" value={form.annualCtc} onChange={(e) => setFormField("annualCtc", e.target.value)} placeholder="e.g. 1400000" />
                  </Field>
                  <Field label="Joining date">
                    <Input type="date" value={form.joiningDate} onChange={(e) => setFormField("joiningDate", e.target.value)} />
                  </Field>
                  <Field label="Location">
                    <Input value={form.location} onChange={(e) => setFormField("location", e.target.value)} />
                  </Field>
                  <Field label="PAN">
                    <Input value={form.pan} onChange={(e) => setFormField("pan", e.target.value)} placeholder="ABCDK1234L" />
                  </Field>
                  <Field label="UAN">
                    <Input value={form.uan} onChange={(e) => setFormField("uan", e.target.value)} placeholder="101555123456" />
                  </Field>
                  <Field label="Bank account">
                    <Input value={form.bankAccount} onChange={(e) => setFormField("bankAccount", e.target.value)} placeholder="XXXXXXX1234" />
                  </Field>
                  <Field label="IFSC">
                    <Input value={form.ifsc} onChange={(e) => setFormField("ifsc", e.target.value)} placeholder="HDFC0001234" />
                  </Field>
                </div>

                {formMissing.length > 0 && (
                  <p className="text-[12px] font-medium text-[#B45309]">
                    Missing required: {formMissing.join(", ")}
                  </p>
                )}

                <div className="flex justify-end gap-2 pt-2">
                  <Button variant="outline" onClick={saveDraft}>
                    Save draft
                  </Button>
                  <Button onClick={addSingle} disabled={adding}>
                    {adding ? (
                      <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.5} />
                    ) : (
                      <Check className="h-4 w-4" strokeWidth={1.5} />
                    )}
                    Add to pipeline
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Pipeline tracker */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle>Hire-to-Pay Pipeline</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {hires.length === 0 && (
              <p className="py-6 text-center text-[12px] text-muted-foreground">
                No hires in the pipeline yet.
              </p>
            )}
            {hires.map((h) => (
              <div key={h.id} className="rounded-lg border border-slate-200 p-3">
                <div className="flex items-center justify-between">
                  <span className="text-[13px] font-medium text-foreground">{h.name}</span>
                  <span className="text-[11px] text-muted-foreground">{h.department}</span>
                </div>
                <div className="mt-0.5 text-[11px] text-muted-foreground">
                  {h.designation} · ₹{(h.ctc / 100000).toFixed(1)}L
                </div>
                <div className="mt-2.5 flex items-center gap-1">
                  {STAGES.map((s, i) => (
                    <button
                      key={s}
                      onClick={() => setStage(h.id, i)}
                      title={s}
                      className={cn(
                        "flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium transition-colors",
                        h.stage >= i ? "bg-[#15803D] text-white" : "bg-[#F1F5F9] text-muted-foreground hover:bg-slate-200"
                      )}
                    >
                      {h.stage > i ? <Check className="h-3 w-3" strokeWidth={2} /> : i + 1}
                      <span className="hidden xl:inline">{s}</span>
                    </button>
                  ))}
                </div>
              </div>
            ))}
            <p className="text-[11px] text-muted-foreground">
              Click a stage pill to advance a hire through the pipeline.
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      {children}
    </div>
  );
}

function StepBadge({ n, label, active }: { n: number; label: string; active?: boolean }) {
  return (
    <div className="flex items-center gap-2">
      <span
        className={cn(
          "flex h-6 w-6 items-center justify-center rounded-full text-[12px] font-semibold",
          active ? "bg-accent text-white" : "border border-slate-300 bg-white text-muted-foreground"
        )}
      >
        {n}
      </span>
      <span className={cn("text-[13px] font-medium", active ? "text-foreground" : "text-muted-foreground")}>
        {label}
      </span>
    </div>
  );
}
