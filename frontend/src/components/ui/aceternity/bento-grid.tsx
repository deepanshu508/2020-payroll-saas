"use client";

import * as React from "react";

import { cn } from "@/lib/utils";

/**
 * Bento grid container with an asymmetric, responsive layout.
 */
export function BentoGrid({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "grid grid-cols-1 gap-4 md:grid-cols-6",
        className
      )}
    >
      {children}
    </div>
  );
}

/**
 * Individual bento cell with a mouse-tracking radial spotlight highlight.
 */
export function BentoGridItem({
  className,
  header,
  title,
  description,
  icon,
  spotlightColor = "rgba(37, 99, 235, 0.12)",
  colSpan = "md:col-span-3",
}: {
  className?: string;
  header?: React.ReactNode;
  title?: React.ReactNode;
  description?: React.ReactNode;
  icon?: React.ReactNode;
  spotlightColor?: string;
  colSpan?: string;
}) {
  const ref = React.useRef<HTMLDivElement>(null);
  const [pos, setPos] = React.useState({ x: -200, y: -200 });

  const onMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = ref.current?.getBoundingClientRect();
    if (!rect) return;
    setPos({ x: e.clientX - rect.left, y: e.clientY - rect.top });
  };

  return (
    <div
      ref={ref}
      onMouseMove={onMouseMove}
      onMouseLeave={() => setPos({ x: -200, y: -200 })}
      className={cn(
        "group relative flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white transition-colors hover:border-slate-300",
        colSpan,
        className
      )}
    >
      {/* Spotlight */}
      <div
        className="pointer-events-none absolute inset-0 z-0 transition-opacity duration-300"
        style={{
          background: `radial-gradient(260px circle at ${pos.x}px ${pos.y}px, ${spotlightColor}, transparent 75%)`,
          opacity: pos.x < 0 ? 0 : 1,
        }}
      />

      {header && <div className="relative z-10">{header}</div>}

      <div className="relative z-10 flex flex-1 flex-col gap-2 p-4">
        {icon && (
          <span className="flex h-8 w-8 items-center justify-center rounded-md bg-[#F1F5F9] text-[#475569]">
            {icon}
          </span>
        )}
        {title && (
          <h3 className="text-[15px] font-semibold text-[#0F172A]">{title}</h3>
        )}
        {description && (
          <p className="text-[13px] leading-relaxed text-[#475569]">
            {description}
          </p>
        )}
      </div>
    </div>
  );
}
