"use client";

import * as React from "react";

import { cn } from "@/lib/utils";

export interface MovingCardItem {
  name: string;
  mark?: React.ReactNode;
  className?: string;
}

/**
 * GPU-accelerated infinite horizontal marquee. Renders the item list twice and
 * translates the container by -50% for a seamless loop.
 */
export function InfiniteMovingCards({
  items,
  direction = "left",
  speed = "normal",
  pauseOnHover = true,
  className,
}: {
  items: MovingCardItem[];
  direction?: "left" | "right";
  speed?: "fast" | "normal" | "slow";
  pauseOnHover?: boolean;
  className?: string;
}) {
  const duration = speed === "fast" ? 18 : speed === "normal" ? 40 : 80;

  const row = (
    <div className="flex shrink-0 items-center gap-14 pr-14">
      {items.map((item, i) => (
        <div key={i} className="flex shrink-0 items-center gap-2">
          {item.mark && <span className="text-[11px]">{item.mark}</span>}
          <span
            className={cn(
              "whitespace-nowrap text-[18px] font-semibold tracking-tight text-slate-400",
              item.className
            )}
          >
            {item.name}
          </span>
        </div>
      ))}
    </div>
  );

  return (
    <div
      className={cn(
        "group flex w-full overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_15%,black_85%,transparent)]",
        className
      )}
      style={{ "--marquee-duration": `${duration}s` } as React.CSSProperties}
    >
      <div
        className={cn(
          "flex w-max",
          direction === "left" ? "animate-marquee" : "animate-marquee-reverse",
          pauseOnHover && "group-hover:[animation-play-state:paused]"
        )}
      >
        {row}
        {row}
      </div>
    </div>
  );
}
