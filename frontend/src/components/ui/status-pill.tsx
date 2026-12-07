import * as React from "react";
import { cn } from "@/lib/utils";

export function StatusPill({
  status,
}: {
  status: string;
}) {
  const map: Record<string, { variant: "success" | "warning" | "danger" | "info" | "slate"; label: string }> = {
    Active: { variant: "success", label: "Active" },
    Probation: { variant: "warning", label: "Probation" },
    "On Notice": { variant: "warning", label: "On Notice" },
    Resigned: { variant: "danger", label: "Resigned" },
    Present: { variant: "success", label: "Present" },
    Late: { variant: "warning", label: "Late" },
    Absent: { variant: "danger", label: "Absent" },
    Leave: { variant: "info", label: "On Leave" },
    "On Leave": { variant: "info", label: "On Leave" },
    "Half Day": { variant: "warning", label: "Half Day" },
    WFH: { variant: "info", label: "WFH" },
    Holiday: { variant: "info", label: "Holiday" },
    "Week Off": { variant: "slate", label: "Week Off" },
    "Not Marked": { variant: "slate", label: "Not Marked" },
    Pending: { variant: "warning", label: "Pending" },
    Approved: { variant: "success", label: "Approved" },
    Rejected: { variant: "danger", label: "Rejected" },
    Paid: { variant: "success", label: "Paid" },
    Draft: { variant: "slate", label: "Draft" },
    Processing: { variant: "info", label: "Processing" },
    Completed: { variant: "success", label: "Completed" },
    "Loss of Pay": { variant: "danger", label: "Loss of Pay" },
  };

  const cfg = map[status] ?? { variant: "slate" as const, label: status };

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium leading-4",
        cfg.variant === "success" && "bg-[#F0FDF4] text-[#15803D]",
        cfg.variant === "warning" && "bg-[#FFFBEB] text-[#B45309]",
        cfg.variant === "danger" && "bg-[#FEF2F2] text-[#B91C1C]",
        cfg.variant === "info" && "bg-[#EFF6FF] text-[#1D4ED8]",
        cfg.variant === "slate" && "bg-[#F1F5F9] text-[#475569]"
      )}
    >
      {cfg.label}
    </span>
  );
}
