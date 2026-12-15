"use client";

import * as React from "react";
import * as XLSX from "xlsx";
import Link from "next/link";
import {
  Upload,
  Download,
  FileSpreadsheet,
  UserPlus,
  Check,
  Loader2,
  FileText,
  Wand2,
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
  bankName: string;
  employeeCode: string;
  location: string;
  missing: string[];
  autofills: string[];
}

// Canonical column names the template/parser use (also recognised by the backend).
const CANONICAL: Record<string, string[]> = {
  fullName: ["full name", "name", "employee name", "employee"],
  firstName: ["first name"],
  lastName: ["last name"],
  email: ["email", "work email", "mail", "e-mail", "email id"],
  phone: ["phone", "mobile", "contact", "phone number", "mobile number"],
  department: ["department", "dept", "team"],
  designation: ["designation", "title", "role", "position", "designation/role"],
  annualCtc: ["annual ctc", "ctc", "salary", "annual salary", "salary/ctc", "gross salary"],
  joiningDate: ["joining date", "date of joining", "doj", "joining", "date of join"],
  pan: ["pan", "pan number", "pan no"],
  uan: ["uan", "uan number", "uan no"],
  bankAccount: ["bank account", "account number", "bank account number", "account no", "account"],
  ifsc: ["ifsc", "ifsc code", "bank ifsc"],
  bankName: ["bank name", "bank"],
  employeeCode: ["employee code", "emp code", "employee id", "code", "emp id"],
  location: ["location", "city"],
};

function buildHeaderMap(headers: string[]): Record<string, string> {
  const map: Record<string, string> = {};
  for (const h of headers) {
    const key = String(h).trim().toLowerCase();
    for (const [field, aliases] of Object.entries(CANONICAL)) {
      if (!map[field] && aliases.includes(key)) map[field] = h;
    }
  }
  return map;
}

function parseCtcValue(v: unknown): number {
  if (v === null || v === undefined) return 0;
  if (typeof v === "number") return normalizeCtc(v);
  const s = String(v).trim();
  if (!s) return 0;
  const lpa = s.match(/([\d.]+)\s*(lpa|lakh|lac)/i);
  if (lpa) return Math.round(parseFloat(lpa[1]) * 100000);
  const cleaned = s.replace(/[^0-9.]/g, "");
  if (!cleaned) return 0;
  return normalizeCtc(parseFloat(cleaned));
}

function normalizeCtc(n: number): number {
  if (!isFinite(n) || n <= 0) return 0;
  return Math.round(n < 100000 ? n * 12 : n);
}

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
  return String(v).trim().slice(0, 10);
}

function parseRow(r: Record<string, any>, map: Record<string, string>): ParsedRow {
  const get = (field: string) => {
    const h = map[field];
    return h ? String(r[h] ?? "").trim() : "";
  };

  const firstName = get("firstName");
  const lastName = get("lastName");
  const fullName =
    get("fullName") || [firstName, lastName].filter(Boolean).join(" ").trim();

  const email = get("email");
  const phone = get("phone");
  const department = get("department");
  const designation = get("designation");
  const annualCtc = parseCtcValue(get("annualCtc"));
  const joiningDate = normalizeDate(get("joiningDate"));
  const pan = get("pan");
  const uan = get("uan");
  const bankAccount = get("bankAccount");
  const ifsc = get("ifsc");
  const bankName = get("bankName");
  const employeeCode = get("employeeCode");
  const location = get("location");

  const missing: string[] = [];
  if (!fullName) missing.push("Full Name");

  const autofills: string[] = [];
  if (!email) autofills.push("Email");
  if (!designation) autofills.push("Designation");
  if (!department) autofills.push("Department");
  if (!joiningDate) autofills.push("Joining Date");
  if (!employeeCode) autofills.push("Employee Code");
  if (!annualCtc) autofills.push("CTC");

  return {
    fullName,
    email,
    phone,
    department,
    designation,
    annualCtc,
    joiningDate,
    pan,
    uan,
    bankAccount,
    ifsc,
    bankName,
    employeeCode,
    location,
    missing,
    autofills,
  };
}

const TEMPLATE_HEADERS = [
  "Full Name",
  "Email",
  "Phone",
  "Department",
  "Designation",
  "Annual CTC",
  "Joining Date",
  "PAN",
  "UAN",
  "Bank Account",
  "IFSC",
  "Employee Code",
];

const TEMPLATE_ROWS = [
  ["Aditi Kapoor", "aditi.kapoor@2020technologies.in", "+91 98100 11223", "Engineering", "Frontend Engineer", 1400000, "2026-12-01", "ABCDK1234L", "101555123456", "XXXXXXX1234", "HDFC0001234", "2020-0220"],
  ["Rohan Malhotra", "", "+91 99870 22334", "Sales", "", 960000, "2026-12-01", "", "", "XXXXXXX5678", "ICIC0000441", ""],
  ["Sneha Kulkarni", "sneha.kulkarni@2020technologies.in", "", "", "Finance Analyst", "₹11,00,000", "", "CDLSK9012N", "101555345678", "XXXXXXX9012", "SBIN0004455", ""],
  ["Vikram Chauhan", "", "+91 98110 55667", "Operations", "Operations Associate", "720000", "2026-12-05", "", "", "", "", ""],
];

const SAMPLE_ROWS: ParsedRow[] = [
  { fullName: "Aditi Kapoor", email: "aditi.kapoor@2020technologies.in", phone: "+91 98100 11223", department: "Engineering", designation: "Frontend Engineer", annualCtc: 1400000, joiningDate: "2026-12-01", pan: "ABCDK1234L", uan: "101555123456", bankAccount: "XXXXXXX1234", ifsc: "HDFC0001234", bankName: "", employeeCode: "2020-0220", location: "Gurugram", missing: [], autofills: [] },
  { fullName: "Rohan Malhotra", email: "", phone: "+91 99870 22334", department: "Sales", designation: "", annualCtc: 960000, joiningDate: "2026-12-01", pan: "", uan: "", bankAccount: "XXXXXXX5678", ifsc: "ICIC0000441", bankName: "", employeeCode: "", location: "Gurugram", missing: [], autofills: ["Email", "Designation"] },
  { fullName: "Sneha Kulkarni", email: "sneha.kulkarni@2020technologies.in", phone: "", department: "", designation: "Finance Analyst", annualCtc: 1100000, joiningDate: "", pan: "CDLSK9012N", uan: "101555345678", bankAccount: "XXXXXXX9012", ifsc: "SBIN0004455", bankName: "", employeeCode: "", location: "Gurugram", missing: [], autofills: ["Department", "Joining Date", "Employee Code"] },
  { fullName: "Vikram Chauhan", email: "", phone: "+91 98110 55667", department: "Operations", designation: "Operations Associate", annualCtc: 720000, joiningDate: "2026-12-05", pan: "", uan: "", bankAccount: "", ifsc: "", bankName: "", employeeCode: "", location: "Gurugram", missing: [], autofills: ["Email", "Employee Code"] },
];

const EMPTY_FORM = {
  fullName: "",
  email: "",
  employeeCode: "",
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
  pfEnabled: true,
};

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

  const importableRows = rows.filter((r) => r.fullName);

  const setFormField = (key: keyof typeof EMPTY_FORM, value: string | boolean) =>
    setForm((f) => ({ ...f, [key]: value } as typeof EMPTY_FORM));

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
    if (!json.length) {
      toast("No rows found in file", "error");
      return;
    }
    const headerMap = buildHeaderMap(Object.keys(json[0] ?? {}));
    setRows(json.map((r: any) => parseRow(r, headerMap)));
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
    setRows(SAMPLE_ROWS);
    setFileName("sample-employees.xlsx");
  };

  const importBulk = async () => {
    if (importableRows.length === 0) return;
    setImporting(true);
    try {
      const payload = importableRows.map((r) => ({
        fullName: r.fullName,
        email: r.email,
        phone: r.phone,
        department: r.department,
        designation: r.designation,
        annualCtc: r.annualCtc,
        joiningDate: r.joiningDate,
        location: r.location,
        pan: r.pan,
        uan: r.uan,
        bankAccount: r.bankAccount,
        ifsc: r.ifsc,
        bankName: r.bankName,
        employeeCode: r.employeeCode,
      }));
      const res = await apiFetch<{ importedCount: number; employees: any[] }>(
        "/api/employees/bulk",
        { method: "POST", body: JSON.stringify({ employees: payload }) }
      );
      toast(`Imported ${res.importedCount} employees to workspace`);
      setHires((h) => [
        ...h,
        ...importableRows.map((r, i) => ({
          id: `imp-${Date.now()}-${i}`,
          name: r.fullName,
          email: r.email,
          department: r.department || "General",
          designation: r.designation || "Executive",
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

  const formMissing = form.fullName.trim() ? [] : ["Full Name"];

  const addSingle = async () => {
    if (formMissing.length > 0) {
      toast(`Missing: ${formMissing.join(", ")}`, "error");
      return;
    }
    setAdding(true);
    try {
      const res = await apiFetch<{ data: any }>("/api/employees", {
        method: "POST",
        body: JSON.stringify({ ...form, annualCtc: Number(form.annualCtc) || 0 }),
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
          ctc: Number(form.annualCtc) || 0,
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
      <PageHeader
        title="Onboarding"
        description="Hire-to-Pay — smart upload or single employee onboarding"
        actions={
          <Link href="/offer-letter">
            <Button variant="outline">
              <FileText className="h-4 w-4" strokeWidth={1.5} />
              Generate Offer Letter
            </Button>
          </Link>
        }
      />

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
                    Columns are auto-detected. Missing fields (Email, Designation, Phone,
                    Joining Date) are filled in automatically.
                  </div>
                  <button
                    onClick={loadSample}
                    className="mt-1 text-[12px] font-medium text-accent hover:underline"
                  >
                    Load Sample Employees (1-Click Demo)
                  </button>
                </div>

                {fileName && (
                  <div className="flex items-center gap-2 text-[12px] text-muted-foreground">
                    <FileText className="h-3.5 w-3.5" strokeWidth={1.5} />
                    {fileName} · {rows.length} rows · {importableRows.length} importable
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
                          <TableHead>Status</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {rows.map((r, i) => (
                          <TableRow key={i}>
                            <TableCell>
                              <div className="text-[13px] font-medium">{r.fullName || "—"}</div>
                              <div className="text-[11px] text-muted-foreground">
                                {r.email || "auto email"}
                              </div>
                            </TableCell>
                            <TableCell className="text-muted-foreground">
                              {r.department || "General"}
                            </TableCell>
                            <TableCell className="text-muted-foreground">
                              {r.designation || "Executive"}
                            </TableCell>
                            <TableCell className="text-right tabular-nums">
                              {r.annualCtc ? `₹${r.annualCtc.toLocaleString("en-IN")}` : "—"}
                            </TableCell>
                            <TableCell>
                              {r.missing.length > 0 ? (
                                <Badge variant="warning">{r.missing.length} missing</Badge>
                              ) : r.autofills.length > 0 ? (
                                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#1D4ED8]">
                                  <Wand2 className="h-3 w-3" strokeWidth={1.5} />
                                  Auto-fill {r.autofills.length}
                                </span>
                              ) : (
                                <Badge variant="success">Ready</Badge>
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
                    disabled={importableRows.length === 0 || importing}
                    onClick={importBulk}
                  >
                    {importing ? (
                      <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.5} />
                    ) : (
                      <Upload className="h-4 w-4" strokeWidth={1.5} />
                    )}
                    Import {importableRows.length} Employee{importableRows.length === 1 ? "" : "s"} to Workspace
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
                  <Field label="Employee Code (optional)">
                    <Input value={form.employeeCode} onChange={(e) => setFormField("employeeCode", e.target.value)} placeholder="e.g., 392 or EMP-001 (leave blank to auto-generate)" />
                  </Field>
                  <Field label="Work email (optional)">
                    <Input type="email" value={form.email} onChange={(e) => setFormField("email", e.target.value)} placeholder="auto-generated if blank" />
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
                  <Field label="PF Applicability">
                    <Select
                      value={form.pfEnabled ? "with" : "without"}
                      onValueChange={(v) => setFormField("pfEnabled", v === "with")}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select PF" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="with">With PF (Default)</SelectItem>
                        <SelectItem value="without">Without PF</SelectItem>
                      </SelectContent>
                    </Select>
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
