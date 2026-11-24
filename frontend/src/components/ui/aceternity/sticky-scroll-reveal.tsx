"use client";

import * as React from "react";
import {
  AnimatePresence,
  motion,
  useMotionValueEvent,
  useScroll,
} from "framer-motion";

import { cn } from "@/lib/utils";

export interface StickyScrollItem {
  title: string;
  description: string;
  content: React.ReactNode;
}

/**
 * Split-screen sticky scroll walkthrough. The left column lists the feature
 * steps (scroll-linked); the right column stays sticky and cross-fades between
 * the active step's UI preview.
 */
export function StickyScrollReveal({
  content,
  className,
}: {
  content: StickyScrollItem[];
  className?: string;
}) {
  const [activeCard, setActiveCard] = React.useState(0);
  const ref = React.useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start start", "end start"],
  });
  const cardLength = content.length;

  useMotionValueEvent(scrollYProgress, "change", (latest) => {
    const breakpoints = content.map((_, i) => i / cardLength);
    const closest = breakpoints.reduce((acc, b, i) =>
      Math.abs(latest - b) < Math.abs(latest - breakpoints[acc]) ? i : acc,
      0
    );
    setActiveCard(closest);
  });

  return (
    <div ref={ref} className={cn("relative", className)}>
      <div className="grid gap-8 lg:grid-cols-2">
        {/* Left — steps */}
        <div>
          {content.map((item, i) => (
            <div
              key={i}
              className={cn(
                "flex min-h-[360px] flex-col justify-center py-6 transition-opacity duration-300 lg:min-h-[480px]",
                activeCard === i ? "opacity-100" : "opacity-40"
              )}
            >
              <div className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#2563EB]">
                Step {String(i + 1).padStart(2, "0")}
              </div>
              <h3 className="mt-2 text-[22px] font-semibold tracking-tight text-[#0F172A]">
                {item.title}
              </h3>
              <p className="mt-2 max-w-md text-[14px] leading-relaxed text-[#475569]">
                {item.description}
              </p>

              {/* Inline preview for mobile */}
              <div className="mt-5 lg:hidden">{item.content}</div>
            </div>
          ))}
        </div>

        {/* Right — sticky preview */}
        <div className="hidden lg:block">
          <div className="sticky top-24 flex h-[calc(100vh-8rem)] items-center">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeCard}
                initial={{ opacity: 0, y: 24, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -24, scale: 0.98 }}
                transition={{ duration: 0.3, ease: "easeOut" }}
                className="w-full"
              >
                {content[activeCard]?.content}
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </div>
    </div>
  );
}
