import { Router } from "express";
import { prisma } from "../lib/prisma";
import { asyncHandler, HttpError } from "../middleware/error";
import { writeAudit, clientIp } from "../lib/audit";
import { sendMail, isSmtpConfigured } from "../lib/mailer";
import { config } from "../config";
import {
  RATES,
  computeSalary,
  computeSalaryFromStructure,
  computeEmployeeDeductions,
  getActiveSalaryStructureComponents,
  daysInMonth,
  isSalaryStale,
} from "../lib/salary";
import type { StructureComponent } from "../lib/salary";
import { z } from "zod";
import { istMonth } from "../lib/ist";

const router = Router();

// ---------------------------- Helpers ----------------------------

// Loss-of-pay days for an employee in a month, derived from attendance.
// An imported MonthlyAttendanceSummary (paid days from a sheet) always wins,
// then we fall back to AttendanceRecord aggregation, and finally default to 0
// so payroll never breaks before attendance has been logged for the month.
async function computeLopDays(
  tenantId: string,
  employeeId: string,
  month: string
): Promise<number> {
  if (!/^\d{4}-\d{2}$/.test(month)) return 0;

  // Imported / HR-synced monthly summary (paid days) takes precedence.
  const summary = await prisma.monthlyAttendanceSummary.findUnique({
    where: { tenantId_employeeId_month: { tenantId, employeeId, month } },
    select: { lopDays: true },
  });
  if (summary) return summary.lopDays;

  const records = await prisma.attendanceRecord.findMany({
    where: { tenantId, employeeId, date: { startsWith: month } },
    select: { status: true },
  });
  if (records.length === 0) return 0;

  let lop = 0;
  for (const r of records) {
    if (r.status === "Absent") lop += 1;
    else if (r.status === "Half Day") lop += 0.5;
  }

  const [y, m] = month.split("-").map(Number);
  const start = new Date(y, m - 1, 1);
  const end = new Date(y, m, 0, 23, 59, 59, 999);
  const leaves = await prisma.leaveRequest.findMany({
    where: {
      tenantId,
      employeeId,
      type: "Loss of Pay",
      status: "Approved",
      from: { lte: end },
      to: { gte: start },
    },
    select: { days: true },
  });
  lop += leaves.reduce((s, l) => s + (l.days || 0), 0);
  return lop;
}

// Build the full payslip payload for an employee (mirrors the frontend shape).
// When the tenant's active structure components are supplied, earnings and
// deductions are derived from them instead of the fixed-Basic fallback.
function buildPayslip(
  employee: any,
  lopDays: number,
  totalDays: number,
  components?: StructureComponent[] | null
) {
  const pfEnabled = employee.pfEnabled !== false;
  const s = components
    ? computeSalaryFromStructure(employee.annualCtc ?? 0, components, pfEnabled)
    : employee.salary ?? computeSalary(employee.annualCtc ?? 0, pfEnabled);

  const paidDays = totalDays - lopDays;
  const ratio =
    totalDays > 0 ? Math.max(0, Math.min(1, paidDays / totalDays)) : 0;

  // Full standard (30-day) monthly figures — shown in EARNINGS on the slip.
  const fullBasic = s.basic ?? 0;
  const fullHra = s.hra ?? 0;
  const fullSpecialAllowance = s.specialAllowance ?? 0;
  const fullConveyance = s.conveyance ?? 0;
  const fullMedicalAllowance = s.medicalAllowance ?? 0;
  const fullOtherAllowance = s.otherAllowance ?? 0;
  const fullGross =
    fullBasic +
    fullHra +
    fullSpecialAllowance +
    fullConveyance +
    fullMedicalAllowance +
    fullOtherAllowance;

  // Earned (prorated) figures — used only to derive deductions & LOP amount.
  const earnedBasic = Math.round(fullBasic * ratio);
  const earnedGross =
    Math.round(fullBasic * ratio) +
    Math.round(fullHra * ratio) +
    Math.round(fullSpecialAllowance * ratio) +
    Math.round(fullConveyance * ratio) +
    Math.round(fullMedicalAllowance * ratio) +
    Math.round(fullOtherAllowance * ratio);

  // LOP deduction = full gross minus earned gross (0 when fully paid).
  const lopDeduction = Math.max(0, fullGross - earnedGross);

  let epf = pfEnabled
    ? Math.round(Math.min(earnedBasic, RATES.pfWageCeiling) * RATES.pfEmployee)
    : 0;
  let esic = 0;
  let pt = 0;
  let tds = 0;
  if (components) {
    const d = computeEmployeeDeductions(earnedGross, earnedBasic, components, pfEnabled);
    epf = d.epf;
    esic = d.esic;
    pt = d.pt;
    tds = d.tds;
  }

  const totalDeductions = epf + esic + pt + tds + lopDeduction;
  const netPay = Math.max(0, Math.round(fullGross - totalDeductions));

  return {
    employeeId: employee.id,
    employeeCode: employee.employeeCode,
    name: `${employee.firstName} ${employee.lastName}`,
    department: employee.department,
    designation: employee.designation,
    dateOfJoining: employee.dateOfJoining,
    pan: employee.pan ?? "",
    uan: employee.uan ?? "",
    esicNumber: employee.esicNumber ?? "",
    bankAccount: employee.accountNumber ?? "",
    ifsc: employee.ifsc ?? "",
    bankName: employee.bankName ?? "",
    paidDays,
    lopDays,
    basic: fullBasic,
    hra: fullHra,
    specialAllowance: fullSpecialAllowance,
    conveyance: fullConveyance,
    medicalAllowance: fullMedicalAllowance,
    otherAllowance: fullOtherAllowance,
    grossEarnings: fullGross,
    epf,
    esic,
    pt,
    tds,
    lopDeduction,
    totalDeductions,
    netPay,
    status: "Generated",
  };
}

// Reshape a persisted Payslip record into the nested frontend shape.
function toPayslipShape(p: any, period?: string, month?: string) {
  return {
    id: p.id,
    employeeId: p.employeeId,
    employeeCode: p.employeeCode,
    name: p.name,
    department: p.department,
    designation: p.designation,
    dateOfJoining: p.dateOfJoining,
    pan: p.pan ?? "",
    uan: p.uan ?? "",
    esicNumber: p.esicNumber ?? "",
    bankAccount: p.bankAccount ?? "",
    ifsc: p.ifsc ?? "",
    bankName: p.bankName ?? "",
    paidDays: p.paidDays,
    lopDays: p.lopDays,
    period: period ?? p.payrollRun?.period,
    month: month ?? p.payrollRun?.month,
    // Full standard (30-day) monthly figures, shown in EARNINGS.
    fullBasic: p.basic,
    fullHra: p.hra,
    fullSpecialAllowance: p.specialAllowance,
    fullGross: p.grossEarnings,
    earnings: {
      basic: p.basic,
      hra: p.hra,
      specialAllowance: p.specialAllowance,
      conveyance: p.conveyance,
      medicalAllowance: p.medicalAllowance,
      otherAllowance: p.otherAllowance,
      grossEarnings: p.grossEarnings,
    },
    deductions: {
      epf: p.epf,
      esic: p.esic,
      pt: p.pt,
      tds: p.tds,
      lop: p.lopDeduction,
      totalDeductions: p.totalDeductions,
    },
    netPay: p.netPay,
    status: p.status,
  };
}

// Resolve the current actor's employee record (self-service payslips).
async function resolveEmployee(tenantId: string, actor: any) {
  if (actor?.id) {
    const byUser = await prisma.employee.findFirst({
      where: { tenantId, userId: actor.id },
    });
    if (byUser) return byUser;
  }
  return prisma.employee.findFirst({ where: { tenantId } });
}

const runSchema = z.object({
  period: z.string().min(1),
  month: z.string().optional(),
  lopOverrides: z.record(z.string(), z.number()).optional(),
});

const MONTH_NUMBERS: Record<string, string> = {
  January: "01",
  February: "02",
  March: "03",
  April: "04",
  May: "05",
  June: "06",
  July: "07",
  August: "08",
  September: "09",
  October: "10",
  November: "11",
  December: "12",
};

// Convert a human-readable period ("November 2026") into a "YYYY-MM" month key.
function periodToMonth(period: string): string {
  const match = period.trim().match(/^([A-Za-z]+)\s+(\d{4})$/);
  if (!match) return "";
  const month = MONTH_NUMBERS[match[1]];
  if (!month) return "";
  return `${match[2]}-${month}`;
}

// Re-derive salaries and compute payslips for every active employee in a month.
// `lopOverrides` lets HR review and override the auto-derived LOP days per
// employee (absentDays + 0.5 * halfDays) before finalizing payslips.
async function computePayslipsForMonth(
  tenantId: string,
  month: string,
  lopOverrides: Record<string, number> = {}
) {
  const components = await getActiveSalaryStructureComponents(tenantId);

  const employees = await prisma.employee.findMany({
    where: { tenantId, status: "Active" },
    include: { salary: true },
  });

  for (const e of employees) {
    const pfEnabled = e.pfEnabled !== false;
    if (components && components.length > 0) {
      const s = computeSalaryFromStructure(e.annualCtc ?? 0, components, pfEnabled);
      await prisma.salary.upsert({
        where: { employeeId: e.id },
        update: s,
        create: { employeeId: e.id, tenantId, ...s },
      });
      e.salary = s as any;
    } else if (isSalaryStale(e.salary, e.annualCtc ?? 0, pfEnabled)) {
      const s = computeSalary(e.annualCtc ?? 0, pfEnabled);
      await prisma.salary.upsert({
        where: { employeeId: e.id },
        update: s,
        create: { employeeId: e.id, tenantId, ...s },
      });
      e.salary = s as any;
    }
  }

  const totalDays = daysInMonth(month);
  const payslips: any[] = [];
  let grossTotal = 0;
  let dedTotal = 0;
  let netTotal = 0;

  for (const e of employees) {
    const autoLopDays = await computeLopDays(tenantId, e.id, month);
    const lopDays =
      lopOverrides[e.id] !== undefined ? Number(lopOverrides[e.id]) : autoLopDays;
    const ps = buildPayslip(e, lopDays, totalDays, components);
    payslips.push(ps);
    grossTotal += ps.grossEarnings;
    dedTotal += ps.totalDeductions;
    netTotal += ps.netPay;
  }

  return { employees, payslips, grossTotal, dedTotal, netTotal };
}

// Upsert the PayrollRun (matched by month) and its payslips in one transaction.
async function persistPayrollRun(params: {
  tenantId: string;
  period: string;
  month: string;
  status: string;
  employeesCount: number;
  payslips: any[];
  grossTotal: number;
  dedTotal: number;
  netTotal: number;
  processedOn?: Date | null;
}) {
  const {
    tenantId,
    period,
    month,
    status,
    employeesCount,
    payslips,
    grossTotal,
    dedTotal,
    netTotal,
    processedOn,
  } = params;

  return prisma.$transaction(async (tx) => {
    const existing = await tx.payrollRun.findFirst({
      where: { tenantId, month },
    });

    const data = {
      period,
      status,
      employees: employeesCount,
      grossPay: grossTotal,
      deductions: dedTotal,
      netPay: netTotal,
      ...(processedOn !== undefined ? { processedOn } : {}),
    };

    let savedRun;
    if (existing) {
      savedRun = await tx.payrollRun.update({
        where: { id: existing.id },
        data,
      });
    } else {
      savedRun = await tx.payrollRun.create({
        data: { tenantId, month, ...data },
      });
    }

    for (const p of payslips) {
      const { employeeId, ...fields } = p;
      await tx.payslip.upsert({
        where: {
          tenantId_payrollRunId_employeeId: {
            tenantId,
            payrollRunId: savedRun.id,
            employeeId,
          },
        },
        update: fields,
        create: {
          tenantId,
          payrollRunId: savedRun.id,
          employeeId,
          ...fields,
        },
      });
    }

    return { run: savedRun, isUpdate: Boolean(existing) };
  });
}

// ---------------------------- Routes ----------------------------

// List payroll runs
router.get(
  "/",
  asyncHandler(async (req, res) => {
    const tenantId = (req as any).tenantId as string;
    const runs = await prisma.payrollRun.findMany({
      where: { tenantId },
      orderBy: { month: "desc" },
    });
    res.json({ data: runs, count: runs.length });
  })
);

// Compute a payroll preview for a month
router.get(
  "/preview",
  asyncHandler(async (req, res) => {
    const tenantId = (req as any).tenantId as string;
    const month = String(req.query.month ?? "2026-11");

    const employees = await prisma.employee.findMany({
      where: { tenantId, status: "Active" },
      include: { salary: true },
    });

    let grossTotal = 0;
    let pfEmployeeTotal = 0;
    const lopBreakdown: any[] = [];

    const totalDays = daysInMonth(month);

    for (const emp of employees) {
      const pfEnabled = emp.pfEnabled !== false;
      const s = emp.salary ?? computeSalary(emp.annualCtc ?? 0, pfEnabled);

      const lopDays = await computeLopDays(tenantId, emp.id, month);
      const paidDays = totalDays - lopDays;
      const ratio =
        totalDays > 0 ? Math.max(0, Math.min(1, paidDays / totalDays)) : 0;

      const gross = Math.round((s.grossMonthly ?? 0) * ratio);
      grossTotal += gross;

      if (pfEnabled) {
        const proratedBasic = Math.round((s.basic ?? 0) * ratio);
        const pfWages = Math.min(proratedBasic, RATES.pfWageCeiling);
        pfEmployeeTotal += Math.round(pfWages * RATES.pfEmployee);
      }

      lopBreakdown.push({
        employeeId: emp.id,
        employeeCode: emp.employeeCode,
        name: `${emp.firstName} ${emp.lastName}`.trim(),
        paidDays,
        lopDays,
      });
    }

    const deductions = pfEmployeeTotal;

    res.json({
      data: {
        month,
        employees: employees.length,
        grossPay: grossTotal,
        deductions: Math.round(deductions),
        netPay: Math.round(grossTotal - deductions),
        lopBreakdown,
        breakdown: {
          pfEmployee: Math.round(pfEmployeeTotal),
          pfEmployer: Math.round(pfEmployeeTotal),
          esicEmployee: 0,
          esicEmployer: 0,
          professionalTax: 0,
        },
      },
    });
  })
);

// Review (and optionally preview override) LOP days for a month before payroll.
router.get(
  "/lop",
  asyncHandler(async (req, res) => {
    const tenantId = (req as any).tenantId as string;
    const month = String(req.query.month ?? istMonth());
    if (!/^\d{4}-\d{2}$/.test(month)) {
      throw new HttpError(400, "Invalid month");
    }

    const employees = await prisma.employee.findMany({
      where: { tenantId, status: "Active" },
      orderBy: { employeeCode: "asc" },
    });

    const rows = [];
    for (const e of employees) {
      const lopDays = await computeLopDays(tenantId, e.id, month);
      rows.push({
        employeeId: e.id,
        employeeCode: e.employeeCode,
        name: `${e.firstName} ${e.lastName}`.trim(),
        department: e.department,
        lopDays,
      });
    }

    res.json({ data: rows, month, count: rows.length });
  })
);

// Self-service: payslips for the currently authenticated employee.
router.get(
  "/mine/payslips",
  asyncHandler(async (req, res) => {
    const tenantId = (req as any).tenantId as string;
    const actor = (req as any).actor;
    const employee = await resolveEmployee(tenantId, actor);
    if (!employee) throw new HttpError(404, "Employee not found");

    const payslips = await prisma.payslip.findMany({
      where: { tenantId, employeeId: employee.id },
      include: { payrollRun: { select: { period: true, month: true } } },
      orderBy: { createdAt: "desc" },
    });
    res.json({ data: payslips.map((p) => toPayslipShape(p)) });
  })
);

// Payslips for a specific employee (People / detail views).
router.get(
  "/employee/:employeeId/payslips",
  asyncHandler(async (req, res) => {
    const tenantId = (req as any).tenantId as string;
    const payslips = await prisma.payslip.findMany({
      where: { tenantId, employeeId: req.params.employeeId },
      include: { payrollRun: { select: { period: true, month: true } } },
      orderBy: { createdAt: "desc" },
    });
    res.json({ data: payslips.map((p) => toPayslipShape(p)) });
  })
);

// Create / simulate a payroll run (kept for preview flows) and persist payslips.
router.post(
  "/",
  asyncHandler(async (req, res) => {
    const tenantId = (req as any).tenantId as string;
    const actor = (req as any).actor;
    const { period, month: monthIn, lopOverrides } = runSchema.parse(req.body);
    const month = monthIn || periodToMonth(period);

    const { employees, payslips, grossTotal, dedTotal, netTotal } =
      await computePayslipsForMonth(tenantId, month, lopOverrides ?? {});

    const run = await persistPayrollRun({
      tenantId,
      period,
      month,
      status: "Processing",
      employeesCount: employees.length,
      payslips,
      grossTotal,
      dedTotal,
      netTotal,
    });

    await writeAudit({
      tenantId,
      actorName: actor.name,
      actorRole: actor.role,
      action: run.isUpdate ? "PAYROLL_UPDATED" : "PAYROLL_SIMULATED",
      entityType: "PayrollRun",
      entityId: run.run.id,
      afterState: { month, status: "Processing", employees: employees.length },
      ipAddress: clientIp(req),
    });

    res.status(201).json({
      data: run.run,
      payslips: payslips.map((p) => toPayslipShape(p, run.run.period, run.run.month)),
    });
  })
);

// Run payroll for a selected period: transition its Draft run to Paid and
// generate payslips for every active employee for that exact period.
router.post(
  "/run",
  asyncHandler(async (req, res) => {
    const tenantId = (req as any).tenantId as string;
    const actor = (req as any).actor;
    const { period, month: monthIn, lopOverrides } = runSchema.parse(req.body);
    const month = monthIn || periodToMonth(period);

    const { employees, payslips, grossTotal, dedTotal, netTotal } =
      await computePayslipsForMonth(tenantId, month, lopOverrides ?? {});

    const run = await persistPayrollRun({
      tenantId,
      period,
      month,
      status: "Paid",
      employeesCount: employees.length,
      payslips,
      grossTotal,
      dedTotal,
      netTotal,
      processedOn: new Date(),
    });

    await writeAudit({
      tenantId,
      actorName: actor.name,
      actorRole: actor.role,
      action: "PAYROLL_DISBURSED",
      entityType: "PayrollRun",
      entityId: run.run.id,
      afterState: { month, status: "Paid", employees: employees.length },
      ipAddress: clientIp(req),
    });

    res.status(201).json({
      data: run.run,
      payslips: payslips.map((p) => toPayslipShape(p, run.run.period, run.run.month)),
    });
  })
);

// Fetch persisted payslips for a payroll run.
router.get(
  "/:id/payslips",
  asyncHandler(async (req, res) => {
    const tenantId = (req as any).tenantId as string;
    const run = await prisma.payrollRun.findFirst({
      where: { id: req.params.id, tenantId },
    });
    if (!run) throw new HttpError(404, "Payroll run not found");

    const payslips = await prisma.payslip.findMany({
      where: { tenantId, payrollRunId: run.id },
      orderBy: { employeeCode: "asc" },
    });

    res.json({
      period: run.period,
      month: run.month,
      employees: payslips.map((p) => toPayslipShape(p, run.period, run.month)),
      count: payslips.length,
    });
  })
);

// Generate (and persist) payslips for a payroll run.
router.post(
  "/:id/payslips/generate",
  asyncHandler(async (req, res) => {
    const tenantId = (req as any).tenantId as string;
    const actor = (req as any).actor;

    const run = await prisma.payrollRun.findFirst({
      where: { id: req.params.id, tenantId },
    });
    if (!run) throw new HttpError(404, "Payroll run not found");

    const components = await getActiveSalaryStructureComponents(tenantId);

    const employees = await prisma.employee.findMany({
      where: { tenantId },
      include: { salary: true },
      orderBy: { employeeCode: "asc" },
    });

    for (const e of employees) {
      const pfEnabled = e.pfEnabled !== false;
      if (components && components.length > 0) {
        const s = computeSalaryFromStructure(e.annualCtc ?? 0, components, pfEnabled);
        await prisma.salary.upsert({
          where: { employeeId: e.id },
          update: s,
          create: { employeeId: e.id, tenantId, ...s },
        });
        e.salary = s as any;
      } else if (isSalaryStale(e.salary, e.annualCtc ?? 0, pfEnabled)) {
        const s = computeSalary(e.annualCtc ?? 0, pfEnabled);
        await prisma.salary.upsert({
          where: { employeeId: e.id },
          update: s,
          create: { employeeId: e.id, tenantId, ...s },
        });
        e.salary = s as any;
      }
    }

    const totalDays = daysInMonth(run.month);
    const payslips: any[] = [];
    for (const e of employees) {
      const lopDays = await computeLopDays(tenantId, e.id, run.month);
      payslips.push(buildPayslip(e, lopDays, totalDays, components));
    }

    await prisma.$transaction(async (tx) => {
      for (const p of payslips) {
        const { employeeId, ...fields } = p;
        await tx.payslip.upsert({
          where: {
            tenantId_payrollRunId_employeeId: {
              tenantId,
              payrollRunId: run.id,
              employeeId,
            },
          },
          update: fields,
          create: { tenantId, payrollRunId: run.id, employeeId, ...fields },
        });
      }
    });

    await writeAudit({
      tenantId,
      actorName: actor.name,
      actorRole: actor.role,
      action: "PAYSLIPS_GENERATED",
      entityType: "PayrollRun",
      entityId: run.id,
      afterState: { period: run.period, count: payslips.length },
      ipAddress: clientIp(req),
    });

    res.json({
      period: run.period,
      month: run.month,
      employees: payslips.map((p) => toPayslipShape(p, run.period, run.month)),
      count: payslips.length,
    });
  })
);

// Record NEFT export audit events (real SMTP email lives in /email-payslips).
router.post(
  "/:id/payslips/notify",
  asyncHandler(async (req, res) => {
    const tenantId = (req as any).tenantId as string;
    const actor = (req as any).actor;
    const { type } = z.object({ type: z.enum(["neft"]) }).parse(req.body);

    const run = await prisma.payrollRun.findFirst({
      where: { id: req.params.id, tenantId },
    });
    if (!run) throw new HttpError(404, "Payroll run not found");

    const count = await prisma.employee.count({ where: { tenantId } });

    await writeAudit({
      tenantId,
      actorName: actor.name,
      actorRole: actor.role,
      action: "PAYSLIPS_NEFT_EXPORTED",
      entityType: "PayrollRun",
      entityId: run.id,
      afterState: { period: run.period, count },
      ipAddress: clientIp(req),
    });

    res.json({ ok: true, count });
  })
);

const emailPayslipsSchema = z.object({
  period: z.string().optional(),
  items: z
    .array(
      z.object({
        employeeId: z.string().min(1),
        employeeCode: z.string().optional(),
        name: z.string().optional(),
        pdfBase64: z.string().min(1),
        fileName: z.string().optional(),
      })
    )
    .min(1),
});

// Email generated payslip PDFs to employees via SMTP (nodemailer).
router.post(
  "/email-payslips",
  asyncHandler(async (req, res) => {
    const tenantId = (req as any).tenantId as string;
    const actor = (req as any).actor;
    const { period, items } = emailPayslipsSchema.parse(req.body);

    if (!isSmtpConfigured()) {
      throw new HttpError(
        400,
        "SMTP not configured: set real 16-digit Gmail App Password in SMTP_PASS"
      );
    }

    const periodLabel = period || "this month";
    const subject = `Your payslip for ${periodLabel}`;

    let sentCount = 0;
    const errors: { email: string; reason: string }[] = [];

    for (const item of items) {
      const employee = await prisma.employee.findFirst({
        where: { id: item.employeeId, tenantId },
        select: { email: true, firstName: true, lastName: true },
      });

      const to = employee?.email;
      if (!to) {
        errors.push({ email: "", reason: "Employee email not found" });
        continue;
      }

      const name =
        item.name ||
        (employee ? `${employee.firstName} ${employee.lastName}`.trim() : "Employee");

      try {
        const fileName =
          item.fileName ||
          `Payslip_${item.employeeCode || item.employeeId}_${periodLabel.replace(/\s+/g, "_")}.pdf`;

        await sendMail({
          to,
          subject,
          html: `<p>Dear ${name},</p><p>Please find your payslip for ${periodLabel} attached.</p><p>— ${config.smtp.fromName}</p>`,
          attachments: [
            { filename: fileName, content: item.pdfBase64, encoding: "base64" },
          ],
        });

        sentCount += 1;
      } catch (e: any) {
        errors.push({ email: to, reason: e?.message ?? "Failed to send email" });
      }
    }

    if (sentCount > 0) {
      await writeAudit({
        tenantId,
        actorName: actor.name,
        actorRole: actor.role,
        action: "PAYSLIPS_EMAILED",
        entityType: "PayrollRun",
        afterState: { period, sentCount, failedCount: errors.length },
        ipAddress: clientIp(req),
      });
    }

    res.json({ sentCount, failedCount: errors.length, errors });
  })
);

const backdatedPayslipSchema = z.object({
  employeeId: z.string().optional().nullable(),
  employeeCode: z.string().default(""),
  name: z.string().min(1, "Employee name is required"),
  designation: z.string().default(""),
  department: z.string().default(""),
  dateOfJoining: z.string().optional().nullable(),
  pan: z.string().optional().nullable(),
  uan: z.string().optional().nullable(),
  esicNumber: z.string().optional().nullable(),
  bankAccount: z.string().optional().nullable(),
  ifsc: z.string().optional().nullable(),
  bankName: z.string().optional().nullable(),
  month: z.string().regex(/^\d{4}-\d{2}$/, "Invalid month"),
  paymentDate: z.string().optional().nullable(),
  totalDays: z.coerce.number().int().positive(),
  paidDays: z.coerce.number().min(0),
  lopDays: z.coerce.number().min(0),
  basic: z.coerce.number().min(0),
  hra: z.coerce.number().min(0),
  specialAllowance: z.coerce.number().min(0),
  bonus: z.coerce.number().min(0).default(0),
  medicalAllowance: z.coerce.number().min(0).default(0),
  epf: z.coerce.number().min(0).default(0),
  employerPf: z.coerce.number().min(0).default(0),
  esic: z.coerce.number().min(0).default(0),
  pt: z.coerce.number().min(0).default(0),
  tds: z.coerce.number().min(0).default(0),
  lopDeduction: z.coerce.number().min(0).default(0),
  otherDeductions: z.coerce.number().min(0).default(0),
});

// Save a backdated payslip without touching the active payroll run. Supports
// manual / ex-employee entry (employeeId is optional) and tags the record
// with `isBackdated` + the backdated month and payment date for the PDF.
router.post(
  "/backdated-payslip",
  asyncHandler(async (req, res) => {
    const tenantId = (req as any).tenantId as string;
    const actor = (req as any).actor;
    const d = backdatedPayslipSchema.parse(req.body);

    const grossEarnings = Math.round(
      d.basic + d.hra + d.specialAllowance + d.bonus + d.medicalAllowance
    );
    const totalDeductions = Math.round(
      d.epf + d.esic + d.pt + d.tds + d.lopDeduction + d.otherDeductions
    );
    const netPay = Math.max(0, grossEarnings - totalDeductions);

    const toDate = (v: string | null | undefined): Date | null => {
      if (!v) return null;
      const dt = new Date(v);
      return isNaN(dt.getTime()) ? null : dt;
    };

    const record = await prisma.payslip.create({
      data: {
        tenantId,
        payrollRunId: null,
        employeeId: d.employeeId ?? null,
        employeeCode: d.employeeCode || "—",
        name: d.name,
        department: d.department || "—",
        designation: d.designation || "—",
        dateOfJoining: toDate(d.dateOfJoining),
        pan: d.pan || null,
        uan: d.uan || null,
        esicNumber: d.esicNumber || null,
        bankAccount: d.bankAccount || null,
        ifsc: d.ifsc || null,
        bankName: d.bankName || null,
        paidDays: d.paidDays,
        lopDays: d.lopDays,
        basic: d.basic,
        hra: d.hra,
        specialAllowance: d.specialAllowance,
        conveyance: 0,
        medicalAllowance: d.medicalAllowance,
        otherAllowance: 0,
        bonus: d.bonus,
        grossEarnings,
        epf: d.epf,
        employerPf: d.employerPf,
        esic: d.esic,
        pt: d.pt,
        tds: d.tds,
        lopDeduction: d.lopDeduction,
        otherDeductions: d.otherDeductions,
        totalDeductions,
        netPay,
        status: "Generated",
        isBackdated: true,
        month: d.month,
        paymentDate: toDate(d.paymentDate),
      },
    });

    await writeAudit({
      tenantId,
      actorName: actor.name,
      actorRole: actor.role,
      action: "PAYSLIP_BACKDATED",
      entityType: "Payslip",
      entityId: record.id,
      afterState: {
        employeeCode: record.employeeCode,
        name: record.name,
        month: record.month,
        paymentDate: record.paymentDate,
        netPay: record.netPay,
      },
      ipAddress: clientIp(req),
    });

    res.status(201).json({ ok: true, data: record });
  })
);

// Approve / lock / disburse a payroll run
router.patch(
  "/:id/status",
  asyncHandler(async (req, res) => {
    const tenantId = (req as any).tenantId as string;
    const actor = (req as any).actor;
    const { status } = z.object({ status: z.string() }).parse(req.body);

    const allowed = ["Draft", "Processing", "Approved", "Paid", "Completed"];
    if (!allowed.includes(status)) throw new HttpError(400, "Invalid status");

    const existing = await prisma.payrollRun.findFirst({
      where: { id: req.params.id, tenantId },
    });
    if (!existing) throw new HttpError(404, "Payroll run not found");

    const updated = await prisma.payrollRun.update({
      where: { id: existing.id },
      data: {
        status,
        processedOn: status === "Paid" ? new Date() : existing.processedOn,
      },
    });

    const actionMap: Record<string, string> = {
      Draft: "PAYROLL_LOCKED",
      Processing: "PAYROLL_LOCKED",
      Approved: "PAYROLL_APPROVED",
      Paid: "PAYROLL_DISBURSED",
      Completed: "PAYROLL_COMPLETED",
    };

    await writeAudit({
      tenantId,
      actorName: actor.name,
      actorRole: actor.role,
      action: actionMap[status] ?? "PAYROLL_UPDATED",
      entityType: "PayrollRun",
      entityId: updated.id,
      beforeState: { status: existing.status },
      afterState: { status, processedOn: updated.processedOn },
      ipAddress: clientIp(req),
    });

    res.json({ ok: true, data: updated });
  })
);

export default router;
