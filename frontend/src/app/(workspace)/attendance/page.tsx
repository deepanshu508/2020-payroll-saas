"use client";

import * as React from "react";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  CheckCheck,
  CalendarDays,
  Pencil,
  Trash2,
  Loader2,
  Search,
  FileSpreadsheet,
} from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { StatusPill } from "@/components/ui/status-pill";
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
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { apiFetch } from "@/lib/api";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import { ImportSheetDialog } from "@/components/attendance/import-sheet-dialog";
import {
  istToday,
  istParts,
  addDays,
  formatDayLabel,
  formatClockIst,
  minutesToHoursLabel,
} from "@/lib/ist";

const STATUSES = [
  "Present",
  "Late",
  "Half Day",
  "Absent",
  "On Leave",
  "WFH",
  "Holiday",
  "Week Off",
] as const;

interface AttRow {
  id: string | null;
  employeeId: string;
  employeeCode: string;
  firstName: string;
  lastName: string;
  email: string;
  department: string;
  designation: string;
  date: string;
  shiftName: string;
  clockIn: string | null;
  clockOut: string | null;
  workMinutes: number;
  overtimeMinutes: number;
  status: string;
  source: string | null;
  notes: string | null;
}

interface Summary {
  totalActive: number;
  present: number;
  late: number;
  halfDay: number;
  onLeave: number;
  absent: number;
  wfh: number;
  holiday: number;
  weekOff: number;
  notMarked: number;
}

interface MonthlyRow {
  employeeId: string;
  employeeCode: string;
  name: string;
  department: string;
  designation: string;
  totalDaysInMonth: number;
  presentDays: number;
  lateDays: number;
  halfDays: number;
  wfhDays: number;
  onLeaveDays: number;
  absentDays: number;
  lopDays: number;
  paidDays: number;
  totalWorkHours: number;
  overtimeHours: number;
}

interface EmployeeOption {
  id: string;
  employeeCode: string;
  firstName: string;
  lastName: string;
  department: string;
}

function timeInputValue(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "";
  const p = istParts(d);
  return `${String(p.hour).padStart(2, "0")}:${String(p.minute).padStart(2, "0")}`;
}

function buildCsv(headers: string[], rows: (string | number)[][]): string {
  const escape = (v: string | number) => {
    const s = String(v ?? "");
    if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
    return s;
  };
  const lines = [headers, ...rows].map((r) => r.map(escape).join(","));
  return "\uFEFF" + lines.join("\n");
}

function downloadCsv(filename: string, headers: string[], rows: (string | number)[][]) {
  const csv = buildCsv(headers, rows);
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export default function AttendancePage() {
  const [date, setDate] = React.useState<string>(() => istToday());
  const [rows, setRows] = React.useState<AttRow[]>([]);
  const [summary, setSummary] = React.useState<Summary>({
    totalActive: 0,
    present: 0,
    late: 0,
    halfDay: 0,
    onLeave: 0,
    absent: 0,
    wfh: 0,
    holiday: 0,
    weekOff: 0,
    notMarked: 0,
  });
  const [loading, setLoading] = React.useState(true);
  const [search, setSearch] = React.useState("");
  const [department, setDepartment] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState("");

  const [view, setView] = React.useState<"daily" | "monthly">("daily");
  const [monthly, setMonthly] = React.useState<MonthlyRow[]>([]);
  const [monthlyLoading, setMonthlyLoading] = React.useState(false);

  const [markOpen, setMarkOpen] = React.useState(false);
  const [editTarget, setEditTarget] = React.useState<AttRow | null>(null);
  const [markingAll, setMarkingAll] = React.useState(false);
  const [importOpen, setImportOpen] = React.useState(false);

  const monthlyMonth = date.slice(0, 7);

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ date });
      if (search) qs.set("search", search);
      if (department) qs.set("department", department);
      if (statusFilter) qs.set("status", statusFilter);
      const res = await apiFetch<{ data: AttRow[]; summary: Summary }>(
        `/api/attendance?${qs.toString()}`
      );
      setRows(res.data ?? []);
      if (res.summary) setSummary(res.summary);
    } catch (e: any) {
      toast(e?.message ?? "Failed to load attendance", "error");
    } finally {
      setLoading(false);
    }
  }, [date, search, department, statusFilter]);

  React.useEffect(() => {
    load();
  }, [load]);

  const loadMonthly = React.useCallback(async () => {
    setMonthlyLoading(true);
    try {
      const res = await apiFetch<{ data: MonthlyRow[] }>(
        `/api/attendance/monthly?month=${monthlyMonth}`
      );
      setMonthly(res.data ?? []);
    } catch (e: any) {
      toast(e?.message ?? "Failed to load monthly summary", "error");
    } finally {
      setMonthlyLoading(false);
    }
  }, [monthlyMonth]);

  React.useEffect(() => {
    if (view === "monthly") loadMonthly();
  }, [view, loadMonthly]);

  const shiftDate = (delta: number) => setDate((d) => addDays(d, delta));

  const handleMarkAllPresent = async () => {
    if (!window.confirm(`Mark all active employees as "Present" for ${formatDayLabel(date)}?`)) {
      return;
    }
    setMarkingAll(true);
    try {
      const res = await apiFetch<{ marked: number; skipped: number }>(
        "/api/attendance/mark-all-present",
        { method: "POST", body: JSON.stringify({ date }) }
      );
      toast(`Marked ${res.marked} employees present${res.skipped ? ` · ${res.skipped} skipped` : ""}`);
      load();
    } catch (e: any) {
      toast(e?.message ?? "Failed to mark all present", "error");
    } finally {
      setMarkingAll(false);
    }
  };

  const exportDaily = () => {
    downloadCsv(
      `attendance-${date}.csv`,
      ["Employee Code", "Name", "Department", "Shift", "Clock In", "Clock Out", "Work Hours", "Overtime", "Status"],
      rows.map((r) => [
        r.employeeCode,
        `${r.firstName} ${r.lastName}`.trim(),
        r.department,
        r.shiftName,
        formatClockIst(r.clockIn),
        formatClockIst(r.clockOut),
        r.workMinutes ? (r.workMinutes / 60).toFixed(2) : "",
        r.overtimeMinutes ? (r.overtimeMinutes / 60).toFixed(2) : "",
        r.status,
      ])
    );
    toast("Daily register exported");
  };

  const exportMonthly = () => {
    downloadCsv(
      `attendance-monthly-${monthlyMonth}.csv`,
      ["Employee Code", "Name", "Department", "Present", "Late", "Half Day", "WFH", "On Leave", "LOP Days", "Paid Days", "Overtime Hours"],
      monthly.map((r) => [
        r.employeeCode,
        r.name,
        r.department,
        r.presentDays,
        r.lateDays,
        r.halfDays,
        r.wfhDays,
        r.onLeaveDays,
        r.lopDays,
        r.paidDays,
        r.overtimeHours,
      ])
    );
    toast("Monthly summary exported");
  };

  const openMark = () => {
    setEditTarget(null);
    setMarkOpen(true);
  };

  const openEdit = (row: AttRow) => {
    setEditTarget(row);
    setMarkOpen(true);
  };

  const clearAttendance = async (row: AttRow) => {
    if (!row?.id) return;
    const name = `${row.firstName} ${row.lastName}`.trim();
    if (
      !window.confirm(
        `Reset ${name}'s attendance for ${formatDayLabel(row.date)} back to "Not Marked"?`
      )
    ) {
      return;
    }
    try {
      await apiFetch("/api/attendance/reset", {
        method: "POST",
        body: JSON.stringify({ employeeId: row.employeeId, date: row.date }),
      });
      setMarkOpen(false);
      setEditTarget(null);
      await load();
      toast("Attendance cleared");
    } catch (e: any) {
      toast(e?.message ?? "Failed to clear attendance", "error");
    }
  };

  const handleClearDate = async () => {
    if (!window.confirm(`Delete all marked attendance for ${formatDayLabel(date)}?`)) {
      return;
    }
    try {
      const res = await apiFetch<{ deletedCount: number }>("/api/attendance/bulk", {
        method: "DELETE",
        body: JSON.stringify({ date }),
      });
      toast(`Cleared ${res.deletedCount} attendance record(s) for ${formatDayLabel(date)}`);
      load();
    } catch (e: any) {
      toast(e?.message ?? "Failed to clear date", "error");
    }
  };

  const handleResetMonth = async () => {
    if (
      !window.confirm(
        `Delete / reset all attendance for ${monthlyMonth}? This removes daily records and any imported monthly summaries.`
      )
    ) {
      return;
    }
    try {
      const res = await apiFetch<{ deletedCount: number; summaryDeleted: number }>(
        "/api/attendance/bulk",
        { method: "DELETE", body: JSON.stringify({ month: monthlyMonth }) }
      );
      toast(
        `Reset ${monthlyMonth}: ${res.deletedCount} daily record(s) and ${res.summaryDeleted} summary row(s) deleted`
      );
      loadMonthly();
    } catch (e: any) {
      toast(e?.message ?? "Failed to reset month", "error");
    }
  };

  const handleDeleteMonthlyEmployee = async (employeeId: string) => {
    if (!window.confirm(`Delete this employee's attendance for ${monthlyMonth}?`)) {
      return;
    }
    try {
      await apiFetch("/api/attendance/bulk", {
        method: "DELETE",
        body: JSON.stringify({ month: monthlyMonth, employeeId }),
      });
      toast("Employee attendance reset");
      loadMonthly();
    } catch (e: any) {
      toast(e?.message ?? "Failed to delete", "error");
    }
  };

  const kpis = [
    { label: "Present", value: summary.present, accent: "bg-[#F0FDF4] text-[#15803D]" },
    { label: "Late", value: summary.late, accent: "bg-[#FFFBEB] text-[#B45309]" },
    { label: "On Leave", value: summary.onLeave, accent: "bg-[#EFF6FF] text-[#1D4ED8]" },
    { label: "Absent / Half Day", value: summary.absent + summary.halfDay, accent: "bg-[#FEF2F2] text-[#B91C1C]" },
  ];

  return (
    <div>
      <PageHeader
        title="Attendance"
        description={`Daily attendance register · ${formatDayLabel(date)}`}
        actions={
          <>
            <Button variant="outline" onClick={() => setImportOpen(true)}>
              <FileSpreadsheet className="h-4 w-4" strokeWidth={1.5} />
              Upload Sheet
            </Button>
            <Button variant="outline" onClick={view === "daily" ? exportDaily : exportMonthly}>
              <Download className="h-4 w-4" strokeWidth={1.5} />
              Export CSV
            </Button>
            <Button onClick={openMark}>
              <CalendarDays className="h-4 w-4" strokeWidth={1.5} />
              + Mark Attendance
            </Button>
          </>
        }
      />

      {/* KPI cards */}
      <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
        {kpis.map((k) => (
          <Card key={k.label}>
            <CardContent className="p-3.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-muted-foreground">{k.label}</span>
                <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-medium tabular-nums", k.accent)}>
                  {k.value}
                </span>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Toolbar */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          <Button variant="outline" size="icon" className="h-7 w-7" onClick={() => shiftDate(-1)}>
            <ChevronLeft className="h-4 w-4" strokeWidth={1.5} />
          </Button>
          <input
            type="date"
            value={date}
            onChange={(e) => e.target.value && setDate(e.target.value)}
            className="h-7 rounded-md border border-slate-200 bg-white px-2 text-[12px] text-foreground focus:outline-none"
          />
          <Button variant="outline" size="icon" className="h-7 w-7" onClick={() => shiftDate(1)}>
            <ChevronRight className="h-4 w-4" strokeWidth={1.5} />
          </Button>
          <Badge variant="slate">General shift · 09:30 — 18:30</Badge>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" strokeWidth={1.5} />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search employees…"
              className="h-7 w-48 pl-7"
            />
          </div>
          <Select value={department || "all"} onValueChange={(v) => setDepartment(v === "all" ? "" : v)}>
            <SelectTrigger className="h-7 w-40">
              <SelectValue placeholder="Department" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All departments</SelectItem>
              {Array.from(new Set(rows.map((r) => r.department))).map((d) => (
                <SelectItem key={d} value={d}>{d}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={statusFilter || "all"} onValueChange={(v) => setStatusFilter(v === "all" ? "" : v)}>
            <SelectTrigger className="h-7 w-32">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              {STATUSES.map((s) => (
                <SelectItem key={s} value={s}>{s}</SelectItem>
              ))}
              <SelectItem value="Not Marked">Not Marked</SelectItem>
            </SelectContent>
          </Select>
          <Button variant="outline" size="sm" className="h-7" onClick={() => { setSearch(""); setDepartment(""); setStatusFilter(""); }}>
            Reset
          </Button>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant={view === "daily" ? "default" : "outline"}
            size="sm"
            className="h-7"
            onClick={() => setView("daily")}
          >
            Daily
          </Button>
          <Button
            variant={view === "monthly" ? "default" : "outline"}
            size="sm"
            className="h-7"
            onClick={() => setView("monthly")}
          >
            Monthly Summary
          </Button>
          <Button
            variant="success"
            size="sm"
            className="h-7"
            disabled={markingAll}
            onClick={handleMarkAllPresent}
          >
            <CheckCheck className="h-4 w-4" strokeWidth={1.5} />
            Mark All Present
          </Button>
          {view === "daily" ? (
            <Button
              variant="outline"
              size="sm"
              className="h-7 border-[#B91C1C] text-[#B91C1C] hover:bg-[#FEF2F2]"
              onClick={handleClearDate}
            >
              <Trash2 className="h-4 w-4" strokeWidth={1.5} />
              Clear Date
            </Button>
          ) : (
            <Button
              variant="outline"
              size="sm"
              className="h-7 border-[#B91C1C] text-[#B91C1C] hover:bg-[#FEF2F2]"
              onClick={handleResetMonth}
            >
              <Trash2 className="h-4 w-4" strokeWidth={1.5} />
              Delete / Reset Month
            </Button>
          )}
        </div>
      </div>

      <Card>
        <CardContent className="p-0">
          {view === "daily" ? (
            <DailyTable loading={loading} rows={rows} summary={summary} onEdit={openEdit} onClear={clearAttendance} />
          ) : (
            <MonthlyTable loading={monthlyLoading} rows={monthly} onDelete={handleDeleteMonthlyEmployee} />
          )}
        </CardContent>
      </Card>

      <MarkAttendanceDialog
        open={markOpen}
        onOpenChange={setMarkOpen}
        date={date}
        editTarget={editTarget}
        onSaved={() => {
          setMarkOpen(false);
          load();
        }}
        onClear={clearAttendance}
      />
      <ImportSheetDialog
        open={importOpen}
        onOpenChange={setImportOpen}
        defaultMonth={monthlyMonth}
        onImported={load}
      />
    </div>
  );
}

function DailyTable({
  loading,
  rows,
  summary,
  onEdit,
  onClear,
}: {
  loading: boolean;
  rows: AttRow[];
  summary: Summary;
  onEdit: (row: AttRow) => void;
  onClear: (row: AttRow) => void;
}) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Employee</TableHead>
          <TableHead>Shift</TableHead>
          <TableHead>Clock In</TableHead>
          <TableHead>Clock Out</TableHead>
          <TableHead className="text-right">Work Hours</TableHead>
          <TableHead className="text-right">OT</TableHead>
          <TableHead>Status</TableHead>
          <TableHead className="w-20" />
        </TableRow>
      </TableHeader>
      <TableBody>
        {loading ? (
          <TableRow>
            <TableCell colSpan={8} className="h-24 text-center text-muted-foreground">
              <Loader2 className="mx-auto mb-2 h-5 w-5 animate-spin" strokeWidth={1.5} />
              Loading attendance…
            </TableCell>
          </TableRow>
        ) : rows.length === 0 ? (
          <TableRow>
            <TableCell colSpan={8} className="h-24 text-center text-muted-foreground">
              No employees found.
            </TableCell>
          </TableRow>
        ) : (
          rows.map((r) => (
            <TableRow key={r.employeeId}>
              <TableCell className="font-medium">
                <div className="truncate">{`${r.firstName} ${r.lastName}`.trim()}</div>
                <div className="text-[11px] text-muted-foreground">{r.employeeCode} · {r.department}</div>
              </TableCell>
              <TableCell className="text-muted-foreground">{r.shiftName}</TableCell>
              <TableCell className="tabular-nums">{formatClockIst(r.clockIn)}</TableCell>
              <TableCell className="tabular-nums text-muted-foreground">{formatClockIst(r.clockOut)}</TableCell>
              <TableCell className="text-right tabular-nums">
                {r.clockIn ? minutesToHoursLabel(r.workMinutes) : "—"}
              </TableCell>
              <TableCell className="text-right tabular-nums text-muted-foreground">
                {r.overtimeMinutes ? minutesToHoursLabel(r.overtimeMinutes) : "—"}
              </TableCell>
              <TableCell>
                <StatusPill status={r.status} />
              </TableCell>
              <TableCell>
                <div className="flex items-center justify-end gap-0.5">
                  <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => onEdit(r)}>
                    <Pencil className="h-3.5 w-3.5" strokeWidth={1.5} />
                  </Button>
                  {r.id && r.status !== "Not Marked" && (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 text-[#B91C1C] hover:bg-[#FEF2F2]"
                      aria-label="Clear attendance"
                      onClick={() => onClear(r)}
                    >
                      <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                    </Button>
                  )}
                </div>
              </TableCell>
            </TableRow>
          ))
        )}
      </TableBody>
    </Table>
  );
}

function MonthlyTable({
  loading,
  rows,
  onDelete,
}: {
  loading: boolean;
  rows: MonthlyRow[];
  onDelete: (employeeId: string) => void;
}) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Employee</TableHead>
          <TableHead className="text-right">Present</TableHead>
          <TableHead className="text-right">Late</TableHead>
          <TableHead className="text-right">Half Day</TableHead>
          <TableHead className="text-right">WFH</TableHead>
          <TableHead className="text-right">On Leave</TableHead>
          <TableHead className="text-right">LOP Days</TableHead>
          <TableHead className="text-right">Paid Days</TableHead>
          <TableHead className="text-right">OT (h)</TableHead>
          <TableHead className="w-10" />
        </TableRow>
      </TableHeader>
      <TableBody>
        {loading ? (
          <TableRow>
            <TableCell colSpan={10} className="h-24 text-center text-muted-foreground">
              <Loader2 className="mx-auto mb-2 h-5 w-5 animate-spin" strokeWidth={1.5} />
              Loading monthly summary…
            </TableCell>
          </TableRow>
        ) : rows.length === 0 ? (
          <TableRow>
            <TableCell colSpan={10} className="h-24 text-center text-muted-foreground">
              No monthly data yet.
            </TableCell>
          </TableRow>
        ) : (
          rows.map((r) => (
            <TableRow key={r.employeeId}>
              <TableCell className="font-medium">
                <div className="truncate">{r.name}</div>
                <div className="text-[11px] text-muted-foreground">{r.employeeCode} · {r.department}</div>
              </TableCell>
              <TableCell className="text-right tabular-nums">{r.presentDays}</TableCell>
              <TableCell className="text-right tabular-nums text-[#B45309]">{r.lateDays}</TableCell>
              <TableCell className="text-right tabular-nums">{r.halfDays}</TableCell>
              <TableCell className="text-right tabular-nums">{r.wfhDays}</TableCell>
              <TableCell className="text-right tabular-nums text-[#1D4ED8]">{r.onLeaveDays}</TableCell>
              <TableCell className="text-right tabular-nums text-[#B91C1C]">{r.lopDays}</TableCell>
              <TableCell className="text-right tabular-nums font-medium">{r.paidDays}</TableCell>
              <TableCell className="text-right tabular-nums">{r.overtimeHours}</TableCell>
              <TableCell>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7 text-[#B91C1C] hover:bg-[#FEF2F2]"
                  aria-label="Delete attendance"
                  onClick={() => onDelete(r.employeeId)}
                >
                  <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                </Button>
              </TableCell>
            </TableRow>
          ))
        )}
      </TableBody>
    </Table>
  );
}

function MarkAttendanceDialog({
  open,
  onOpenChange,
  date,
  editTarget,
  onSaved,
  onClear,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  date: string;
  editTarget: AttRow | null;
  onSaved: () => void;
  onClear: (row: AttRow) => void;
}) {
  const isEdit = !!editTarget;
  const [employees, setEmployees] = React.useState<EmployeeOption[]>([]);
  const [empSearch, setEmpSearch] = React.useState("");
  const [selected, setSelected] = React.useState<string[]>([]);
  const [formDate, setFormDate] = React.useState(date);
  const [status, setStatus] = React.useState<string>("Present");
  const [shiftName, setShiftName] = React.useState("General");
  const [clockInTime, setClockInTime] = React.useState("");
  const [clockOutTime, setClockOutTime] = React.useState("");
  const [notes, setNotes] = React.useState("");
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    if (!open) return;
    setFormDate(date);
    setStatus(editTarget?.status && editTarget.status !== "Not Marked" ? editTarget.status : "Present");
    setShiftName(editTarget?.shiftName ?? "General");
    setClockInTime(timeInputValue(editTarget?.clockIn));
    setClockOutTime(timeInputValue(editTarget?.clockOut));
    setNotes(editTarget?.notes ?? "");
    setSelected(editTarget ? [editTarget.employeeId] : []);
    setEmpSearch("");
  }, [open, date, editTarget]);

  React.useEffect(() => {
    if (!open) return;
    let mounted = true;
    apiFetch<{ data: any[] }>("/api/employees?status=Active")
      .then((res) => {
        if (!mounted) return;
        setEmployees(
          (res.data ?? []).map((e) => ({
            id: e.id,
            employeeCode: e.employeeCode,
            firstName: e.firstName,
            lastName: e.lastName,
            department: e.department,
          }))
        );
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [open]);

  const filtered = employees.filter((e) => {
    const q = empSearch.toLowerCase();
    if (!q) return true;
    return `${e.firstName} ${e.lastName} ${e.employeeCode}`.toLowerCase().includes(q);
  });

  const toggle = (id: string) =>
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  const submit = async () => {
    if (!isEdit && selected.length === 0) {
      toast("Select at least one employee", "error");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        date: formDate,
        status,
        shiftName,
        clockInTime: clockInTime || undefined,
        clockOutTime: clockOutTime || undefined,
        notes: notes || undefined,
      };
      if (isEdit) {
        await apiFetch("/api/attendance", {
          method: "POST",
          body: JSON.stringify({ ...payload, employeeId: editTarget!.employeeId }),
        });
      } else {
        await apiFetch("/api/attendance/bulk-mark", {
          method: "POST",
          body: JSON.stringify({ ...payload, employeeIds: selected }),
        });
      }
      toast(isEdit ? "Attendance updated" : `Marked ${selected.length} employee${selected.length > 1 ? "s" : ""}`);
      onSaved();
    } catch (e: any) {
      toast(e?.message ?? "Failed to save attendance", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{isEdit ? "Edit attendance" : "Mark attendance"}</DialogTitle>
        </DialogHeader>

        <div className="space-y-3">
          {!isEdit && (
            <div className="space-y-1.5">
              <Label>Employees {selected.length > 0 && `(${selected.length} selected)`}</Label>
              <Input
                value={empSearch}
                onChange={(e) => setEmpSearch(e.target.value)}
                placeholder="Search employees…"
              />
              <div className="max-h-40 overflow-y-auto rounded-md border border-slate-200">
                {filtered.length === 0 ? (
                  <div className="px-3 py-4 text-center text-[12px] text-muted-foreground">No employees.</div>
                ) : (
                  filtered.map((e) => (
                    <label
                      key={e.id}
                      className="flex cursor-pointer items-center gap-2 border-b border-slate-100 px-3 py-2 last:border-0 hover:bg-slate-50"
                    >
                      <Checkbox checked={selected.includes(e.id)} onCheckedChange={() => toggle(e.id)} />
                      <span className="flex-1 truncate text-[13px]">
                        {e.firstName} {e.lastName}
                        <span className="ml-1 text-[11px] text-muted-foreground">{e.employeeCode}</span>
                      </span>
                      <span className="text-[11px] text-muted-foreground">{e.department}</span>
                    </label>
                  ))
                )}
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Date</Label>
              <Input type="date" value={formDate} onChange={(e) => e.target.value && setFormDate(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Status</Label>
              <Select value={status} onValueChange={setStatus}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {STATUSES.map((s) => (
                    <SelectItem key={s} value={s}>{s}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Shift</Label>
              <Input value={shiftName} onChange={(e) => setShiftName(e.target.value)} />
            </div>
            <div className="space-y-1.5" />
            <div className="space-y-1.5">
              <Label>Clock In (HH:MM)</Label>
              <Input type="time" value={clockInTime} onChange={(e) => setClockInTime(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Clock Out (HH:MM)</Label>
              <Input type="time" value={clockOutTime} onChange={(e) => setClockOutTime(e.target.value)} />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Notes</Label>
            <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Optional note…" />
          </div>
        </div>

        <DialogFooter>
          {isEdit && editTarget?.id && (
            <Button
              variant="outline"
              className="mr-auto border-[#B91C1C] text-[#B91C1C] hover:bg-[#FEF2F2]"
              onClick={() => onClear(editTarget)}
            >
              <Trash2 className="h-4 w-4" strokeWidth={1.5} />
              Clear / Delete Record
            </Button>
          )}
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={submit} disabled={saving}>
            {saving ? <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.5} /> : null}
            Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
