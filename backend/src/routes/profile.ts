import { Router } from "express";
import { prisma } from "../lib/prisma";
import { asyncHandler, HttpError } from "../middleware/error";
import { writeAudit, clientIp } from "../lib/audit";
import { z } from "zod";

const router = Router();

const bankDetailsSchema = z.object({
  bankName: z.string().trim().optional().default(""),
  accountNumber: z.string().trim().optional().default(""),
  ifsc: z.string().trim().optional().default(""),
  accountHolder: z.string().trim().optional().default(""),
});

const profileSchema = z.object({
  firstName: z.string().trim().optional(),
  lastName: z.string().trim().optional(),
  email: z.string().trim().email("Invalid email").optional(),
  phone: z.string().trim().optional(),
  pan: z.string().trim().optional(),
  uan: z.string().trim().optional(),
  pfNumber: z.string().trim().optional(),
  bankDetails: bankDetailsSchema.optional(),
});

// Resolve the current user (and their linked employee) from the JWT actor,
// with graceful fallbacks for the soft-auth demo flow.
async function resolveUser(tenantId: string, actor: any) {
  if (actor?.id) {
    const byId = await prisma.user.findFirst({
      where: { id: actor.id, tenantId },
      include: { employee: true },
    });
    if (byId) return byId;
  }

  if (actor?.name) {
    const byName = await prisma.user.findFirst({
      where: { tenantId, name: actor.name },
      include: { employee: true },
    });
    if (byName) return byName;
  }

  return prisma.user.findFirst({
    where: { tenantId },
    include: { employee: true },
    orderBy: { createdAt: "asc" },
  });
}

function toPayslipShape(p: any) {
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
    period: p.payrollRun?.period,
    month: p.payrollRun?.month,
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

function toProfileShape(user: any) {
  const emp = user.employee;
  const firstName = emp?.firstName ?? user.firstName ?? user.name?.split(" ")[0] ?? "";
  const lastName = emp?.lastName ?? user.lastName ?? user.name?.split(" ").slice(1).join(" ") ?? "";
  return {
    id: user.id,
    firstName,
    lastName,
    email: emp?.email ?? user.email,
    phone: emp?.phone ?? user.phone ?? "",
    role: user.role,
    employeeId: emp?.employeeCode ?? "",
    employeeCode: emp?.employeeCode ?? "",
    pan: emp?.pan ?? "",
    uan: emp?.uan ?? "",
    pfNumber: emp?.pfNumber ?? "",
    bank: {
      bankName: emp?.bankName ?? "",
      accountNumber: emp?.accountNumber ?? "",
      ifsc: emp?.ifsc ?? "",
      accountHolder: emp?.accountHolder ?? "",
    },
  };
}

// GET /api/profile — current user's profile + their generated payslips.
router.get(
  "/",
  asyncHandler(async (req, res) => {
    const tenantId = (req as any).tenantId as string;
    const actor = (req as any).actor;

    const user = await resolveUser(tenantId, actor);
    if (!user) throw new HttpError(404, "User not found");

    const profile = toProfileShape(user);

    let payslips: any[] = [];
    const employeeId = user.employee?.id;
    if (employeeId) {
      const records = await prisma.payslip.findMany({
        where: { tenantId, employeeId },
        include: { payrollRun: { select: { period: true, month: true } } },
        orderBy: { createdAt: "desc" },
      });
      payslips = records.map(toPayslipShape);
    }

    res.json({ data: { ...profile, payslips } });
  })
);

// PUT /api/profile — persist personal, statutory and bank details.
router.put(
  "/",
  asyncHandler(async (req, res) => {
    const tenantId = (req as any).tenantId as string;
    const actor = (req as any).actor;
    const data = profileSchema.parse(req.body);

    const user = await resolveUser(tenantId, actor);
    if (!user) throw new HttpError(404, "User not found");

    const firstName = data.firstName ?? user.employee?.firstName ?? user.firstName ?? user.name.split(" ")[0] ?? "";
    const lastName = data.lastName ?? user.employee?.lastName ?? user.lastName ?? user.name.split(" ").slice(1).join(" ") ?? "";
    const email = data.email ?? user.employee?.email ?? user.email;
    const phone = data.phone ?? user.employee?.phone ?? user.phone ?? "";

    const updated = await prisma.$transaction(async (tx) => {
      const updatedUser = await tx.user.update({
        where: { id: user.id },
        data: {
          firstName,
          lastName,
          name: `${firstName} ${lastName}`.trim(),
          email,
          phone,
        },
      });

      let updatedEmployee = user.employee;
      if (updatedEmployee) {
        updatedEmployee = await tx.employee.update({
          where: { id: updatedEmployee.id },
          data: {
            firstName,
            lastName,
            email,
            phone,
            pan: data.pan ?? updatedEmployee.pan,
            uan: data.uan ?? updatedEmployee.uan,
            pfNumber: data.pfNumber ?? updatedEmployee.pfNumber,
            bankName: data.bankDetails?.bankName ?? updatedEmployee.bankName,
            accountNumber:
              data.bankDetails?.accountNumber ?? updatedEmployee.accountNumber,
            ifsc: data.bankDetails?.ifsc ?? updatedEmployee.ifsc,
            accountHolder:
              data.bankDetails?.accountHolder ?? updatedEmployee.accountHolder,
          },
        });
      }

      return { updatedUser, updatedEmployee };
    });

    const profile = toProfileShape({
      ...updated.updatedUser,
      employee: updated.updatedEmployee,
    });

    await writeAudit({
      tenantId,
      actorName: updated.updatedUser.name,
      actorRole: updated.updatedUser.role,
      action: "PROFILE_UPDATED",
      entityType: "User",
      entityId: updated.updatedUser.id,
      afterState: {
        name: updated.updatedUser.name,
        email: updated.updatedUser.email,
      },
      ipAddress: clientIp(req),
    });

    let payslips: any[] = [];
    if (updated.updatedEmployee) {
      const records = await prisma.payslip.findMany({
        where: { tenantId, employeeId: updated.updatedEmployee.id },
        include: { payrollRun: { select: { period: true, month: true } } },
        orderBy: { createdAt: "desc" },
      });
      payslips = records.map(toPayslipShape);
    }

    res.json({ ok: true, data: { ...profile, payslips } });
  })
);

export default router;
