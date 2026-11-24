"use client";

import * as React from "react";
import { Search, Download, RefreshCw, ScrollText } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { apiFetch } from "@/lib/api";
import { cn } from "@/lib/utils";

interface AuditLogRow {
  id: string;
  actorName: string;
  actorRole: string;
  action: string;
  entityType: string;
  entityId: string | null;
  beforeState: string | null;
  afterState: string | null;
  ipAddress: string | null;
  createdAt: string;
}

const ROLE_LABELS: Record<string, string> = {
  HR_ADMIN: "HR Admin",
  PAYROLL_MANAGER: "Payroll Manager",
  EMPLOYEE: "Employee",
};

function actionVariant(action: string): "success" | "danger" | "warning" | "info" | "slate" {
  if (action.includes("LOGIN")) return "info";
  if (action.includes("LOGOUT")) return "slate";
  if (action.includes("APPROVED") || action.includes("DISBURSED") || action.includes("COMPLETED") || action.includes("CLOCK_IN")) return "success";
  if (action.includes("REJECTED")) return "danger";
  if (action.includes("LOCKED") || action.includes("SIMULATED") || action.includes("PENDING")) return "warning";
  return "slate";
}

function formatAction(action: string) {
  return action.replace(/_/g, " ").toLowerCase();
}

function formatDateTime(iso: string) {
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  }).format(new Date(iso));
}

function parseJson(s: string | null): Record<string, any> | null {
  if (!s) return null;
  try {
    return JSON.parse(s);
  } catch {
    return null;
  }
}

function renderDiff(before: string | null, after: string | null) {
  const b = parseJson(before);
  const a = parseJson(after);
  if (!a && !b) return <span className="text-muted-foreground">—</span>;

  const keys = new Set([...(b ? Object.keys(b) : []), ...(a ? Object.keys(a) : [])]);
  const changes = Array.from(keys).filter((k) => b?.[k] !== a?.[k]);

  if (changes.length === 0) {
    return (
      <span className="text-muted-foreground">
        {Object.entries(a ?? b ?? {})
          .slice(0, 2)
          .map(([k, v]) => `${k}: ${String(v)}`)
          .join(" · ") || "—"}
      </span>
    );
  }

  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      {changes.slice(0, 3).map((k) => (
        <span key={k} className="inline-flex items-center gap-1 text-[11px]">
          <span className="text-muted-foreground">{k}:</span>
          <span className="text-[#B91C1C] line-through">
            {b?.[k] === undefined ? "∅" : String(b[k])}
          </span>
          <span className="text-muted-foreground">→</span>
          <span className="font-medium text-[#15803D]">
            {a?.[k] === undefined ? "∅" : String(a[k])}
          </span>
        </span>
      ))}
    </span>
  );
}

export default function AuditLogsPage() {
  const [logs, setLogs] = React.useState<AuditLogRow[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [search, setSearch] = React.useState("");
  const [entityFilter, setEntityFilter] = React.useState("all");

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (search) params.set("search", search);
      if (entityFilter !== "all") params.set("entityType", entityFilter);
      const res = await apiFetch<{ data: AuditLogRow[]; count: number }>(
        `/api/audit-logs?${params.toString()}`
      );
      setLogs(res.data ?? []);
    } catch (e: any) {
      setError(e?.message ?? "Failed to load audit logs");
    } finally {
      setLoading(false);
    }
  }, [search, entityFilter]);

  React.useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [load]);

  const entityTypes = React.useMemo(
    () => Array.from(new Set(logs.map((l) => l.entityType))).sort(),
    [logs]
  );

  const exportCsv = () => {
    const header = ["Timestamp", "Actor", "Role", "Action", "Module", "Entity ID", "IP Address"];
    const rows = logs.map((l) => [
      formatDateTime(l.createdAt),
      l.actorName,
      ROLE_LABELS[l.actorRole] ?? l.actorRole,
      l.action,
      l.entityType,
      l.entityId ?? "",
      l.ipAddress ?? "",
    ]);
    const csv = [header, ...rows]
      .map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `audit-logs-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div>
      <PageHeader
        title="Audit Logs"
        description="Immutable governance and security ledger for every action"
        actions={
          <>
            <Button variant="outline" onClick={load}>
              <RefreshCw className="h-4 w-4" strokeWidth={1.5} />
              Refresh
            </Button>
            <Button variant="outline" onClick={exportCsv} disabled={logs.length === 0}>
              <Download className="h-4 w-4" strokeWidth={1.5} />
              Export CSV
            </Button>
          </>
        }
      />

      {/* Toolbar */}
      <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="relative w-full max-w-xs">
          <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" strokeWidth={1.5} />
          <Input
            placeholder="Search actor, action, IP…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-8"
          />
        </div>
        <Select value={entityFilter} onValueChange={setEntityFilter}>
          <SelectTrigger className="w-[200px]">
            <SelectValue placeholder="All modules" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All modules</SelectItem>
            {entityTypes.map((t) => (
              <SelectItem key={t} value={t}>
                {t}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Timestamp</TableHead>
                <TableHead>Actor &amp; Role</TableHead>
                <TableHead>Action</TableHead>
                <TableHead>Module</TableHead>
                <TableHead>Details / Diff</TableHead>
                <TableHead>IP Address</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={6} className="h-40 text-center text-muted-foreground">
                    <RefreshCw className="mx-auto h-4 w-4 animate-spin" strokeWidth={1.5} />
                    <span className="mt-2 block text-[12px]">Loading audit logs…</span>
                  </TableCell>
                </TableRow>
              ) : error ? (
                <TableRow>
                  <TableCell colSpan={6} className="h-40 text-center text-muted-foreground">
                    <ScrollText className="mx-auto h-5 w-5" strokeWidth={1.5} />
                    <span className="mt-2 block text-[13px] font-medium text-foreground">
                      Audit logs unavailable
                    </span>
                    <span className="block text-[12px]">{error}</span>
                  </TableCell>
                </TableRow>
              ) : logs.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="h-40 text-center text-muted-foreground">
                    No audit logs match your filters.
                  </TableCell>
                </TableRow>
              ) : (
                logs.map((l) => (
                  <TableRow key={l.id}>
                    <TableCell className="whitespace-nowrap text-[12px] tabular-nums text-muted-foreground">
                      {formatDateTime(l.createdAt)}
                    </TableCell>
                    <TableCell>
                      <div className="text-[13px] font-medium text-foreground">
                        {l.actorName}
                      </div>
                      <div className="text-[11px] text-muted-foreground">
                        {ROLE_LABELS[l.actorRole] ?? l.actorRole}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={actionVariant(l.action)}
                        className="capitalize"
                      >
                        {formatAction(l.action)}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-[13px] text-muted-foreground">
                      {l.entityType}
                    </TableCell>
                    <TableCell className="max-w-[280px]">
                      {renderDiff(l.beforeState, l.afterState)}
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-[12px] tabular-nums text-muted-foreground">
                      {l.ipAddress ?? "—"}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {!loading && !error && logs.length > 0 && (
        <p className="mt-3 text-[11px] text-muted-foreground">
          Showing {logs.length} most recent audit events for this tenant.
        </p>
      )}
    </div>
  );
}
