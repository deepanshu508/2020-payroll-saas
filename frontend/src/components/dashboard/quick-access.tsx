"use client";

import * as React from "react";
import Link from "next/link";
import {
  UserPlus,
  CalendarDays,
  PlayCircle,
  FileText,
  Landmark,
  Receipt,
  Upload,
  Clock,
  ScrollText,
} from "lucide-react";
import { cn } from "@/lib/utils";

const ACTIONS = [
  { label: "Mark Attendance", href: "/attendance", icon: Clock },
  { label: "Apply Leave", href: "/leave", icon: CalendarDays },
  { label: "Process Payroll", href: "/payroll", icon: PlayCircle },
  { label: "Add Employee", href: "/people", icon: UserPlus },
  { label: "Generate Payslips", href: "/payroll", icon: FileText },
  { label: "Generate Offer Letter", href: "/offer-letter", icon: ScrollText },
  { label: "PF/ESIC Challans", href: "/statutory", icon: Landmark },
  { label: "Expense Claims", href: "/expenses", icon: Receipt },
  { label: "Import CSV", href: "/people", icon: Upload },
];

export function QuickAccess() {
  return (
    <div className="grid grid-cols-4 gap-2 xl:grid-cols-8">
      {ACTIONS.map((a) => {
        const Icon = a.icon;
        return (
          <Link
            key={a.label}
            href={a.href}
            className={cn(
              "group flex flex-col items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-2 py-3 text-center transition-colors hover:border-slate-300 hover:bg-[#F8FAFC]"
            )}
          >
            <Icon
              className="h-4 w-4 text-[#475569] transition-colors group-hover:text-accent"
              strokeWidth={1.5}
            />
            <span className="text-[11px] font-medium leading-tight text-foreground">
              {a.label}
            </span>
          </Link>
        );
      })}
    </div>
  );
}
