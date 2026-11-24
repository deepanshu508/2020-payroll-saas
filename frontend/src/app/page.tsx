"use client";

import * as React from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowRight,
  ShieldCheck,
  Check,
  Landmark,
  Clock,
  Wallet,
  Mail,
  Phone,
  PlayCircle,
  Smartphone,
  FileText,
  CalendarDays,
  UserPlus,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";

import { ContainerScroll } from "@/components/ui/aceternity/container-scroll-animation";
import { InfiniteMovingCards } from "@/components/ui/aceternity/infinite-moving-cards";
import { BentoGrid, BentoGridItem } from "@/components/ui/aceternity/bento-grid";
import {
  StickyScrollReveal,
  type StickyScrollItem,
} from "@/components/ui/aceternity/sticky-scroll-reveal";

const inr = (n: number) =>
  new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 }).format(
    Math.round(n)
  );

// Tactile flagship SaaS pill buttons (Stripe / Linear / Kredily style)
const btnPrimary =
  "group inline-flex items-center justify-center gap-2 rounded-full border border-[#D9381E] bg-gradient-to-b from-[#F45B43] to-[#DF3E26] px-7 py-3.5 text-[15px] font-semibold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_10px_25px_-5px_rgba(240,78,55,0.45)] transition-all duration-200 hover:-translate-y-0.5 hover:brightness-105 active:translate-y-0";

const btnPrimarySm =
  "inline-flex items-center justify-center gap-1.5 rounded-full border border-[#D9381E] bg-gradient-to-b from-[#F45B43] to-[#DF3E26] px-4 py-2 text-[13px] font-semibold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_6px_16px_-4px_rgba(240,78,55,0.45)] transition-all duration-200 hover:-translate-y-0.5 hover:brightness-105 active:translate-y-0";

const btnSecondary =
  "inline-flex items-center justify-center gap-2.5 rounded-full border border-slate-200/90 bg-white/90 px-7 py-3.5 text-[15px] font-semibold text-slate-800 shadow-[0_2px_10px_rgba(15,23,42,0.06)] backdrop-blur-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-slate-300 hover:bg-white";

export default function LandingPage() {
  const [demoOpen, setDemoOpen] = React.useState(false);

  return (
    <div className="min-h-screen bg-white text-foreground">
      <Navbar />
      <main>
        <Hero onBookDemo={() => setDemoOpen(true)} />
        <TrustedByMarquee />
        <ProductWalkthrough />
        <BentoShowcase />
        <PayrollEstimator />
        <Pricing />
      </main>
      <Footer />
      <DemoDialog open={demoOpen} onOpenChange={setDemoOpen} />
    </div>
  );
}

/* ================================================================== */
/* Navbar                                                              */
/* ================================================================== */
const NAV_LINKS = [
  { label: "Platform", href: "#platform" },
  { label: "Compliance", href: "#compliance" },
  { label: "Calculator", href: "#calculator" },
  { label: "Pricing", href: "#pricing" },
];

function Navbar() {
  return (
    <header className="sticky top-0 z-50 px-4 pt-4">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 rounded-full border border-slate-200/80 bg-white/80 px-6 shadow-[0_8px_30px_rgba(15,23,42,0.06)] backdrop-blur-md">
        <Link href="/" className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0F172A] text-[12px] font-bold tracking-tight text-white">
            20
          </span>
          <span className="text-[15px] font-semibold tracking-tight text-[#0F172A]">
            2020 Technologies
          </span>
        </Link>

        <nav className="hidden items-center gap-1 md:flex">
          {NAV_LINKS.map((l) => (
            <a
              key={l.label}
              href={l.href}
              className="rounded-full px-3 py-1.5 text-[13px] font-medium text-[#475569] transition-colors hover:bg-black/5 hover:text-[#0F172A]"
            >
              {l.label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <Link
            href="/login"
            className="hidden rounded-full px-3 py-1.5 text-[13px] font-medium text-[#475569] transition-colors hover:text-[#0F172A] sm:block"
          >
            Sign In
          </Link>
          <Link href="/dashboard" className={btnPrimarySm}>
            Start Free
          </Link>
        </div>
      </div>
    </header>
  );
}

/* ================================================================== */
/* Hero                                                                */
/* ================================================================== */
function Hero({ onBookDemo }: { onBookDemo: () => void }) {
  return (
    <section className="relative overflow-hidden bg-[#F8FAFC]">
      {/* Architectural square grid, radial-masked */}
      <div className="pointer-events-none absolute inset-0 bg-arch-grid [mask-image:radial-gradient(ellipse_75%_65%_at_50%_25%,#000_60%,transparent_100%)]" />

      {/* Ambient aurora orbs */}
      <div className="pointer-events-none absolute -left-40 -top-20 h-[440px] w-[440px] rounded-full bg-indigo-400/20 blur-[110px]" />
      <div className="pointer-events-none absolute -right-40 top-0 h-[420px] w-[420px] rounded-full bg-orange-300/25 blur-[110px]" />
      <div className="pointer-events-none absolute left-1/2 top-[42%] h-[360px] w-[560px] -translate-x-1/2 rounded-full bg-sky-400/20 blur-[90px]" />

      <div className="relative mx-auto max-w-6xl px-4 pt-16 text-center lg:pt-20">
        <motion.span
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200/70 bg-white/80 px-3 py-1 text-[12px] font-medium text-indigo-700 backdrop-blur"
        >
          <ShieldCheck className="h-3.5 w-3.5" strokeWidth={1.5} />
          Payroll &amp; Statutory Compliance · Built for India
        </motion.span>

        <motion.h1
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, delay: 0.05 }}
          className="mx-auto mt-6 max-w-3xl text-[42px] font-semibold leading-[1.08] tracking-tight text-[#0F172A] sm:text-[60px]"
        >
          HR &amp; payroll that{" "}
          <span className="bg-gradient-to-r from-indigo-600 to-blue-600 bg-clip-text text-transparent">
            runs itself.
          </span>
        </motion.h1>

        <motion.p
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, delay: 0.1 }}
          className="mx-auto mt-5 max-w-xl text-[16px] leading-relaxed text-[#475569]"
        >
          Automated Indian payroll, attendance, and zero-error PF, ESIC, PT
          &amp; TDS compliance in one unified platform. Built for fast-scaling
          teams.
        </motion.p>

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, delay: 0.15 }}
          className="mt-7 flex flex-wrap items-center justify-center gap-3"
        >
          <Link href="/dashboard" className={btnPrimary}>
            Start Free — Launch Dashboard
            <ArrowRight
              className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1"
              strokeWidth={1.5}
            />
          </Link>
          <button onClick={onBookDemo} className={btnSecondary}>
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#EFF6FF] text-[#2563EB]">
              <CalendarDays className="h-3.5 w-3.5" strokeWidth={1.5} />
            </span>
            Book a Live Demo
          </button>
        </motion.div>

        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.55, delay: 0.2 }}
          className="mt-8 flex flex-wrap items-center justify-center gap-2"
        >
          {[
            "50+ Growth Companies",
            "25,000+ Employees Managed",
            "100% Statutory Accuracy",
          ].map((m) => (
            <span
              key={m}
              className="rounded-full border border-white/70 bg-white/70 px-3 py-1.5 text-[12px] font-medium tabular-nums text-[#0F172A] backdrop-blur"
            >
              {m}
            </span>
          ))}
        </motion.div>
      </div>

      <ContainerScroll className="mt-10">
        <PayrollDashboardPreview />
      </ContainerScroll>
    </section>
  );
}

/* ================================================================== */
/* Dashboard preview (inside ContainerScroll)                          */
/* ================================================================== */
type TabKey = "payroll" | "ecr" | "attendance";

function PayrollDashboardPreview() {
  const [tab, setTab] = React.useState<TabKey>("payroll");

  return (
    <div className="mx-auto max-w-4xl rounded-2xl border border-slate-200/90 bg-white/60 p-2 shadow-[0_24px_60px_-15px_rgba(15,23,42,0.14)] backdrop-blur-md">
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        {/* Title bar */}
      <div className="flex items-center gap-1.5 border-b border-slate-200 px-4 py-2.5">
        <span className="h-2.5 w-2.5 rounded-full bg-[#EF4444]" />
        <span className="h-2.5 w-2.5 rounded-full bg-[#F59E0B]" />
        <span className="h-2.5 w-2.5 rounded-full bg-[#10B981]" />
        <span className="ml-3 text-[12px] font-medium text-[#475569]">
          Dashboard
        </span>
        <span className="ml-auto inline-flex items-center gap-1 rounded-full bg-[#F0FDF4] px-2.5 py-0.5 text-[11px] font-semibold text-[#15803D]">
          <Check className="h-3 w-3" strokeWidth={2} />
          Ran in 4 mins — 0 flags
        </span>
      </div>

      {/* Tab switcher */}
      <div className="flex items-center gap-1 border-b border-slate-200 bg-[#F8FAFC] px-4 py-2">
        {(
          [
            { key: "payroll", label: "Payroll Run" },
            { key: "ecr", label: "Statutory ECR" },
            { key: "attendance", label: "Attendance" },
          ] as const
        ).map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={cn(
              "rounded-md px-3 py-1.5 text-[12px] font-medium transition-colors",
              tab === t.key
                ? "bg-white text-[#0F172A] shadow-sm"
                : "text-[#64748B] hover:text-[#0F172A]"
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Tab content */}
      <div className="grid gap-4 bg-[#F8FAFC] p-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          {tab === "payroll" && <PayrollTab />}
          {tab === "ecr" && <EcrTab />}
          {tab === "attendance" && <AttendanceTab />}
        </div>

        {/* Compliance assistant (bottom-right, in-flow) */}
        <div className="flex flex-col justify-end">
          <div className="rounded-xl border border-slate-700 bg-[#1E293B] p-4">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-slate-300" strokeWidth={1.5} />
              <span className="text-[12px] font-semibold text-white">
                2020 AI Compliance Assistant
              </span>
            </div>
            <p className="mt-2 text-[12px] leading-snug text-slate-300">
              &quot;How much PF &amp; ESIC is due this month?&quot;
            </p>
            <p className="mt-1.5 text-[13px] font-medium tabular-nums text-white">
              ₹4,28,500 ready for ECR filing.
            </p>
          </div>
        </div>
      </div>
      </div>
    </div>
  );
}

function PayrollTab() {
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-3 gap-2.5">
        <PreviewKpi
          label="Monthly Net Payroll"
          value="₹1,04,28,500"
          className="bg-gradient-to-br from-violet-100 to-sky-100"
        />
        <PreviewKpi
          label="Compliance"
          value="100%"
          className="bg-gradient-to-br from-emerald-100 to-green-50"
          valueClassName="text-[#15803D]"
        />
        <PreviewKpi
          label="Active Headcount"
          value="142"
          className="bg-gradient-to-br from-cyan-100 to-sky-50"
        />
      </div>

      <div className="rounded-lg border border-slate-200 bg-white p-3">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-2 text-[13px] font-medium text-[#0F172A]">
            <PlayCircle className="h-4 w-4 text-[#2563EB]" strokeWidth={1.5} />
            November Payroll
          </span>
          <span className="text-[11px] tabular-nums text-[#15803D]">
            Processing…
          </span>
        </div>
        <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
          <div className="h-full w-[82%] rounded-full bg-gradient-to-r from-indigo-500 to-blue-500" />
        </div>
        <div className="mt-2 flex items-center justify-between text-[11px] text-[#64748B]">
          <span>118 / 142 employees</span>
          <span className="tabular-nums">82%</span>
        </div>
      </div>

      <div className="rounded-lg border border-slate-200 bg-white p-3">
        <div className="space-y-2">
          {[
            { label: "PF (ECR)", value: "₹2,14,250" },
            { label: "ESIC", value: "₹1,42,500" },
            { label: "Professional Tax", value: "₹28,400" },
            { label: "TDS", value: "₹7,05,600" },
          ].map((r) => (
            <div
              key={r.label}
              className="flex items-center justify-between text-[12px]"
            >
              <span className="text-[#64748B]">{r.label}</span>
              <span className="font-medium tabular-nums text-[#0F172A]">
                {r.value}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function EcrTab() {
  return (
    <div className="space-y-2.5">
      {[
        { name: "EPF ECR Challan", due: "15 Dec", status: "Ready", ok: true },
        { name: "ESIC Contribution", due: "15 Dec", status: "Ready", ok: true },
        { name: "Professional Tax", due: "20 Nov", status: "Filed", ok: true },
        { name: "TDS Return 24Q", due: "15 Jan", status: "Due", ok: false },
      ].map((f) => (
        <div
          key={f.name}
          className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-3 py-2.5"
        >
          <div className="flex items-center gap-2.5">
            <Landmark className="h-4 w-4 text-[#475569]" strokeWidth={1.5} />
            <span className="text-[13px] font-medium text-[#0F172A]">
              {f.name}
            </span>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-[11px] tabular-nums text-[#64748B]">
              {f.due}
            </span>
            <span
              className={cn(
                "rounded-full px-2 py-0.5 text-[11px] font-medium",
                f.ok
                  ? "bg-[#F0FDF4] text-[#15803D]"
                  : "bg-[#FFFBEB] text-[#B45309]"
              )}
            >
              {f.status}
            </span>
          </div>
        </div>
      ))}
      <div className="rounded-lg border border-emerald-200 bg-[#F0FDF4] px-3 py-2.5 text-center text-[12px] font-medium text-[#15803D]">
        ECR challans ready — auto-generated &amp; reconciled
      </div>
    </div>
  );
}

function AttendanceTab() {
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-4 gap-2">
        {[
          { label: "Present", val: "118", cls: "bg-[#F0FDF4] text-[#15803D]" },
          { label: "Late", val: "8", cls: "bg-[#FFFBEB] text-[#B45309]" },
          { label: "Leave", val: "12", cls: "bg-[#EFF6FF] text-[#1D4ED8]" },
          { label: "Absent", val: "4", cls: "bg-[#FEF2F2] text-[#B91C1C]" },
        ].map((s) => (
          <div key={s.label} className="rounded-lg border border-slate-200 bg-white p-2 text-center">
            <div className={cn("mx-auto w-fit rounded-full px-2 py-0.5 text-[12px] font-semibold tabular-nums", s.cls)}>
              {s.val}
            </div>
            <div className="mt-1 text-[10px] text-[#64748B]">{s.label}</div>
          </div>
        ))}
      </div>
      <div className="rounded-lg border border-slate-200 bg-white p-3">
        {[
          { name: "Ananya Iyer", time: "09:48 AM", status: "Late" },
          { name: "Vikram Singh", time: "08:50 AM", status: "Present" },
          { name: "Arjun Nair", time: "09:55 AM", status: "Late" },
        ].map((r) => (
          <div
            key={r.name}
            className="flex items-center justify-between border-b border-slate-100 py-2 last:border-0"
          >
            <span className="text-[12px] font-medium text-[#0F172A]">
              {r.name}
            </span>
            <div className="flex items-center gap-2">
              <span className="text-[11px] tabular-nums text-[#64748B]">
                {r.time}
              </span>
              <span
                className={cn(
                  "rounded-full px-2 py-0.5 text-[10px] font-medium",
                  r.status === "Present"
                    ? "bg-[#F0FDF4] text-[#15803D]"
                    : "bg-[#FFFBEB] text-[#B45309]"
                )}
              >
                {r.status}
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function PreviewKpi({
  label,
  value,
  className,
  valueClassName,
}: {
  label: string;
  value: string;
  className?: string;
  valueClassName?: string;
}) {
  return (
    <div className={cn("rounded-lg p-3", className)}>
      <div className="text-[10px] font-medium text-[#64748B]">{label}</div>
      <div
        className={cn(
          "mt-1 text-[16px] font-semibold tabular-nums text-[#0F172A]",
          valueClassName
        )}
      >
        {value}
      </div>
    </div>
  );
}

/* ================================================================== */
/* Marquee — trusted by                                                */
/* ================================================================== */
const CLIENTS = [
  { name: "Cars24", mark: "ring", className: "font-semibold tracking-tight" },
  { name: "Spinny", mark: "spin", className: "font-bold italic" },
  { name: "Lumax", mark: "triangle", className: "font-semibold uppercase tracking-[0.18em] text-[15px]" },
  { name: "Rane", mark: "diamond", className: "font-bold" },
  { name: "ZingBus", mark: "chevron", className: "font-semibold" },
  { name: "TVS Quickshift", mark: "square", className: "font-bold tracking-tight" },
  { name: "Wheelseye", mark: "dual", className: "font-semibold" },
  { name: "Act Fibernet", mark: "hex", className: "font-bold" },
];

function ClientMark({ type }: { type: string }) {
  const cls = "h-5 w-5 text-slate-400";
  switch (type) {
    case "ring":
      return (
        <svg className={cls} viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2.5">
          <circle cx="10" cy="10" r="6.5" />
        </svg>
      );
    case "spin":
      return (
        <svg className={cls} viewBox="0 0 20 20" fill="currentColor">
          <path d="M10 2a8 8 0 1 0 8 8h-3a5 5 0 1 1-5-5z" />
        </svg>
      );
    case "triangle":
      return (
        <svg className={cls} viewBox="0 0 20 20" fill="currentColor">
          <path d="M10 3l7 14H3z" />
        </svg>
      );
    case "diamond":
      return (
        <svg className={cls} viewBox="0 0 20 20" fill="currentColor">
          <path d="M10 2l6 8-6 8-6-8z" />
        </svg>
      );
    case "chevron":
      return (
        <svg className={cls} viewBox="0 0 20 20" fill="currentColor">
          <path d="M7 3l8 7-8 7z" />
        </svg>
      );
    case "square":
      return (
        <svg className={cls} viewBox="0 0 20 20" fill="currentColor">
          <rect x="4" y="4" width="12" height="12" />
        </svg>
      );
    case "dual":
      return (
        <svg className={cls} viewBox="0 0 20 20" fill="currentColor">
          <circle cx="6.5" cy="10" r="3.5" />
          <circle cx="13.5" cy="10" r="3.5" />
        </svg>
      );
    case "hex":
      return (
        <svg className={cls} viewBox="0 0 20 20" fill="currentColor">
          <path d="M10 2l7 4v8l-7 4-7-4V6z" />
        </svg>
      );
    default:
      return null;
  }
}

function TrustedByMarquee() {
  return (
    <section className="border-b border-slate-200 bg-white py-12">
      <p className="text-center text-[11px] font-semibold uppercase tracking-[0.2em] text-[#64748B]">
        Trusted by 50+ high-growth Indian enterprises
      </p>
      <InfiniteMovingCards
        className="mt-7"
        speed="normal"
        items={CLIENTS.map((c) => ({
          name: c.name,
          mark: <ClientMark type={c.mark} />,
          className: c.className,
        }))}
      />
    </section>
  );
}

/* ================================================================== */
/* Sticky scroll walkthrough                                           */
/* ================================================================== */
function MockFrame({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      {children}
    </div>
  );
}

const WALKTHROUGH: StickyScrollItem[] = [
  {
    title: "4-Minute Automated Payroll Run",
    description:
      "Process the entire month's salary in minutes. LOP syncs automatically, deductions compute themselves, and a bank-ready NEFT advice file is generated with one click.",
    content: (
      <MockFrame>
        <div className="mb-3 flex items-center justify-between">
          <span className="text-[13px] font-semibold text-[#0F172A]">
            November Payroll
          </span>
          <span className="rounded-full bg-[#F0FDF4] px-2 py-0.5 text-[11px] font-medium text-[#15803D]">
            Ready
          </span>
        </div>
        <div className="space-y-2">
          {[
            { label: "Gross salary", value: "₹1,42,20,000" },
            { label: "LOP deduction (3 emp)", value: "-₹18,400", neg: true },
            { label: "PF + ESIC + PT + TDS", value: "-₹17,62,000", neg: true },
            { label: "Net payable", value: "₹1,04,28,500", strong: true },
          ].map((r) => (
            <div
              key={r.label}
              className="flex items-center justify-between rounded-md bg-slate-50 px-3 py-2 text-[12px]"
            >
              <span className="text-[#475569]">{r.label}</span>
              <span
                className={cn(
                  "tabular-nums",
                  r.strong
                    ? "text-[14px] font-semibold text-[#0F172A]"
                    : r.neg
                    ? "font-medium text-[#B45309]"
                    : "font-medium text-[#0F172A]"
                )}
              >
                {r.value}
              </span>
            </div>
          ))}
        </div>
        <div className="mt-3 flex items-center gap-2 rounded-md border border-slate-200 px-3 py-2">
          <FileText className="h-4 w-4 text-[#2563EB]" strokeWidth={1.5} />
          <span className="text-[12px] text-[#475569]">
            Bank NEFT advice file generated
          </span>
        </div>
      </MockFrame>
    ),
  },
  {
    title: "100% Indian Statutory Compliance",
    description:
      "Auto-generated EPF ECR, ESIC contributions, state-wise Professional Tax and TDS 24Q returns — filed on time, every time, with zero manual reconciliation.",
    content: (
      <MockFrame>
        <div className="mb-3 flex items-center justify-between">
          <span className="text-[13px] font-semibold text-[#0F172A]">
            Statutory filings
          </span>
          <span className="rounded-full bg-[#F0FDF4] px-2 py-0.5 text-[11px] font-medium text-[#15803D]">
            100% on time
          </span>
        </div>
        <div className="space-y-2">
          {[
            { name: "EPF ECR Challan", status: "Auto-filed", ok: true },
            { name: "ESIC Contribution", status: "Auto-filed", ok: true },
            { name: "Professional Tax (state-wise)", status: "Auto-filed", ok: true },
            { name: "TDS Return 24Q", status: "Scheduled", ok: false },
          ].map((f) => (
            <div
              key={f.name}
              className="flex items-center justify-between rounded-md bg-slate-50 px-3 py-2"
            >
              <div className="flex items-center gap-2">
                <Landmark className="h-3.5 w-3.5 text-[#475569]" strokeWidth={1.5} />
                <span className="text-[12px] text-[#0F172A]">{f.name}</span>
              </div>
              <span
                className={cn(
                  "rounded-full px-2 py-0.5 text-[10px] font-medium",
                  f.ok
                    ? "bg-[#F0FDF4] text-[#15803D]"
                    : "bg-[#FFFBEB] text-[#B45309]"
                )}
              >
                {f.status}
              </span>
            </div>
          ))}
        </div>
      </MockFrame>
    ),
  },
  {
    title: "Hire-to-Pay Candidate Onboarding",
    description:
      "Sync candidates straight from the 2020 Technologies recruitment pipeline into payroll. Bulk CSV intake, digital KYC and salary structure assignment in minutes.",
    content: (
      <MockFrame>
        <div className="mb-3 flex items-center justify-between">
          <span className="text-[13px] font-semibold text-[#0F172A]">
            Hire-to-Pay pipeline
          </span>
          <span className="rounded-full bg-[#EFF6FF] px-2 py-0.5 text-[11px] font-medium text-[#2563EB]">
            3 new hires
          </span>
        </div>
        <div className="space-y-2">
          {[
            { step: "Offer letter sent", status: "Done" },
            { step: "Digital KYC & documents", status: "Done" },
            { step: "Salary structure assigned", status: "In progress" },
            { step: "Added to payroll", status: "Pending" },
          ].map((s, i) => (
            <div
              key={s.step}
              className="flex items-center gap-3 rounded-md bg-slate-50 px-3 py-2"
            >
              <span
                className={cn(
                  "flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-semibold",
                  i < 2
                    ? "bg-[#15803D] text-white"
                    : i === 2
                    ? "bg-[#2563EB] text-white"
                    : "bg-slate-200 text-[#64748B]"
                )}
              >
                {i < 2 ? <Check className="h-3 w-3" strokeWidth={2} /> : i + 1}
              </span>
              <span className="flex-1 text-[12px] text-[#0F172A]">{s.step}</span>
              <span className="text-[11px] text-[#64748B]">{s.status}</span>
            </div>
          ))}
        </div>
      </MockFrame>
    ),
  },
  {
    title: "Smart Shift, Overtime & GPS Attendance",
    description:
      "Real-time web clock-in, geofenced GPS attendance, overtime rules and one-click regularization approvals — synced directly into payroll.",
    content: (
      <MockFrame>
        <div className="mb-3 flex items-center justify-between">
          <span className="text-[13px] font-semibold text-[#0F172A]">
            Today&apos;s attendance
          </span>
          <span className="rounded-full bg-[#F0FDF4] px-2 py-0.5 text-[11px] font-medium text-[#15803D]">
            Live
          </span>
        </div>
        <div className="mb-3 flex items-center justify-between rounded-md bg-[#0F172A] px-3 py-2.5 text-white">
          <span className="text-[12px] text-white/80">Shift 09:30 – 18:30 IST</span>
          <span className="font-mono text-[16px] font-semibold tabular-nums">
            14:42:08
          </span>
        </div>
        <div className="space-y-2">
          {[
            { name: "Mohammed Rizwan", detail: "Clock-in 08:58 AM", status: "Present" },
            { name: "Ananya Iyer", detail: "Clock-in 09:48 AM", status: "Late" },
            { name: "Kavya Reddy", detail: "Regularization requested", status: "Pending" },
          ].map((r) => (
            <div
              key={r.name}
              className="flex items-center justify-between rounded-md bg-slate-50 px-3 py-2"
            >
              <div>
                <div className="text-[12px] font-medium text-[#0F172A]">
                  {r.name}
                </div>
                <div className="text-[10px] tabular-nums text-[#64748B]">
                  {r.detail}
                </div>
              </div>
              <span
                className={cn(
                  "rounded-full px-2 py-0.5 text-[10px] font-medium",
                  r.status === "Present"
                    ? "bg-[#F0FDF4] text-[#15803D]"
                    : r.status === "Late"
                    ? "bg-[#FFFBEB] text-[#B45309]"
                    : "bg-[#EFF6FF] text-[#2563EB]"
                )}
              >
                {r.status}
              </span>
            </div>
          ))}
        </div>
      </MockFrame>
    ),
  },
];

function ProductWalkthrough() {
  return (
    <section id="platform" className="mx-auto max-w-6xl px-4 py-24">
      <div className="mx-auto max-w-2xl text-center">
        <h2 className="text-[30px] font-semibold tracking-tight text-[#0F172A]">
          The entire employee lifecycle, on autopilot
        </h2>
        <p className="mt-3 text-[14px] text-[#475569]">
          Scroll to see how 2020 Technologies turns HR busywork into background
          automation.
        </p>
      </div>

      <div className="mt-12">
        <StickyScrollReveal content={WALKTHROUGH} />
      </div>
    </section>
  );
}

/* ================================================================== */
/* Bento grid + payroll estimator                                      */
/* ================================================================== */
function BentoShowcase() {
  return (
    <section
      id="compliance"
      className="relative overflow-hidden border-t border-slate-200 bg-[#F8FAFC] py-24"
    >
      <div className="pointer-events-none absolute inset-0 bg-dot-grid opacity-70 [mask-image:radial-gradient(ellipse_at_center,black_30%,transparent_75%)]" />
      <div className="relative mx-auto max-w-6xl px-4">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-[30px] font-semibold tracking-tight text-[#0F172A]">
            Four pillars, one platform
          </h2>
          <p className="mt-3 text-[14px] text-[#475569]">
            Everything your HR and finance teams need — unified and automated.
          </p>
        </div>

        <BentoGrid className="mt-12">
          <BentoGridItem
            colSpan="md:col-span-3"
            spotlightColor="rgba(240, 78, 55, 0.12)"
            icon={<Landmark className="h-4 w-4" strokeWidth={1.5} />}
            title="Compliance Tracker"
            description="Auto PF, ESIC, PT & TDS with ECR challans and Form 16."
            header={
              <div className="bg-gradient-to-r from-[#F04E37] to-orange-500 px-4 py-3">
                <div className="flex items-center gap-2 text-white">
                  <CalendarDays className="h-4 w-4" strokeWidth={1.5} />
                  <span className="text-[12px] font-semibold">
                    Next deadline: 15 Dec
                  </span>
                </div>
              </div>
            }
          />
          <BentoGridItem
            colSpan="md:col-span-3"
            spotlightColor="rgba(79, 70, 229, 0.12)"
            icon={<Wallet className="h-4 w-4" strokeWidth={1.5} />}
            title="Automated Payouts"
            description="1-click salary runs with LOP sync and bank NEFT advice."
            header={
              <div className="bg-gradient-to-r from-indigo-600 to-blue-600 px-4 py-3">
                <div className="flex items-center justify-between text-white">
                  <span className="text-[12px] font-semibold">
                    Net payable this month
                  </span>
                  <span className="text-[14px] font-semibold tabular-nums">
                    ₹1,04,28,500
                  </span>
                </div>
              </div>
            }
          />
          <BentoGridItem
            colSpan="md:col-span-2"
            spotlightColor="rgba(16, 185, 129, 0.12)"
            icon={<Clock className="h-4 w-4" strokeWidth={1.5} />}
            title="Smart Attendance"
            description="Web clock-in, overtime rules and GPS geofencing."
            header={
              <div className="bg-gradient-to-r from-emerald-500 to-teal-500 px-4 py-3">
                <div className="flex items-center justify-between text-white">
                  <span className="text-[12px] font-semibold">On shift now</span>
                  <span className="text-[14px] font-semibold tabular-nums">
                    118 / 142
                  </span>
                </div>
              </div>
            }
          />
          <BentoGridItem
            colSpan="md:col-span-2"
            spotlightColor="rgba(245, 158, 11, 0.12)"
            icon={<Smartphone className="h-4 w-4" strokeWidth={1.5} />}
            title="Employee Self-Service"
            description="Payslips, leave and expenses on any device."
            header={
              <div className="bg-gradient-to-r from-amber-400 to-yellow-300 px-4 py-3">
                <div className="flex items-center justify-between text-[#0F172A]">
                  <span className="text-[12px] font-semibold">
                    October payslip
                  </span>
                  <span className="text-[14px] font-semibold tabular-nums">
                    ₹98,420
                  </span>
                </div>
              </div>
            }
          />
          <BentoGridItem
            colSpan="md:col-span-2"
            spotlightColor="rgba(99, 102, 241, 0.12)"
            icon={<UserPlus className="h-4 w-4" strokeWidth={1.5} />}
            title="Hire-to-Pay Onboarding"
            description="Bulk CSV intake and digital KYC in minutes."
            header={
              <div className="bg-gradient-to-r from-fuchsia-500 to-purple-500 px-4 py-3">
                <div className="flex items-center justify-between text-white">
                  <span className="text-[12px] font-semibold">New hires synced</span>
                  <span className="text-[14px] font-semibold tabular-nums">12</span>
                </div>
              </div>
            }
          />
        </BentoGrid>
      </div>
    </section>
  );
}

/* ================================================================== */
/* Payroll estimator                                                   */
/* ================================================================== */
const STATES = [
  { name: "Maharashtra", pt: 200 },
  { name: "Karnataka", pt: 200 },
  { name: "Haryana", pt: 200 },
  { name: "Delhi", pt: 200 },
  { name: "Tamil Nadu", pt: 208 },
  { name: "West Bengal", pt: 208 },
];

function PayrollEstimator() {
  const [employees, setEmployees] = React.useState(50);
  const [monthlyCtc, setMonthlyCtc] = React.useState(60000);
  const [state, setState] = React.useState("Maharashtra");

  const annualCtc = monthlyCtc * 12;
  const basicMonthly = monthlyCtc * 0.45;
  const pfWages = Math.min(basicMonthly, 15000);
  const employeePf = pfWages * 0.12;
  const employerPf = pfWages * 0.12;
  const esicApplicable = monthlyCtc <= 21000;
  const employeeEsic = esicApplicable ? monthlyCtc * 0.0075 : 0;
  const employerEsic = esicApplicable ? monthlyCtc * 0.0325 : 0;
  const pt = STATES.find((s) => s.name === state)?.pt ?? 200;

  const standardDeduction = 50000;
  const sec80C = Math.min(150000, annualCtc * 0.05);
  const taxable = Math.max(0, annualCtc - standardDeduction - sec80C);
  let tax = 0;
  if (taxable > 250000) tax += Math.min(taxable - 250000, 250000) * 0.05;
  if (taxable > 500000) tax += Math.min(taxable - 500000, 500000) * 0.2;
  if (taxable > 1000000) tax += (taxable - 1000000) * 0.3;
  const tdsMonthly = tax / 12;

  const perEmpDeduction = employeePf + employeeEsic + pt + tdsMonthly;
  const perEmpEmployer = employerPf + employerEsic;
  const totalNet = monthlyCtc * employees - perEmpDeduction * employees;
  const hoursSaved = Math.round(employees * 2.4);

  return (
    <section
      id="calculator"
      className="relative scroll-mt-24 overflow-hidden bg-[#0F172A] py-24"
    >
      <div className="pointer-events-none absolute inset-0 bg-arch-grid-dark [mask-image:radial-gradient(ellipse_60%_60%_at_50%_0%,#000_45%,transparent_100%)]" />
      <div className="pointer-events-none absolute left-1/2 top-0 h-[360px] w-[720px] -translate-x-1/2 rounded-full bg-indigo-500/20 blur-[120px]" />

      <div className="relative mx-auto max-w-6xl px-4">
        <div className="grid gap-12 lg:grid-cols-2">
          {/* Controls */}
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-indigo-300">
              Live estimator
            </span>
            <h3 className="mt-2 text-[28px] font-semibold tracking-tight text-white">
              Live payroll &amp; statutory estimator
            </h3>
            <p className="mt-2 text-[14px] text-slate-400">
              See your exact PF, ESIC, PT and TDS cost before you commit.
            </p>

            <div className="mt-8 space-y-8">
              <div>
                <div className="flex items-center justify-between">
                  <Label className="text-slate-300">Number of employees</Label>
                  <span className="text-[13px] font-semibold tabular-nums text-white">
                    {employees}
                  </span>
                </div>
                <input
                  type="range"
                  min={10}
                  max={1000}
                  step={10}
                  value={employees}
                  onChange={(e) => setEmployees(Number(e.target.value))}
                  className="mt-2 w-full accent-[#F45B43]"
                />
                <div className="flex justify-between text-[10px] text-slate-500">
                  <span>10</span>
                  <span>1,000</span>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <Label className="text-slate-300">Average monthly CTC</Label>
                  <span className="text-[13px] font-semibold tabular-nums text-white">
                    ₹{inr(monthlyCtc)}
                  </span>
                </div>
                <input
                  type="range"
                  min={25000}
                  max={150000}
                  step={5000}
                  value={monthlyCtc}
                  onChange={(e) => setMonthlyCtc(Number(e.target.value))}
                  className="mt-2 w-full accent-[#F45B43]"
                />
                <div className="flex justify-between text-[10px] text-slate-500">
                  <span>₹25k</span>
                  <span>₹1.5L</span>
                </div>
              </div>

              <div className="max-w-xs">
                <Label className="text-slate-300">Employee state</Label>
                <Select value={state} onValueChange={setState}>
                  <SelectTrigger className="mt-1.5">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {STATES.map((s) => (
                      <SelectItem key={s.name} value={s.name}>
                        {s.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>

          {/* Results */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-[0_24px_60px_-15px_rgba(15,23,42,0.5)]">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
              Monthly estimate
            </div>

            <div className="mt-4 space-y-3">
              <EstRow label="Gross payroll" value={`₹${inr(monthlyCtc * employees)}`} />
              <EstRow label="Employee PF (12%)" value={`₹${inr(employeePf * employees)}`} />
              <EstRow label="Employee ESIC (0.75%)" value={`₹${inr(employeeEsic * employees)}`} />
              <EstRow label="Professional Tax" value={`₹${inr(pt * employees)}`} />
              <EstRow label="TDS (est.)" value={`₹${inr(tdsMonthly * employees)}`} />
              <div className="border-t border-slate-200 pt-3">
                <EstRow
                  label="Total employee deductions"
                  value={`₹${inr(perEmpDeduction * employees)}`}
                  negative
                />
                <EstRow
                  label="Employer contribution (PF + ESIC)"
                  value={`₹${inr(perEmpEmployer * employees)}`}
                />
              </div>
            </div>

            <div className="mt-5 rounded-lg bg-gradient-to-r from-indigo-600 to-blue-600 p-4 text-white">
              <div className="text-[12px] text-white/80">Net monthly payout</div>
              <div className="mt-1 text-[28px] font-semibold tabular-nums">
                ₹{inr(totalNet)}
              </div>
              <div className="mt-1 text-[11px] text-white/70">
                {employees} employees · {state}
              </div>
            </div>

            <div className="mt-3 flex items-center justify-between rounded-lg border border-emerald-200 bg-[#F0FDF4] px-4 py-3">
              <span className="text-[12px] font-medium text-[#15803D]">
                HR hours saved
              </span>
              <span className="text-[14px] font-semibold tabular-nums text-[#15803D]">
                ≈ {inr(hoursSaved)} hrs / month
              </span>
            </div>

            <Link href="/dashboard" className={cn(btnPrimary, "mt-4 w-full")}>
              Run This in Live App
              <ArrowRight
                className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1"
                strokeWidth={1.5}
              />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

function EstRow({
  label,
  value,
  negative,
}: {
  label: string;
  value: string;
  negative?: boolean;
}) {
  return (
    <div className="flex items-center justify-between text-[13px]">
      <span className="text-[#475569]">{label}</span>
      <span
        className={cn(
          "font-medium tabular-nums",
          negative ? "text-[#B45309]" : "text-[#0F172A]"
        )}
      >
        {negative ? `-${value}` : value}
      </span>
    </div>
  );
}

/* ================================================================== */
/* Pricing                                                             */
/* ================================================================== */
const PLANS = [
  {
    name: "Starter",
    price: "Free",
    cadence: "up to 25 employees",
    blurb: "For early-stage teams getting payroll right from day one.",
    features: [
      "Core HR & employee directory",
      "Attendance & leave tracking",
      "Basic payroll processing",
      "Email support",
    ],
    cta: "Launch Live Demo",
    featured: false,
  },
  {
    name: "Growth",
    price: "₹49",
    cadence: "per employee / month",
    blurb: "For scaling teams that need full statutory automation.",
    features: [
      "Everything in Starter",
      "Automated PF, ESIC, PT & TDS",
      "ECR challans & Form 16",
      "Hire-to-Pay onboarding",
      "Priority support",
    ],
    cta: "Launch Live Demo",
    featured: true,
  },
  {
    name: "Enterprise",
    price: "Custom",
    cadence: "multi-entity",
    blurb: "For multi-location, multi-entity enterprises.",
    features: [
      "Everything in Growth",
      "Multi-entity consolidation",
      "API & SSO access",
      "Dedicated CSM & SLAs",
      "Custom workflows",
    ],
    cta: "Talk to Sales",
    featured: false,
  },
];

function Pricing() {
  return (
    <section
      id="pricing"
      className="scroll-mt-24 border-t border-slate-200 bg-white py-24"
    >
      <div className="mx-auto max-w-6xl px-4">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-[30px] font-semibold tracking-tight text-[#0F172A]">
            Transparent pricing that scales with you
          </h2>
          <p className="mt-3 text-[14px] text-[#475569]">
            No setup fees. No lock-in. Cancel anytime.
          </p>
        </div>

        <div className="mt-12 grid gap-4 lg:grid-cols-3">
          {PLANS.map((p) => (
            <div
              key={p.name}
              className={cn(
                "flex flex-col rounded-xl border bg-white p-6",
                p.featured
                  ? "border-indigo-600 shadow-lg shadow-indigo-100"
                  : "border-slate-200"
              )}
            >
              {p.featured && (
                <span className="mb-3 self-start rounded-full bg-indigo-600 px-2.5 py-0.5 text-[11px] font-medium text-white">
                  Most Popular
                </span>
              )}
              <h3 className="text-[15px] font-semibold text-[#0F172A]">{p.name}</h3>
              <div className="mt-3 flex items-baseline gap-1.5">
                <span className="text-[32px] font-semibold tabular-nums tracking-tight text-[#0F172A]">
                  {p.price}
                </span>
                <span className="text-[12px] text-[#64748B]">{p.cadence}</span>
              </div>
              <p className="mt-2 text-[12px] text-[#64748B]">{p.blurb}</p>

              <ul className="mt-5 flex-1 space-y-2.5">
                {p.features.map((f) => (
                  <li
                    key={f}
                    className="flex items-start gap-2 text-[13px] text-[#475569]"
                  >
                    <Check
                      className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#15803D]"
                      strokeWidth={1.5}
                    />
                    {f}
                  </li>
                ))}
              </ul>

              <Link
                href="/dashboard"
                className={cn(
                  p.featured
                    ? btnPrimary
                    : "inline-flex items-center justify-center rounded-full border border-slate-200 bg-white px-6 py-3 text-[14px] font-semibold text-slate-800 transition-all duration-200 hover:-translate-y-0.5 hover:border-slate-300 hover:bg-slate-50",
                  "mt-6 w-full"
                )}
              >
                {p.cta}
              </Link>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ================================================================== */
/* Footer                                                              */
/* ================================================================== */
function Footer() {
  return (
    <footer className="border-t border-white/10 bg-[#0B1220] py-16">
      <div className="mx-auto max-w-6xl px-4">
        <div className="grid gap-8 md:grid-cols-4">
          <div className="md:col-span-2">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white text-[12px] font-bold text-[#0B1220]">
                20
              </span>
              <span className="text-[15px] font-semibold text-white">
                2020 Technologies
              </span>
            </div>
            <p className="mt-3 max-w-xs text-[13px] leading-relaxed text-slate-400">
              Unified HRMS and statutory payroll for modern Indian teams.
            </p>
            <div className="mt-4 space-y-1.5 text-[13px] text-slate-400">
              <a
                href="mailto:Deepak.kumar@2020technologies.in"
                className="flex items-center gap-2 hover:text-white"
              >
                <Mail className="h-3.5 w-3.5 text-slate-500" strokeWidth={1.5} />
                Deepak.kumar@2020technologies.in
              </a>
              <a
                href="tel:+919555970748"
                className="flex items-center gap-2 tabular-nums hover:text-white"
              >
                <Phone className="h-3.5 w-3.5 text-slate-500" strokeWidth={1.5} />
                +91 9555970748
              </a>
            </div>
          </div>

          <div>
            <h4 className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Product
            </h4>
            <ul className="mt-3 space-y-2 text-[13px] text-slate-400">
              {["Payroll", "Attendance", "Leave", "Compliance", "Onboarding"].map(
                (l) => (
                  <li key={l}>
                    <a href="#platform" className="hover:text-white">
                      {l}
                    </a>
                  </li>
                )
              )}
            </ul>
          </div>

          <div>
            <h4 className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Company
            </h4>
            <ul className="mt-3 space-y-2 text-[13px] text-slate-400">
              {["Pricing", "For Enterprises", "Contact"].map((l) => (
                <li key={l}>
                  <a
                    href={l === "Pricing" ? "#pricing" : "#"}
                    className="hover:text-white"
                  >
                    {l}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-3 border-t border-white/10 pt-6 sm:flex-row">
          <p className="text-[12px] text-slate-500">
            © {new Date().getFullYear()} 2020 Technologies. All rights reserved.
          </p>
          <p className="text-[12px] text-slate-500">app.2020technologies.in</p>
        </div>
      </div>
    </footer>
  );
}

/* ================================================================== */
/* Demo booking dialog                                                 */
/* ================================================================== */
function DemoDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
}) {
  const [submitted, setSubmitted] = React.useState(false);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        {submitted ? (
          <div className="flex flex-col items-center py-6 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#F0FDF4]">
              <Check className="h-6 w-6 text-[#15803D]" strokeWidth={1.5} />
            </span>
            <DialogTitle className="mt-3">Demo booked</DialogTitle>
            <DialogDescription className="mt-1">
              Our team will reach out within one business day to schedule your
              live walkthrough.
            </DialogDescription>
            <Button
              className="mt-4 bg-[#F04E37] hover:bg-[#D93D26]"
              onClick={() => {
                setSubmitted(false);
                onOpenChange(false);
              }}
            >
              Done
            </Button>
          </div>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>Book a live demo</DialogTitle>
              <DialogDescription>
                See 2020 Technologies in action with your own data.
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={submit} className="space-y-3">
              <div className="space-y-1.5">
                <Label>Work email</Label>
                <Input type="email" required placeholder="you@company.com" />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>Company name</Label>
                  <Input required placeholder="Acme Pvt. Ltd." />
                </div>
                <div className="space-y-1.5">
                  <Label>Team size</Label>
                  <Select defaultValue="25-100">
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="1-25">1 – 25</SelectItem>
                      <SelectItem value="25-100">25 – 100</SelectItem>
                      <SelectItem value="100-500">100 – 500</SelectItem>
                      <SelectItem value="500+">500+</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => onOpenChange(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  className="bg-[#F04E37] hover:bg-[#D93D26]"
                >
                  Request Demo
                </Button>
              </DialogFooter>
            </form>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
