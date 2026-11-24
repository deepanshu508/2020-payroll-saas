"use client";

import * as React from "react";
import { CheckCircle2, XCircle, Info } from "lucide-react";
import { registerToast, type ToastVariant } from "@/lib/toast";
import { cn } from "@/lib/utils";

interface ToastItem {
  id: number;
  message: string;
  variant: ToastVariant;
}

export function Toaster() {
  const [toasts, setToasts] = React.useState<ToastItem[]>([]);

  React.useEffect(() => {
    registerToast((message, variant) => {
      const id = Date.now() + Math.random();
      setToasts((t) => [...t, { id, message, variant }]);
      setTimeout(() => {
        setToasts((t) => t.filter((x) => x.id !== id));
      }, 3200);
    });
    return () => registerToast(() => {});
  }, []);

  return (
    <div className="pointer-events-none fixed bottom-4 right-4 z-[100] flex w-80 flex-col gap-2">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={cn(
            "pointer-events-auto flex items-center gap-2.5 rounded-lg border bg-white px-3.5 py-2.5 shadow-lg animate-slide-in-right",
            t.variant === "success" && "border-slate-200",
            t.variant === "error" && "border-red-200",
            t.variant === "default" && "border-slate-200"
          )}
        >
          {t.variant === "success" ? (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#15803D]" strokeWidth={1.5} />
          ) : t.variant === "error" ? (
            <XCircle className="h-4 w-4 shrink-0 text-[#B91C1C]" strokeWidth={1.5} />
          ) : (
            <Info className="h-4 w-4 shrink-0 text-[#2563EB]" strokeWidth={1.5} />
          )}
          <span className="text-[13px] font-medium text-foreground">{t.message}</span>
        </div>
      ))}
    </div>
  );
}
