"use client";

import * as React from "react";
import { Clock, Megaphone, Cake, CalendarDays, Plus } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ANNOUNCEMENTS, BIRTHDAYS, HOLIDAYS } from "@/lib/data";
import { formatDate } from "@/lib/format";
import { apiFetch } from "@/lib/api";
import { toast } from "@/lib/toast";

export function RightRail() {
  const [clockedIn, setClockedIn] = React.useState(false);
  const [elapsed, setElapsed] = React.useState(0);
  const [open, setOpen] = React.useState(false);

  React.useEffect(() => {
    if (!clockedIn) return;
    const t = setInterval(() => setElapsed((e) => e + 1), 1000);
    return () => clearInterval(t);
  }, [clockedIn]);

  const handleClock = async () => {
    const next = !clockedIn;
    setClockedIn(next);
    if (next) setElapsed(0);
    try {
      await apiFetch(
        next ? "/api/attendance/clock-in" : "/api/attendance/clock-out",
        { method: "POST", body: "{}" }
      );
      toast(next ? "Clocked in" : "Clocked out");
    } catch {
      toast("Clock sync unavailable — running locally", "error");
    }
  };

  const hh = String(Math.floor(elapsed / 3600)).padStart(2, "0");
  const mm = String(Math.floor((elapsed % 3600) / 60)).padStart(2, "0");
  const ss = String(elapsed % 60).padStart(2, "0");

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
            <span className="text-muted-foreground">09:30 AM – 06:30 PM</span>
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
          >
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
          {ANNOUNCEMENTS.map((a) => (
            <div key={a.id} className="rounded-md border border-slate-200 bg-white p-2.5">
              <div className="text-[12px] font-medium leading-snug text-foreground">
                {a.title}
              </div>
              <div className="mt-1 text-[11px] leading-snug text-muted-foreground line-clamp-2">
                {a.body}
              </div>
              <div className="mt-1.5 text-[10px] text-muted-foreground">
                {a.author} · {formatDate(a.date)}
              </div>
            </div>
          ))}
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
          {BIRTHDAYS.map((b) => (
            <div key={b.id} className="flex items-center justify-between text-[12px]">
              <div>
                <div className="font-medium text-foreground">{b.name}</div>
                <div className="text-[11px] text-muted-foreground">{b.department}</div>
              </div>
              <span className="text-[11px] tabular-nums text-muted-foreground">
                {new Date(b.date).toLocaleString("en-IN", { day: "2-digit", month: "short" })}
              </span>
            </div>
          ))}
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
          {HOLIDAYS.slice(1, 4).map((h) => (
            <div key={h.id} className="flex items-center justify-between text-[12px]">
              <span className="text-foreground">{h.name}</span>
              <span className="text-[11px] tabular-nums text-muted-foreground">
                {new Date(h.date).toLocaleString("en-IN", { day: "2-digit", month: "short" })}
              </span>
            </div>
          ))}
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
