"use client";

import * as React from "react";
import { Check, X, CalendarDays } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { apiFetch } from "@/lib/api";
import { toast } from "@/lib/toast";

interface LeaveRow {
  id: string;
  employee: string;
  employeeCode: string;
  detail: string;
  duration: string;
  status: "Pending" | "Approved" | "Rejected";
}

export function PendingApprovals() {
  const [items, setItems] = React.useState<LeaveRow[]>([]);
  const [loading, setLoading] = React.useState(true);

  const load = React.useCallback(async () => {
    try {
      const res = await apiFetch<{ data: any[] }>(
        "/api/leave?status=Pending"
      );
      const rows: LeaveRow[] = (res.data ?? []).map((l: any) => ({
        id: l.id,
        employee: l.employee
          ? `${l.employee.firstName} ${l.employee.lastName}`
          : "Employee",
        employeeCode: l.employee?.employeeCode ?? "",
        detail: `${l.type}${l.reason ? ` — ${l.reason}` : ""}`,
        duration: `${l.days} day${l.days > 1 ? "s" : ""}`,
        status: l.status,
      }));
      setItems(rows);
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    load();
  }, [load]);

  const act = async (id: string, action: "Approved" | "Rejected") => {
    const prev = items;
    setItems((p) => p.map((i) => (i.id === id ? { ...i, status: action } : i)));
    try {
      await apiFetch(`/api/leave/${id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status: action }),
      });
      toast(
        action === "Approved"
          ? "Leave request approved"
          : "Leave request rejected"
      );
    } catch (e: any) {
      setItems(prev);
      toast("Approval failed — check backend", "error");
    }
  };

  const pending = items.filter((i) => i.status === "Pending");

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle>Pending Approvals</CardTitle>
        <Badge variant="warning">{pending.length} pending</Badge>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="py-8 text-center text-[12px] text-muted-foreground">
            Loading approvals…
          </div>
        ) : items.length === 0 ? (
          <div className="py-8 text-center text-[12px] text-muted-foreground">
            No pending leave requests.
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {items.map((item) => (
              <div key={item.id} className="flex items-center gap-3 py-2.5">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-[#F1F5F9]">
                  <CalendarDays className="h-3.5 w-3.5 text-[#475569]" strokeWidth={1.5} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="truncate text-[13px] font-medium text-foreground">
                      {item.employee}
                    </span>
                    {item.employeeCode && (
                      <span className="text-[11px] text-muted-foreground">
                        {item.employeeCode}
                      </span>
                    )}
                  </div>
                  <div className="truncate text-[12px] text-muted-foreground">
                    {item.detail}
                    {item.duration ? ` · ${item.duration}` : ""}
                  </div>
                </div>
                {item.status === "Pending" ? (
                  <div className="flex shrink-0 items-center gap-1.5">
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-7 border-[#15803D] text-[#15803D] hover:bg-[#F0FDF4]"
                      onClick={() => act(item.id, "Approved")}
                    >
                      <Check className="h-3.5 w-3.5" strokeWidth={1.5} />
                      Approve
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-7 text-[#B91C1C] hover:bg-[#FEF2F2]"
                      onClick={() => act(item.id, "Rejected")}
                    >
                      <X className="h-3.5 w-3.5" strokeWidth={1.5} />
                    </Button>
                  </div>
                ) : (
                  <Badge
                    variant={item.status === "Approved" ? "success" : "danger"}
                    className="shrink-0"
                  >
                    {item.status}
                  </Badge>
                )}
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
