"use client";

import * as React from "react";
import { Clock, Megaphone, Cake, CalendarDays, Plus, Loader2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { apiFetch } from "@/lib/api";
import { toast } from "@/lib/toast";
import type { DashboardSummary } from "@/lib/types";

function shortDate(dateStr: string): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.toLocaleString("en-IN", { day: "2-digit", month: "short" });
}

export function RightRail() {
  const [clockInIso, setClockInIso] = React.useState<string | null>(null);
  const [clockedIn, setClockedIn] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [nowMs, setNowMs] = React.useState(() => Date.now());
  const [summary, setSummary] = React.useState<DashboardSummary | null>(null);
  const [open, setOpen] = React.useState(false);

  // Sync web-clock state with the backend on mount so the timer persists
  // across page refreshes and reflects the live IST record.
  React.useEffect(() => {
    let mounted = true;
    apiFetch<{ data: any }>("/api/attendance/my-today")
      .then((res) => {
        if (!mounted) return;
        const d = res.data ?? {};
        const ci = d.clockIn ? new Date(d.clockIn) : null;
        const co = d.clockOut ? new Date(d.clockOut) : null;
        setClockInIso(d.clockIn ?? null);
        setClockedIn(!!ci && !co && isFinite(ci.getTime()));
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  React.useEffect(() => {
    let mounted = true;
    apiFetch<{ data: DashboardSummary }>("/api/dashboard/summary")
      .then((res) => {
        if (mounted) setSummary(res.data ?? null);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  React.useEffect(() => {
    if (!clockedIn) return;
    const t = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(t);
  }, [clockedIn]);

  const handleClock = async () => {
    if (busy) return;
    const next = !clockedIn;
    setBusy(true);
    try {
      const res = await apiFetch<any>(
        next ? "/api/attendance/clock-in" : "/api/attendance/clock-out",
        { method: "POST", body: JSON.stringify({}) }
      );
      if (res?.status === "no_employee") {
        toast(res.message ?? "No linked employee record", "error");
        return;
      }
      const d = res?.data;
      if (next) {
        setClockInIso(d?.clockIn ?? new Date().toISOString());
        setClockedIn(true);
        toast("Clocked in");
      } else {
        setClockedIn(false);
        setClockInIso(null);
        toast("Clocked out");
      }
    } catch (e: any) {
      toast(e?.message ?? "Clock sync failed", "error");
    } finally {
      setBusy(false);
    }
  };

  const elapsedSeconds =
    clockedIn && clockInIso
      ? Math.max(0, Math.floor((nowMs - new Date(clockInIso).getTime()) / 1000))
      : 0;
  const hh = String(Math.floor(elapsedSeconds / 3600)).padStart(2, "0");
  const mm = String(Math.floor((elapsedSeconds % 3600) / 60)).padStart(2, "0");
  const ss = String(elapsedSeconds % 60).padStart(2, "0");

  const birthdays = summary?.upcomingBirthdays ?? [];
  const holidays = summary?.upcomingHolidays ?? [];

  return (
    <aside className="hidden w-[272px] shrink-0 flex-col gap-4 overflow-y-auto scrollbar-thin border-l border-slate-200 bg-[#F8FAFC] p-4 xl:flex">
      {/* Shift & clock */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5 text-muted-foreground" strokeWidth={1.5} />
            Shift & Web Clock
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex items-center justify-between text-[12px]">
            <span className="text-muted-foreground">09:30 AM — 06:30 PM</span>
            <span className="font-medium text-foreground">IST · General</span>
          </div>
          <div className="rounded-md bg-[#F1F5F9] p-3 text-center">
            <div className="font-mono-figure text-[22px] font-semibold tabular-nums tracking-tight text-foreground">
              {hh}:{mm}:{ss}
            </div>
            <div className="text-[11px] text-muted-foreground">
              {clockedIn ? "On shift" : "Not clocked in"}
            </div>
          </div>
          <Button
            variant={clockedIn ? "outline" : "accent"}
            className="w-full"
            onClick={handleClock}
            disabled={busy}
          >
            {busy ? (
              <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.5} />
            ) : (
              <Clock className="h-4 w-4" strokeWidth={1.5} />
            )}
            {clockedIn ? "Clock Out" : "Clock In"}
          </Button>
        </CardContent>
      </Card>

      {/* Announcements */}
      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="flex items-center gap-1.5">
            <Megaphone className="h-3.5 w-3.5 text-muted-foreground" strokeWidth={1.5} />
            Announcements
          </CardTitle>
          <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => setOpen(true)}>
            <Plus className="h-3.5 w-3.5" strokeWidth={1.5} />
          </Button>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="rounded-md border border-dashed border-slate-200 bg-white p-4 text-center text-[12px] text-muted-foreground">
            No announcements yet.
          </div>
        </CardContent>
      </Card>

      {/* Birthdays */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-1.5">
            <Cake className="h-3.5 w-3.5 text-muted-foreground" strokeWidth={1.5} />
            Upcoming Birthdays
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {birthdays.length === 0 ? (
            <div className="rounded-md border border-dashed border-slate-200 bg-white p-4 text-center text-[12px] text-muted-foreground">
              No upcoming birthdays.
            </div>
          ) : (
            birthdays.map((b) => (
              <div key={b.id} className="flex items-center justify-between text-[12px]">
                <div>
                  <div className="font-medium text-foreground">{b.name}</div>
                  <div className="text-[11px] text-muted-foreground">{b.department}</div>
                </div>
                <span className="text-[11px] tabular-nums text-muted-foreground">
                  {shortDate(b.date)}
                </span>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      {/* Holidays */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-1.5">
            <CalendarDays className="h-3.5 w-3.5 text-muted-foreground" strokeWidth={1.5} />
            Upcoming Holidays
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {holidays.length === 0 ? (
            <div className="rounded-md border border-dashed border-slate-200 bg-white p-4 text-center text-[12px] text-muted-foreground">
              No upcoming holidays.
            </div>
          ) : (
            holidays.map((h) => (
              <div key={h.id} className="flex items-center justify-between text-[12px]">
                <span className="text-foreground">{h.name}</span>
                <span className="text-[11px] tabular-nums text-muted-foreground">
                  {shortDate(h.date)}
                </span>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      <PostNoticeDialog open={open} onOpenChange={setOpen} />
    </aside>
  );
}

function PostNoticeDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
}) {
  const [title, setTitle] = React.useState("");
  const [body, setBody] = React.useState("");
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Post company notice</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <label className="text-[12px] font-medium text-[#475569]">Title</label>
            <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Notice title" />
          </div>
          <div className="space-y-1.5">
            <label className="text-[12px] font-medium text-[#475569]">Message</label>
            <Textarea value={body} onChange={(e) => setBody(e.target.value)} placeholder="Write your announcement…" />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={() => onOpenChange(false)}>Post</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
