"use client";

import * as React from "react";
import { motion, useScroll, useTransform } from "framer-motion";

import { cn } from "@/lib/utils";

/**
 * 3D perspective container that tilts from a rotated/scaled state to flat as
 * the user scrolls through it. Inspired by Aceternity UI's ContainerScroll.
 */
export function ContainerScroll({
  children,
  titleComponent,
  className,
}: {
  children: React.ReactNode;
  titleComponent?: React.ReactNode;
  className?: string;
}) {
  const containerRef = React.useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ["start start", "end end"],
  });

  const rotateX = useTransform(scrollYProgress, [0, 0.35], [16, 0]);
  const scale = useTransform(scrollYProgress, [0, 0.35], [0.95, 1]);
  const translateY = useTransform(scrollYProgress, [0, 0.35], [48, 0]);

  return (
    <div
      ref={containerRef}
      className={cn("relative flex flex-col items-center", className)}
      style={{ perspective: "1400px" }}
    >
      {titleComponent}
      <motion.div
        style={{
          rotateX,
          scale,
          translateY,
          transformStyle: "preserve-3d",
        }}
        className="relative w-full will-change-transform"
      >
        {children}
      </motion.div>
    </div>
  );
}
