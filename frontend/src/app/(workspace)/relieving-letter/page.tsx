"use client";

import * as React from "react";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { Download, Save, Loader2, RefreshCw, FileText } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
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
import { apiFetch } from "@/lib/api";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import { istToday } from "@/lib/ist";
import {
  type RelievingLetterForm,
  relievingLetterTitle,
  relievingRefNo,
  relievingParagraphs,
  firstNameOf,
  BRAND_NAME,
  downloadRelievingLetterPdf,
} from "@/lib/relieving-letter";
import { SIGNATORY } from "@/lib/offer-letter";

export default function RelievingLetterPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm text-muted-foreground">Loading…</div>}>
      <RelievingLetterGenerator />
    </Suspense>
  );
}

function toDotDate(iso?: string): string {
  if (!iso) return "";
  const [y, m, d] = iso.split("-");
  if (!y || !m || !d) return iso;
  return `${d}.${m}.${y}`;
}

function dotToIso(dot?: string): string {
  if (!dot) return "";
  const m = dot.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/);
  if (m) return `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  return dot.slice(0, 10);
}

function formatSavedAt(iso?: string): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

interface PageState {
  employeeId: string | null;
  employeeCode: string;
  employeeName: string;
  salutation: string;
  designation: string;
  department: string;
  location: string;
  issueDate: string; // YYYY-MM-DD
  doj: string; // YYYY-MM-DD
  resignationDate: string; // YYYY-MM-DD
  lastWorkingDay: string; // YYYY-MM-DD
  includeExperience: boolean;
  markRelieved: boolean;
}

function RelievingLetterGenerator() {
  const searchParams = useSearchParams();
  const employeeIdParam = searchParams.get("employeeId");

  const [form, setForm] = React.useState<PageState>(() => ({
    employeeId: null,
    employeeCode: "",
    employeeName: "",
    salutation: "",
    designation: "",
    department: "",
    location: "",
    issueDate: istToday(),
    doj: "",
    resignationDate: "",
    lastWorkingDay: "",
    includeExperience: false,
    markRelieved: true,
  }));
  const [employees, setEmployees] = React.useState<any[]>([]);
  const [salutationTouched, setSalutationTouched] = React.useState(false);
  const [downloading, setDownloading] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [savedLetters, setSavedLetters] = React.useState<any[]>([]);
  const [loadingSaved, setLoadingSaved] = React.useState(false);

  const set = <K extends keyof PageState>(key: K, value: PageState[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  // Load employee list for the pre-fill dropdown.
  React.useEffect(() => {
    let mounted = true;
    apiFetch<{ data: any[] }>("/api/employees")
      .then((res) => {
        if (mounted) setEmployees(res.data ?? []);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  const loadSaved = React.useCallback(async () => {
    setLoadingSaved(true);
    try {
      const res = await apiFetch<{ data: any[] }>("/api/relieving-letters");
      setSavedLetters(res.data ?? []);
    } catch {
      // keep previous list on transient failures
    } finally {
      setLoadingSaved(false);
    }
  }, []);

  React.useEffect(() => {
    loadSaved();
  }, [loadSaved]);

  // Pre-fill from ?employeeId= query param (per-row "Relieving Letter" action).
  React.useEffect(() => {
    if (!employeeIdParam) return;
    let mounted = true;
    apiFetch<{ data: any }>(`/api/employees/${employeeIdParam}`)
      .then((res) => {
        if (!mounted || !res.data) return;
        applyEmployee(res.data);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [employeeIdParam]);

  const applyEmployee = (e: any) => {
    const name = `${e.firstName ?? ""} ${e.lastName ?? ""}`.trim();
    setForm((f) => ({
      ...f,
      employeeId: e.id,
      employeeCode: e.employeeCode ?? "",
      employeeName: name,
      salutation: (e.firstName ?? "").trim() || name.split(" ")[0] || "",
      designation: e.designation ?? "",
      department: e.department ?? "",
      location: e.location ? `${e.location}.` : f.location,
      doj: e.dateOfJoining?.slice(0, 10) ?? "",
    }));
    setSalutationTouched(false);
  };

  const handleEmployeeSelect = (id: string) => {
    const emp = employees.find((e) => e.id === id);
    if (emp) applyEmployee(emp);
  };

  const handleNameChange = (value: string) => {
    set("employeeName", value);
    if (!salutationTouched) {
      set("salutation", value.trim().split(/\s+/)[0] || "");
    }
  };

  const applySaved = (r: any) => {
    setForm((f) => ({
      ...f,
      employeeId: r.employeeId ?? null,
      employeeCode: r.employeeCode ?? "",
      employeeName: r.employeeName ?? "",
      salutation: r.salutation ?? "",
      designation: r.designation ?? "",
      department: r.department ?? "",
      location: r.location ?? f.location,
      issueDate: dotToIso(r.issueDate) || f.issueDate,
      doj: dotToIso(r.dateOfJoining) ?? "",
      resignationDate: dotToIso(r.resignationDate) ?? "",
      lastWorkingDay: dotToIso(r.lastWorkingDay) ?? "",
      includeExperience: !!r.includeExperience,
    }));
    setSalutationTouched(false);
  };

  const downloadSaved = async (r: any) => {
    const formForPdf: RelievingLetterForm = {
      employeeId: r.employeeId ?? null,
      employeeCode: r.employeeCode ?? "",
      employeeName: r.employeeName ?? "",
      salutation: r.salutation ?? "",
      designation: r.designation ?? "",
      department: r.department ?? "",
      location: r.location ?? "",
      issueDate: r.issueDate ?? "",
      dateOfJoining: r.dateOfJoining ?? "",
      resignationDate: r.resignationDate ?? "",
      lastWorkingDay: r.lastWorkingDay ?? "",
      includeExperience: !!r.includeExperience,
    };
    try {
      await downloadRelievingLetterPdf(formForPdf);
      toast("Relieving letter PDF downloaded");
    } catch (e: any) {
      toast(e?.message ?? "PDF generation failed", "error");
    }
  };

  const buildPayload = (): RelievingLetterForm => ({
    employeeId: form.employeeId,
    employeeCode: form.employeeCode,
    employeeName: form.employeeName,
    salutation: form.salutation,
    designation: form.designation,
    department: form.department,
    location: form.location,
    issueDate: toDotDate(form.issueDate),
    dateOfJoining: toDotDate(form.doj),
    resignationDate: toDotDate(form.resignationDate),
    lastWorkingDay: toDotDate(form.lastWorkingDay),
    includeExperience: form.includeExperience,
  });

  const buildSavePayload = () => ({
    ...buildPayload(),
    letterNumber: relievingRefNo(buildPayload()),
    markRelieved: form.markRelieved,
  });

  const handleDownload = async () => {
    setDownloading(true);
    try {
      await downloadRelievingLetterPdf(buildPayload());
      toast("Relieving letter PDF downloaded");
    } catch (e: any) {
      toast(e?.message ?? "PDF generation failed", "error");
    } finally {
      setDownloading(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await apiFetch("/api/relieving-letters", {
        method: "POST",
        body: JSON.stringify(buildSavePayload()),
      });
      toast("Relieving letter saved to record successfully");
      await loadSaved();
    } catch (e: any) {
      toast(e?.message ?? "Save failed", "error");
    } finally {
      setSaving(false);
    }
  };

  const payload = buildPayload();

  return (
    <div>
      <PageHeader
        title="Generate Relieving Letter"
        description="Draft, preview and download a 2020Technologies relieving cum experience letter"
        actions={
          <>
            <Button variant="outline" onClick={handleSave} disabled={saving}>
              {saving ? <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.5} /> : <Save className="h-4 w-4" strokeWidth={1.5} />}
              {saving ? "Saving..." : "Save to Record"}
            </Button>
            <Button onClick={handleDownload} disabled={downloading}>
              {downloading ? <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.5} /> : <Download className="h-4 w-4" strokeWidth={1.5} />}
              Download Relieving Letter PDF
            </Button>
          </>
        }
      />

      <div className="grid gap-4 xl:grid-cols-[420px_1fr]">
        {/* ============ Form ============ */}
        <div className="space-y-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-[13px]">Employee &amp; Separation Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="space-y-1.5">
                <Label>Select Existing Employee (optional)</Label>
                <Select value={form.employeeId ?? ""} onValueChange={handleEmployeeSelect}>
                  <SelectTrigger>
                    <SelectValue placeholder="Choose an employee to pre-fill…" />
                  </SelectTrigger>
                  <SelectContent>
                    {employees.map((e) => (
                      <SelectItem key={e.id} value={e.id}>
                        {e.employeeCode} · {e.firstName} {e.lastName}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <GridField label="Employee Code">
                <Input value={form.employeeCode} onChange={(e) => set("employeeCode", e.target.value)} placeholder="e.g., 0099" />
              </GridField>
              <GridField label="Employee Name">
                <Input value={form.employeeName} onChange={(e) => handleNameChange(e.target.value)} placeholder="Saloni Chauhan" />
              </GridField>
              <GridField label='Salutation Name ("Dear ___")'>
                <Input
                  value={form.salutation}
                  onChange={(e) => {
                    setSalutationTouched(true);
                    set("salutation", e.target.value);
                  }}
                  placeholder="Saloni"
                />
              </GridField>
              <div className="grid grid-cols-2 gap-3">
                <GridField label="Designation">
                  <Input value={form.designation} onChange={(e) => set("designation", e.target.value)} placeholder="Customer Support" />
                </GridField>
                <GridField label="Department">
                  <Input value={form.department} onChange={(e) => set("department", e.target.value)} />
                </GridField>
              </div>
              <GridField label="Location / City">
                <Input value={form.location} onChange={(e) => set("location", e.target.value)} />
              </GridField>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-[13px]">Dates</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <GridField label="Issue Date">
                <Input type="date" value={form.issueDate} onChange={(e) => e.target.value && set("issueDate", e.target.value)} />
              </GridField>
              <div className="grid grid-cols-2 gap-3">
                <GridField label="Date of Joining (DOJ)">
                  <Input type="date" value={form.doj} onChange={(e) => set("doj", e.target.value)} />
                </GridField>
                <GridField label="Resignation Date">
                  <Input type="date" value={form.resignationDate} onChange={(e) => set("resignationDate", e.target.value)} />
                </GridField>
              </div>
              <GridField label="Last Working Day (LWD / Relieving Date)">
                <Input type="date" value={form.lastWorkingDay} onChange={(e) => set("lastWorkingDay", e.target.value)} />
              </GridField>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-[13px]">Letter Options</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="inline-flex w-full items-center rounded-lg bg-[#F1F5F9] p-1">
                <button
                  onClick={() => set("includeExperience", false)}
                  className={cn(
                    "flex-1 rounded-md px-3 py-1.5 text-[12px] font-medium transition-colors",
                    !form.includeExperience ? "bg-white text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  Relieving Letter
                </button>
                <button
                  onClick={() => set("includeExperience", true)}
                  className={cn(
                    "flex-1 rounded-md px-3 py-1.5 text-[12px] font-medium transition-colors",
                    form.includeExperience ? "bg-white text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  Relieving cum Experience
                </button>
              </div>
              <label className="flex items-center gap-2 text-[13px] text-foreground">
                <Checkbox
                  checked={form.markRelieved}
                  onCheckedChange={(v) => set("markRelieved", v === true)}
                />
                Mark employee status as Relieved
              </label>
            </CardContent>
          </Card>
        </div>

        {/* ============ Live preview ============ */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Live Document Preview
            </span>
            <span className="text-[11px] text-muted-foreground">{payload.issueDate || "—"}</span>
          </div>
          <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
            <PreviewDocument payload={payload} />
          </div>
        </div>
      </div>

      {/* ============ Saved Relieving Letters ============ */}
      <div className="mt-8">
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-[13px]">Saved Relieving Letters</CardTitle>
            <Button variant="ghost" size="sm" onClick={loadSaved} disabled={loadingSaved}>
              <RefreshCw className={`h-3.5 w-3.5 ${loadingSaved ? "animate-spin" : ""}`} strokeWidth={1.5} />
              Refresh
            </Button>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Employee Code</TableHead>
                  <TableHead>Employee Name</TableHead>
                  <TableHead>Designation</TableHead>
                  <TableHead>Ref No</TableHead>
                  <TableHead>Last Working Day</TableHead>
                  <TableHead>Saved On</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loadingSaved ? (
                  <TableRow>
                    <TableCell colSpan={7} className="h-24 text-center text-muted-foreground">
                      <Loader2 className="mx-auto h-4 w-4 animate-spin" strokeWidth={1.5} />
                    </TableCell>
                  </TableRow>
                ) : savedLetters.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="h-24 text-center text-muted-foreground">
                      No relieving letters saved yet.
                    </TableCell>
                  </TableRow>
                ) : (
                  savedLetters.map((r) => (
                    <TableRow key={r.id}>
                      <TableCell className="font-medium">{r.employeeCode || "—"}</TableCell>
                      <TableCell>{r.employeeName || "—"}</TableCell>
                      <TableCell>{r.designation || "—"}</TableCell>
                      <TableCell className="tabular-nums text-muted-foreground">
                        {r.letterNumber || "—"}
                      </TableCell>
                      <TableCell>{r.lastWorkingDay || "—"}</TableCell>
                      <TableCell className="text-[12px] text-muted-foreground">
                        {formatSavedAt(r.createdAt)}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Button variant="ghost" size="sm" onClick={() => applySaved(r)}>
                            Load
                          </Button>
                          <Button variant="ghost" size="sm" onClick={() => downloadSaved(r)}>
                            <FileText className="h-3.5 w-3.5" strokeWidth={1.5} />
                            PDF
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function GridField({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      {children}
    </div>
  );
}

function PreviewDocument({ payload }: { payload: RelievingLetterForm }) {
  const paragraphs = relievingParagraphs(payload);
  return (
    <div className="font-serif text-[13px] leading-relaxed text-[#1f2937]">
      {/* Letterhead */}
      <div className="border-b border-slate-200 px-8 pt-6 pb-5">
        <div className="flex items-start justify-between">
          <img src="/2020-logo.png" alt="2020Technologies" className="h-[44px] w-auto" />
          <div className="text-right text-[11px] italic text-muted-foreground">Private &amp; Confidential</div>
        </div>
        <div className="mt-5 flex items-start justify-between">
          <div className="text-[12px] text-muted-foreground">Ref No: {relievingRefNo(payload)}</div>
          <div className="text-[12px] text-muted-foreground">{payload.issueDate || "—"}</div>
        </div>
        <div className="mt-6 text-center">
          <div className="text-[20px] font-bold tracking-wide text-[#0F172A] underline underline-offset-4">
            {relievingLetterTitle(payload.includeExperience)}
          </div>
        </div>
      </div>

      <div className="space-y-4 px-8 py-6">
        <div>
          <div>{payload.employeeName || "Employee"},</div>
          <div>{payload.location}</div>
        </div>

        <p>Dear {payload.salutation || "Employee"},</p>

        {paragraphs.map((p, i) => (
          <p key={i} className="text-[#374151]">
            {p}
          </p>
        ))}

        {/* Signatory block */}
        <div className="mt-8 border-t border-slate-100 pt-4">
          <div className="font-bold">For {BRAND_NAME},</div>
          <SignatureGraphic />
          <div className="font-bold">{SIGNATORY.name}</div>
          <div className="text-[12px] text-muted-foreground">{SIGNATORY.title}</div>
        </div>
      </div>
    </div>
  );
}

function SignatureGraphic() {
  return (
    <svg width="150" height="54" viewBox="0 0 150 54" aria-label="Rahul Nishad signature">
      <text
        x="4"
        y="40"
        fontFamily='"Segoe Script", "Brush Script MT", "Snell Roundhand", cursive'
        fontStyle="italic"
        fontWeight="600"
        fontSize="34"
        fill="#1E3A8A"
      >
        Rahul
      </text>
      <path d="M4 46 C 38 52, 86 44, 146 50" fill="none" stroke="#1E3A8A" strokeWidth="1.5" />
    </svg>
  );
}
