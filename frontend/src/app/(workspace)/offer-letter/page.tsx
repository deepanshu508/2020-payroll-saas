"use client";

import * as React from "react";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { Download, Save, Loader2, RefreshCw, FileText } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { apiFetch } from "@/lib/api";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import {
  type OfferLetterForm,
  type AnnexureRow,
  defaultForm,
  computeAnnexure,
  annexureGross,
  annexureTotalCtc,
  annexureNetInHand,
  ctcInWords,
  formatMonthlyCtc,
  offerLetterClauses,
  JOINING_DOCUMENTS,
  visibleAnnexureRows,
  SIGNATORY,
  BRAND_NAME,
  designationLabel,
  downloadOfferLetterPdf,
} from "@/lib/offer-letter";
import { istToday } from "@/lib/ist";

export default function OfferLetterPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm text-muted-foreground">Loading…</div>}>
      <OfferLetterGenerator />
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

function toPfMode(value?: string): "with" | "without" {
  return value === "without" ? "without" : "with";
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
  location: string;
  offerDate: string; // YYYY-MM-DD
  doj: string; // YYYY-MM-DD
  clientName: string;
  designation: string;
  grade: string;
  monthlyCtc: number;
  pfMode: "with" | "without";
  signatoryName: string;
  signatoryTitle: string;
  annexure: AnnexureRow[];
}

function OfferLetterGenerator() {
  const searchParams = useSearchParams();
  const employeeIdParam = searchParams.get("employeeId");

  const [form, setForm] = React.useState<PageState>(() => ({
    ...defaultForm(),
    offerDate: istToday(),
    doj: "",
    annexure: computeAnnexure(0, "with"),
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
    apiFetch<{ data: any[] }>("/api/employees?status=Active")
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
      const res = await apiFetch<{ data: any[] }>("/api/offer-letters");
      setSavedLetters(res.data ?? []);
    } catch {
      // keep the previous list on transient failures
    } finally {
      setLoadingSaved(false);
    }
  }, []);

  React.useEffect(() => {
    loadSaved();
  }, [loadSaved]);

  // Pre-fill from ?employeeId= query param (per-row "Offer Letter" action).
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
    const annual = e.salary?.annualCTC ?? e.annualCtc ?? 0;
    const monthly = annual > 0 ? Math.round(annual / 12) : 0;
    const pfMode: "with" | "without" = e.pfEnabled !== false ? "with" : "without";
    const name = `${e.firstName ?? ""} ${e.lastName ?? ""}`.trim();
    setForm((f) => ({
      ...f,
      employeeId: e.id,
      employeeCode: e.employeeCode ?? "",
      employeeName: name,
      salutation: (e.firstName ?? "").trim() || name.split(" ")[0] || "",
      location: e.location ? `${e.location}.` : f.location,
      doj: e.dateOfJoining?.slice(0, 10) ?? "",
      designation: e.designation ?? "",
      monthlyCtc: monthly,
      pfMode,
      annexure: computeAnnexure(monthly, pfMode),
    }));
    setSalutationTouched(false);
  };

  const handleEmployeeSelect = (id: string) => {
    const emp = employees.find((e) => e.id === id);
    if (emp) applyEmployee(emp);
  };

  const applySaved = (r: any) => {
    const pfMode = toPfMode(r.pfMode);
    const monthly = Number(r.monthlyCtc) || 0;
    const annexure =
      Array.isArray(r.annexure) && r.annexure.length > 0
        ? r.annexure.map((a: any) => ({
            head: a.head,
            monthly: Number(a.monthly) || 0,
            annual: Number(a.annual) || 0,
            editable: true,
          }))
        : computeAnnexure(monthly, pfMode);
    setForm((f) => ({
      ...f,
      employeeId: r.employeeId ?? null,
      employeeCode: r.employeeCode ?? "",
      employeeName: r.employeeName ?? "",
      salutation: r.salutation ?? "",
      location: r.location ?? f.location,
      offerDate: dotToIso(r.offerDate) || f.offerDate,
      doj: dotToIso(r.doj) ?? "",
      clientName: r.clientName ?? f.clientName,
      designation: r.designation ?? "",
      grade: r.grade ?? "S1",
      monthlyCtc: monthly,
      pfMode,
      signatoryName: r.signatoryName ?? f.signatoryName,
      signatoryTitle: r.signatoryTitle ?? f.signatoryTitle,
      annexure,
    }));
    setSalutationTouched(false);
  };

  const downloadSaved = async (r: any) => {
    const pfMode = toPfMode(r.pfMode);
    const monthly = Number(r.monthlyCtc) || 0;
    const annexure =
      Array.isArray(r.annexure) && r.annexure.length > 0
        ? r.annexure.map((a: any) => ({
            head: a.head,
            monthly: Number(a.monthly) || 0,
            annual: Number(a.annual) || 0,
            editable: true,
          }))
        : computeAnnexure(monthly, pfMode);
    const formForPdf: OfferLetterForm = {
      employeeId: r.employeeId ?? null,
      employeeCode: r.employeeCode ?? "",
      employeeName: r.employeeName ?? "",
      salutation: r.salutation ?? "",
      location: r.location ?? "",
      offerDate: r.offerDate ?? "",
      doj: r.doj ?? "",
      clientName: r.clientName ?? "",
      designation: r.designation ?? "",
      grade: r.grade ?? "",
      monthlyCtc: monthly,
      pfMode,
      signatoryName: r.signatoryName ?? SIGNATORY.name,
      signatoryTitle: r.signatoryTitle ?? SIGNATORY.title,
      annexure,
    };
    try {
      await downloadOfferLetterPdf(formForPdf);
      toast("Offer letter PDF downloaded");
    } catch (e: any) {
      toast(e?.message ?? "PDF generation failed", "error");
    }
  };

  const handleNameChange = (value: string) => {
    set("employeeName", value);
    if (!salutationTouched) {
      set("salutation", value.trim().split(/\s+/)[0] || "");
    }
  };

  const handleCtcChange = (value: string) => {
    const ctc = Math.max(0, Number(value) || 0);
    setForm((f) => ({ ...f, monthlyCtc: ctc, annexure: computeAnnexure(ctc, f.pfMode) }));
  };

  const handlePfToggle = (mode: "with" | "without") => {
    setForm((f) => ({
      ...f,
      pfMode: mode,
      annexure: computeAnnexure(f.monthlyCtc, mode),
    }));
  };

  const handleAnnexureMonthly = (head: string, value: string) => {
    const monthly = Math.max(0, Number(value) || 0);
    setForm((f) => {
      const annexure = f.annexure.map((r) =>
        r.head === head ? { ...r, monthly, annual: monthly * 12 } : r
      );
      const newCtc = annexureTotalCtc(annexure);
      const outOfSync = f.monthlyCtc === 0 || Math.abs(f.monthlyCtc - newCtc) > 0.5;
      return {
        ...f,
        annexure,
        monthlyCtc: outOfSync ? newCtc : f.monthlyCtc,
      };
    });
  };

  const buildPayload = (): OfferLetterForm => ({
    employeeId: form.employeeId,
    employeeCode: form.employeeCode,
    employeeName: form.employeeName,
    salutation: form.salutation,
    location: form.location,
    offerDate: toDotDate(form.offerDate),
    doj: toDotDate(form.doj),
    clientName: form.clientName,
    designation: form.designation,
    grade: form.grade,
    monthlyCtc: form.monthlyCtc,
    pfMode: form.pfMode,
    signatoryName: form.signatoryName,
    signatoryTitle: form.signatoryTitle,
    annexure: form.annexure,
  });

  const buildSavePayload = () => {
    const rows = form.annexure;
    const basic = rows.find((r) => r.head === "Basic")?.monthly ?? 0;
    const hra = rows.find((r) => r.head === "HRA")?.monthly ?? 0;
    const statutoryBonus = rows.find((r) => r.head === "Statutory Bonus")?.monthly ?? 0;
    const specialAllowance = rows.find((r) => r.head === "Special Allowance")?.monthly ?? 0;
    const employeePf = rows.find((r) => r.head === "Employee Provident Fund")?.monthly ?? 0;
    const employerPf = rows.find((r) => r.head === "Employer Provident Fund")?.monthly ?? 0;
    const grossSalary = basic + hra + specialAllowance;
    const netInHand = grossSalary - employeePf;
    return {
      employeeId: form.employeeId,
      employeeCode: form.employeeCode,
      employeeName: form.employeeName,
      salutationName: form.salutation,
      location: form.location,
      offerDate: toDotDate(form.offerDate),
      dateOfJoining: toDotDate(form.doj),
      clientCompanyName: form.clientName,
      designation: form.designation,
      grade: form.grade,
      monthlyCtc: form.monthlyCtc,
      ctcInWords: ctcInWords(form.monthlyCtc),
      pfMode: form.pfMode === "with" ? "WITH_PF" : "WITHOUT_PF",
      signatoryName: form.signatoryName,
      signatoryTitle: form.signatoryTitle,
      annexure: rows,
      breakup: {
        basic,
        hra,
        statutoryBonus,
        specialAllowance,
        employeePf,
        employerPf,
        grossSalary,
        netInHand,
      },
    };
  };

  const handleDownload = async () => {
    setDownloading(true);
    try {
      await downloadOfferLetterPdf(buildPayload());
      toast("Offer letter PDF downloaded");
    } catch (e: any) {
      toast(e?.message ?? "PDF generation failed", "error");
    } finally {
      setDownloading(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await apiFetch("/api/offer-letters", {
        method: "POST",
        body: JSON.stringify(buildSavePayload()),
      });
      toast("Offer Letter saved to record successfully");
      await loadSaved();
    } catch (e: any) {
      toast(e?.message ?? "Save failed", "error");
    } finally {
      setSaving(false);
    }
  };

  const payload = buildPayload();
  const rows = visibleAnnexureRows(payload);
  const grossEarnings = annexureGross(rows);
  const totalCtc = annexureTotalCtc(rows);
  const netInHand = annexureNetInHand(rows);

  return (
    <div>
      <PageHeader
        title="Generate Offer Letter"
        description="Draft, preview and download a 2020Technologies offer letter with Annexure-I"
        actions={
          <>
            <Button variant="outline" onClick={handleSave} disabled={saving}>
              {saving ? <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.5} /> : <Save className="h-4 w-4" strokeWidth={1.5} />}
              {saving ? "Saving..." : "Save to Record"}
            </Button>
            <Button onClick={handleDownload} disabled={downloading}>
              {downloading ? <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.5} /> : <Download className="h-4 w-4" strokeWidth={1.5} />}
              Download Offer Letter PDF
            </Button>
          </>
        }
      />

      <div className="grid gap-4 xl:grid-cols-[420px_1fr]">
        {/* ============ Form ============ */}
        <div className="space-y-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-[13px]">Candidate Details</CardTitle>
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
                <Input value={form.employeeCode} onChange={(e) => set("employeeCode", e.target.value)} placeholder="0099" />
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
              <GridField label="Location / City">
                <Input value={form.location} onChange={(e) => set("location", e.target.value)} />
              </GridField>
              <div className="grid grid-cols-2 gap-3">
                <GridField label="Offer Date">
                  <Input type="date" value={form.offerDate} onChange={(e) => e.target.value && set("offerDate", e.target.value)} />
                </GridField>
                <GridField label="Date of Joining (DOJ)">
                  <Input type="date" value={form.doj} onChange={(e) => set("doj", e.target.value)} />
                </GridField>
              </div>
              <GridField label="Client Company Name">
                <Input value={form.clientName} onChange={(e) => set("clientName", e.target.value)} />
              </GridField>
              <div className="grid grid-cols-2 gap-3">
                <GridField label="Designation">
                  <Input value={form.designation} onChange={(e) => set("designation", e.target.value)} placeholder="Customer Support" />
                </GridField>
                <GridField label="Grade">
                  <Input value={form.grade} onChange={(e) => set("grade", e.target.value)} />
                </GridField>
              </div>
              <GridField label="Monthly CTC (INR)">
                <Input
                  type="number"
                  min={0}
                  value={form.monthlyCtc || ""}
                  onChange={(e) => handleCtcChange(e.target.value)}
                  placeholder="20000"
                />
              </GridField>
              <div className="rounded-md bg-[#F8FAFC] px-3 py-2 text-[12px] text-muted-foreground">
                {form.monthlyCtc > 0 ? ctcInWords(form.monthlyCtc) : "Enter CTC to see amount in words"}
              </div>
            </CardContent>
          </Card>

          {/* PF toggle + Annexure */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-[13px]">Annexure-I · Compensation Break-up</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="inline-flex w-full items-center rounded-lg bg-[#F1F5F9] p-1">
                <button
                  onClick={() => handlePfToggle("with")}
                  className={cn(
                    "flex-1 rounded-md px-3 py-1.5 text-[12px] font-medium transition-colors",
                    form.pfMode === "with" ? "bg-white text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  With PF (Default)
                </button>
                <button
                  onClick={() => handlePfToggle("without")}
                  className={cn(
                    "flex-1 rounded-md px-3 py-1.5 text-[12px] font-medium transition-colors",
                    form.pfMode === "without" ? "bg-white text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  Without PF
                </button>
              </div>

              <div className="overflow-hidden rounded-md border border-slate-200">
                <div className="grid grid-cols-[1fr_88px_88px] bg-[#F8FAFC] px-3 py-1.5 text-[11px] font-medium text-muted-foreground">
                  <span>Salary Head</span>
                  <span className="text-right">Monthly</span>
                  <span className="text-right">Annual</span>
                </div>
                {rows.map((r) => (
                  <div key={r.head} className="grid grid-cols-[1fr_88px_88px] items-center border-t border-slate-100 px-3 py-1.5">
                    <span className="text-[12px] text-foreground">{r.head}</span>
                    <input
                      type="number"
                      min={0}
                      value={r.monthly || ""}
                      onChange={(e) => handleAnnexureMonthly(r.head, e.target.value)}
                      className="h-7 w-[80px] rounded-md border border-slate-200 px-1.5 text-right text-[12px] tabular-nums focus:outline-none focus:ring-1 focus:ring-ring"
                    />
                    <span className="text-right text-[12px] tabular-nums text-muted-foreground">
                      {(r.annual || 0).toLocaleString("en-IN")}
                    </span>
                  </div>
                ))}
                <SummaryRow label="Gross Earnings" monthly={grossEarnings} />
                <SummaryRow label="Total CTC" monthly={totalCtc} />
                <SummaryRow label="Net In-Hand" monthly={netInHand} />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* ============ Live preview ============ */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Live Document Preview
            </span>
            <span className="text-[11px] text-muted-foreground">
              {payload.offerDate || "—"} · {form.monthlyCtc > 0 ? `CTC ${formatMonthlyCtc(form.monthlyCtc)}/-` : ""}
            </span>
          </div>
          <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
            <PreviewDocument payload={payload} />
          </div>
        </div>
      </div>

      {/* ============ Saved Offer Letters ============ */}
      <div className="mt-8">
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-[13px]">Saved Offer Letters</CardTitle>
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
                  <TableHead className="text-right">Monthly CTC</TableHead>
                  <TableHead>PF</TableHead>
                  <TableHead>Offer Date</TableHead>
                  <TableHead>DOJ</TableHead>
                  <TableHead>Saved On</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loadingSaved ? (
                  <TableRow>
                    <TableCell colSpan={9} className="h-24 text-center text-muted-foreground">
                      <Loader2 className="mx-auto h-4 w-4 animate-spin" strokeWidth={1.5} />
                    </TableCell>
                  </TableRow>
                ) : savedLetters.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={9} className="h-24 text-center text-muted-foreground">
                      No offer letters saved yet.
                    </TableCell>
                  </TableRow>
                ) : (
                  savedLetters.map((r) => (
                    <TableRow key={r.id}>
                      <TableCell className="font-medium">{r.employeeCode || "—"}</TableCell>
                      <TableCell>{r.employeeName || "—"}</TableCell>
                      <TableCell>{r.designation || "—"}</TableCell>
                      <TableCell className="text-right tabular-nums">
                        ₹{formatMonthlyCtc(Number(r.monthlyCtc) || 0)}/-
                      </TableCell>
                      <TableCell>{toPfMode(r.pfMode) === "with" ? "With PF" : "Without PF"}</TableCell>
                      <TableCell>{r.offerDate || "—"}</TableCell>
                      <TableCell>{r.doj || "—"}</TableCell>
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

function SummaryRow({ label, monthly }: { label: string; monthly: number }) {
  return (
    <div className="grid grid-cols-[1fr_88px_88px] items-center border-t border-slate-200 bg-[#F8FAFC] px-3 py-2">
      <span className="text-[12px] font-semibold text-foreground">{label}</span>
      <span className="text-right text-[13px] font-semibold tabular-nums">{monthly.toLocaleString("en-IN")}</span>
      <span className="text-right text-[13px] font-semibold tabular-nums">{(monthly * 12).toLocaleString("en-IN")}</span>
    </div>
  );
}

function PreviewDocument({ payload }: { payload: OfferLetterForm }) {
  const clauses = offerLetterClauses(payload);
  const rows = visibleAnnexureRows(payload);
  const grossEarnings = annexureGross(rows);
  const totalCtc = annexureTotalCtc(rows);
  const netInHand = annexureNetInHand(rows);
  return (
    <div className="font-serif text-[13px] leading-relaxed text-[#1f2937]">
      {/* Letterhead */}
      <div className="border-b border-slate-200 px-8 pt-6 pb-5">
        <div className="flex items-start justify-between">
          <img src="/2020-logo.png" alt="2020Technologies" className="h-[44px] w-auto" />
          <div className="text-right text-[11px] italic text-muted-foreground">Private &amp; Confidential</div>
        </div>
        <div className="mt-5 flex items-start justify-between">
          <div className="text-[13px] font-semibold">Sub: Offer Letter</div>
          <div className="text-[12px] text-muted-foreground">{payload.offerDate || "—"}</div>
        </div>
        <div className="mt-6 text-center">
          <div className="text-[22px] font-bold tracking-wide text-[#0F172A] underline underline-offset-4">OFFER LETTER</div>
          <div className="mt-1.5 text-[12px] text-muted-foreground">Employee Code - {payload.employeeCode || "—"}</div>
        </div>
      </div>

      <div className="space-y-4 px-8 py-6">
        <div>
          <div>{payload.employeeName || "Candidate"},</div>
          <div>{payload.location}</div>
        </div>

        <p>Dear {payload.salutation || "Candidate"},</p>

        <p>
          We are pleased to offer you the position of <strong>“{designationLabel(payload.designation)}”</strong> in Grade{' '}
          <strong>‘{payload.grade || "—"}’</strong> with {payload.clientName || "the Company"}, effective from{' '}
          {payload.doj || "the date communicated separately"}.
        </p>
        <p>
          Your Monthly CTC is <strong>INR. {formatMonthlyCtc(payload.monthlyCtc)}/-</strong> ({ctcInWords(payload.monthlyCtc)}).
          Your initial posting will be at {payload.location}.
        </p>

        {clauses.map((c) => (
          <div key={c.title}>
            <p className="font-bold">{c.title}</p>
            <p className="text-[#374151]">{c.body}</p>
          </div>
        ))}

        <div className="pt-2">
          <p className="font-bold">ACCEPTANCE</p>
          <p className="text-[#374151]">
            I, {payload.employeeName || "________________"}, confirm my acceptance of the offer of employment with{' '}
            {payload.clientName || "the Company"} as “{designationLabel(payload.designation)}” in Grade ‘{payload.grade || "—"}’
            effective from {payload.doj || "—"}.
          </p>
        </div>

        <div className="mt-6 text-[12px]">
          <div>Employee Name : {payload.employeeName || ""}</div>
          <div className="mt-1">Employee Code : {payload.employeeCode || ""}</div>
          <div className="mt-1">Signature : ______________________</div>
        </div>

        {/* Signatory block */}
        <div className="mt-8 border-t border-slate-100 pt-4">
          <div className="font-bold">For {BRAND_NAME},</div>
          <SignatureGraphic />
          <div className="font-bold">{SIGNATORY.name}</div>
          <div className="text-[12px] text-muted-foreground">{SIGNATORY.title}</div>
        </div>

        {/* Annexure-I */}
        <div className="mt-8">
          <div className="text-center font-bold">Annexure -I : Compensation Break-up</div>
          <div className="mt-3 text-[12px]">
            <div>Employee Name : {payload.employeeName || "—"}</div>
            <div>Grade : {payload.grade || "—"}</div>
            <div>Designation : {designationLabel(payload.designation)}</div>
          </div>
          <div className="mt-4 overflow-hidden rounded-md border border-slate-200">
            <div className="grid grid-cols-[1fr_100px_100px] bg-[#F8FAFC] px-3 py-1.5 text-[11px] font-medium text-muted-foreground">
              <span>Salary Head</span>
              <span className="text-right">Monthly Salary</span>
              <span className="text-right">Annual Salary</span>
            </div>
            {rows.map((r) => (
              <div key={r.head} className="grid grid-cols-[1fr_100px_100px] border-t border-slate-100 px-3 py-1 text-[12px]">
                <span>{r.head}</span>
                <span className="text-right tabular-nums">{(r.monthly || 0).toLocaleString("en-IN")}</span>
                <span className="text-right tabular-nums">{(r.annual || 0).toLocaleString("en-IN")}</span>
              </div>
            ))}
            <div className="grid grid-cols-[1fr_100px_100px] border-t border-slate-200 bg-[#F8FAFC] px-3 py-1.5 text-[12px] font-semibold">
              <span>Gross Earnings</span>
              <span className="text-right tabular-nums">{grossEarnings.toLocaleString("en-IN")}</span>
              <span className="text-right tabular-nums">{(grossEarnings * 12).toLocaleString("en-IN")}</span>
            </div>
            <div className="grid grid-cols-[1fr_100px_100px] border-t border-slate-200 bg-[#F8FAFC] px-3 py-1.5 text-[12px] font-semibold">
              <span>Total CTC</span>
              <span className="text-right tabular-nums">{totalCtc.toLocaleString("en-IN")}</span>
              <span className="text-right tabular-nums">{(totalCtc * 12).toLocaleString("en-IN")}</span>
            </div>
            <div className="grid grid-cols-[1fr_100px_100px] border-t border-slate-200 bg-[#F8FAFC] px-3 py-1.5 text-[12px] font-semibold">
              <span>Net In-Hand</span>
              <span className="text-right tabular-nums">{netInHand.toLocaleString("en-IN")}</span>
              <span className="text-right tabular-nums">{(netInHand * 12).toLocaleString("en-IN")}</span>
            </div>
          </div>
        </div>

        {/* Documents */}
        <div className="mt-8">
          <div className="font-bold">Documents to be submitted at the time of joining:</div>
          <div className="mt-2 space-y-1 text-[12px] text-[#374151]">
            {JOINING_DOCUMENTS.map((d, i) => (
              <div key={d.title}>
                <div>{i + 1}. {d.title}</div>
                {d.detail && <div className="pl-4 text-muted-foreground">{d.detail}</div>}
              </div>
            ))}
          </div>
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
