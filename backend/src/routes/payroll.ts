import { Router } from "express";
import { prisma } from "../lib/prisma";
import { asyncHandler, HttpError } from "../middleware/error";
import { writeAudit, clientIp } from "../lib/audit";
import {
  RATES,
  computeSalary,
  estimateMonthlyTds,
  daysInMonth,
} from "../lib/salary";
import { z } from "zod";

const router = Router();

// ---------------------------- Helpers ----------------------------

// Loss-of-pay days for an employee in a month, derived from attendance.
// When there are no attendance records at all we default to full pay (LOP 0).
async function computeLopDays(
  tenantId: string,
  employeeId: string,
  month: string
): Promise<number> {
  const [y, m] = month.split("-").map(Number);
  if (!y || !m) return 0;
  const start = new Date(y, m - 1, 1);
  const end = new Date(y, m, 0, 23, 59, 59, 999);

  const records = await prisma.attendance.findMany({
    where: { tenantId, employeeId, date: { gte: start, lte: end } },
    select: { status: true },
  });
  if (records.length === 0) return 0;

  let lop = 0;
  for (const r of records) {
    if (r.status === "Loss of Pay" || r.status === "Absent") lop += 1;
    else if (r.status === "Half Day") lop += 0.5;
  }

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
function buildPayslip(
  employee: any,
  lopDays: number,
  totalDays: number
) {
  const s = employee.salary ?? computeSalary(employee.annualCtc ?? 0);
  const basic = s.basic ?? 0;
  const hra = s.hra ?? 0;
  const specialAllowance = s.specialAllowance ?? 0;
  const conveyance = s.conveyance ?? 0;
  const medicalAllowance = s.medicalAllowance ?? 0;
  const otherAllowance = s.otherAllowance ?? 0;
  const grossEarnings =
    s.grossMonthly ??
    basic + hra + specialAllowance + conveyance + medicalAllowance + otherAllowance;

  const epf = Math.round(Math.min(basic, RATES.pfWageCeiling) * RATES.pfEmployee);
  const esic =
    grossEarnings <= RATES.esicWageCeiling
      ? Math.round(grossEarnings * RATES.esicEmployee)
      : 0;
  const pt = RATES.professionalTax;
  const tds = estimateMonthlyTds(s.annualCTC ?? grossEarnings * 12);
  const paidDays = totalDays - lopDays;
  const lopDeduction =
    totalDays > 0 ? Math.round((grossEarnings * lopDays) / totalDays) : 0;
  const totalDeductions = epf + esic + pt + tds + lopDeduction;
  const netPay = Math.round(grossEarnings - totalDeductions);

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
    basic,
    hra,
    specialAllowance,
    conveyance,
    medicalAllowance,
    otherAllowance,
    grossEarnings,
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
  month: z.string().min(1),
});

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
    let esicEmployeeTotal = 0;

    for (const emp of employees) {
      const s = emp.salary ?? computeSalary(emp.annualCtc ?? 0);
      const gross = s.grossMonthly;
      grossTotal += gross;

      const pfWages = Math.min(s.basic, RATES.pfWageCeiling);
      pfEmployeeTotal += pfWages * RATES.pfEmployee;

      if (gross <= RATES.esicWageCeiling) {
        esicEmployeeTotal += gross * RATES.esicEmployee;
      }
    }

    const deductions =
      pfEmployeeTotal + esicEmployeeTotal + employees.length * RATES.professionalTax;

    res.json({
      data: {
        month,
        employees: employees.length,
        grossPay: grossTotal,
        deductions: Math.round(deductions),
        netPay: Math.round(grossTotal - deductions),
        breakdown: {
          pfEmployee: Math.round(pfEmployeeTotal),
          pfEmployer: Math.round(pfEmployeeTotal),
          esicEmployee: Math.round(esicEmployeeTotal),
          esicEmployer: Math.round(esicEmployeeTotal * (RATES.esicEmployer / RATES.esicEmployee)),
          professionalTax: employees.length * RATES.professionalTax,
        },
      },
    });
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

// Create / simulate (or re-run) a payroll run and persist payslips.
router.post(
  "/",
  asyncHandler(async (req, res) => {
    const tenantId = (req as any).tenantId as string;
    const actor = (req as any).actor;
    const { period, month } = runSchema.parse(req.body);

    const employees = await prisma.employee.findMany({
      where: { tenantId, status: "Active" },
      include: { salary: true },
    });

    // Auto-create any missing Salary records so nobody is skipped.
    for (const e of employees) {
      if (!e.salary) {
        const s = computeSalary(e.annualCtc ?? 0);
        await prisma.salary.create({
          data: { employeeId: e.id, tenantId, ...s },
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
      const lopDays = await computeLopDays(tenantId, e.id, month);
      const ps = buildPayslip(e, lopDays, totalDays);
      payslips.push(ps);
      grossTotal += ps.grossEarnings;
      dedTotal += ps.totalDeductions;
      netTotal += ps.netPay;
    }

    const run = await prisma.$transaction(async (tx) => {
      const existing = await tx.payrollRun.findFirst({
        where: { tenantId, month },
      });
      let savedRun;
      if (existing) {
        savedRun = await tx.payrollRun.update({
          where: { id: existing.id },
          data: {
            period,
            status: "Processing",
            employees: employees.length,
            grossPay: grossTotal,
            deductions: dedTotal,
            netPay: netTotal,
          },
        });
      } else {
        savedRun = await tx.payrollRun.create({
          data: {
            tenantId,
            period,
            month,
            status: "Processing",
            employees: employees.length,
            grossPay: grossTotal,
            deductions: dedTotal,
            netPay: netTotal,
          },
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

    const employees = await prisma.employee.findMany({
      where: { tenantId },
      include: { salary: true },
      orderBy: { employeeCode: "asc" },
    });

    for (const e of employees) {
      if (!e.salary) {
        const s = computeSalary(e.annualCtc ?? 0);
        await prisma.salary.create({ data: { employeeId: e.id, tenantId, ...s } });
        e.salary = s as any;
      }
    }

    const totalDays = daysInMonth(run.month);
    const payslips: any[] = [];
    for (const e of employees) {
      const lopDays = await computeLopDays(tenantId, e.id, run.month);
      payslips.push(buildPayslip(e, lopDays, totalDays));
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

// Record email dispatch / NEFT export audit events.
router.post(
  "/:id/payslips/notify",
  asyncHandler(async (req, res) => {
    const tenantId = (req as any).tenantId as string;
    const actor = (req as any).actor;
    const { type } = z
      .object({ type: z.enum(["email", "neft"]) })
      .parse(req.body);

    const run = await prisma.payrollRun.findFirst({
      where: { id: req.params.id, tenantId },
    });
    if (!run) throw new HttpError(404, "Payroll run not found");

    const count = await prisma.employee.count({ where: { tenantId } });
    const action = type === "email" ? "PAYSLIPS_EMAILED" : "PAYSLIPS_NEFT_EXPORTED";

    await writeAudit({
      tenantId,
      actorName: actor.name,
      actorRole: actor.role,
      action,
      entityType: "PayrollRun",
      entityId: run.id,
      afterState: { period: run.period, count },
      ipAddress: clientIp(req),
    });

    res.json({ ok: true, count });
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
