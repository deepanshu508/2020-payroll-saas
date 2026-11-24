import { Router } from "express";
import { prisma } from "../lib/prisma";
import { asyncHandler, HttpError } from "../middleware/error";
import { writeAudit, clientIp } from "../lib/audit";
import { z } from "zod";

const router = Router();

// Statutory rates
const RATES = {
  pfEmployee: 0.12,
  pfEmployer: 0.12,
  pfWageCeiling: 15000,
  esicEmployee: 0.0075,
  esicEmployer: 0.0325,
  esicWageCeiling: 21000,
};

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
    let pfEmployerTotal = 0;
    let esicEmployeeTotal = 0;
    let esicEmployerTotal = 0;

    for (const emp of employees) {
      const s = emp.salary;
      if (!s) continue;

      const gross = s.grossMonthly;
      grossTotal += gross;

      const pfWages = Math.min(s.basic, RATES.pfWageCeiling);
      pfEmployeeTotal += pfWages * RATES.pfEmployee;
      pfEmployerTotal += pfWages * RATES.pfEmployer;

      if (gross <= RATES.esicWageCeiling) {
        esicEmployeeTotal += gross * RATES.esicEmployee;
        esicEmployerTotal += gross * RATES.esicEmployer;
      }
    }

    const deductions =
      pfEmployeeTotal + esicEmployeeTotal + employees.length * 200; // PT flat slab

    res.json({
      data: {
        month,
        employees: employees.length,
        grossPay: grossTotal,
        deductions: Math.round(deductions),
        netPay: Math.round(grossTotal - deductions),
        breakdown: {
          pfEmployee: Math.round(pfEmployeeTotal),
          pfEmployer: Math.round(pfEmployerTotal),
          esicEmployee: Math.round(esicEmployeeTotal),
          esicEmployer: Math.round(esicEmployerTotal),
          professionalTax: employees.length * 200,
        },
      },
    });
  })
);

const runSchema = z.object({
  period: z.string().min(1),
  month: z.string().min(1),
});

// Create / simulate a payroll run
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
    const gross = employees.reduce(
      (s, e) => s + (e.salary?.grossMonthly ?? 0),
      0
    );
    const deductions =
      employees.length * 200 +
      employees.reduce((s, e) => {
        const basic = e.salary?.basic ?? 0;
        return s + Math.min(basic, RATES.pfWageCeiling) * RATES.pfEmployee;
      }, 0);

    const run = await prisma.payrollRun.create({
      data: {
        tenantId,
        period,
        month,
        status: "Processing",
        employees: employees.length,
        grossPay: gross,
        deductions: Math.round(deductions),
        netPay: Math.round(gross - deductions),
      },
    });

    await writeAudit({
      tenantId,
      actorName: actor.name,
      actorRole: actor.role,
      action: "PAYROLL_SIMULATED",
      entityType: "PayrollRun",
      entityId: run.id,
      afterState: { month, status: "Processing" },
      ipAddress: clientIp(req),
    });

    res.status(201).json({ data: run });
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

// ---------------------------- Payslips ----------------------------

function daysInMonth(month: string) {
  const [y, m] = month.split("-").map(Number);
  return new Date(y, m, 0).getDate();
}

function estimateMonthlyTds(annualCtc: number) {
  const standardDeduction = 50000;
  const sec80C = Math.min(150000, annualCtc * 0.05);
  const taxable = Math.max(0, annualCtc - standardDeduction - sec80C);
  let tax = 0;
  if (taxable > 250000) tax += Math.min(taxable - 250000, 250000) * 0.05;
  if (taxable > 500000) tax += Math.min(taxable - 500000, 500000) * 0.2;
  if (taxable > 1000000) tax += (taxable - 1000000) * 0.3;
  return Math.round(tax / 12);
}

function buildPayslips(run: any, employees: any[]) {
  return employees.map((e) => {
    const s = e.salary ?? {};
    const basic = s.basic ?? 0;
    const hra = s.hra ?? 0;
    const specialAllowance = s.specialAllowance ?? 0;
    const conveyance = s.conveyance ?? 0;
    const medicalAllowance = s.medicalAllowance ?? 0;
    const otherAllowance = s.otherAllowance ?? 0;
    const grossEarnings = s.grossMonthly ?? basic + hra + specialAllowance + conveyance + medicalAllowance + otherAllowance;

    const epf = Math.round(Math.min(basic, 15000) * 0.12);
    const esic = grossEarnings <= 21000 ? Math.round(grossEarnings * 0.0075) : 0;
    const pt = 200;
    const tds = estimateMonthlyTds(s.annualCTC ?? grossEarnings * 12);
    const lop = 0;
    const totalDeductions = epf + esic + pt + tds + lop;
    const netPay = Math.round(grossEarnings - totalDeductions);

    return {
      employeeId: e.id,
      employeeCode: e.employeeCode,
      name: `${e.firstName} ${e.lastName}`,
      department: e.department,
      designation: e.designation,
      dateOfJoining: e.dateOfJoining,
      pan: e.pan ?? "",
      uan: e.uan ?? "",
      esicNumber: e.esicNumber ?? "",
      bankAccount: e.accountNumber ?? "",
      ifsc: e.ifsc ?? "",
      bankName: e.bankName ?? "",
      paidDays: daysInMonth(run.month),
      lopDays: 0,
      earnings: {
        basic,
        hra,
        specialAllowance,
        conveyance,
        medicalAllowance,
        otherAllowance,
        grossEarnings,
      },
      deductions: { epf, esic, pt, tds, lop, totalDeductions },
      netPay,
      status: "Generated",
    };
  });
}

// Generate payslips for a payroll run (and log the audit event).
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

    const payslips = buildPayslips(run, employees);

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
      employees: payslips,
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

export default router;
