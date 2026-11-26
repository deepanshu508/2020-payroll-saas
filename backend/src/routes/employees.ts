import { Router } from "express";
import { prisma } from "../lib/prisma";
import { asyncHandler, HttpError } from "../middleware/error";
import { writeAudit, clientIp } from "../lib/audit";
import { z } from "zod";

const router = Router();

// ---------------------------- Helpers ----------------------------

function splitName(fullName: string): { firstName: string; lastName: string } {
  const parts = fullName.trim().split(/\s+/);
  if (parts.length === 0) return { firstName: "", lastName: "" };
  return { firstName: parts[0], lastName: parts.slice(1).join(" ") };
}

// Derive a default CTC salary structure (Basic 45%, HRA 40% of basic, etc.)
function salaryFromCtc(ctc: number) {
  const gross = Math.round(ctc / 12.5);
  const basic = Math.round(gross * 0.45);
  const hra = Math.round(basic * 0.4);
  const special = Math.max(0, gross - basic - hra - 1600 - 1250);
  return {
    basic,
    hra,
    specialAllowance: special,
    conveyance: 1600,
    medicalAllowance: 1250,
    otherAllowance: 0,
    grossMonthly: gross,
    employerPf: Math.round(Math.min(basic, 15000) * 0.12),
    employerEsic: gross <= 21000 ? Math.round(gross * 0.0325) : 0,
    annualCTC: ctc,
  };
}

// Revised CTC structure used for salary revisions: Basic = 50% of CTC,
// HRA = 40% of Basic, Special Allowance balances the gross, plus PF/ESIC.
function salaryFromCtcRevision(ctc: number) {
  const gross = Math.round(ctc / 12.5);
  const basic = Math.round((ctc * 0.5) / 12);
  const hra = Math.round(basic * 0.4);
  const special = Math.max(0, gross - basic - hra - 1600 - 1250);
  return {
    basic,
    hra,
    specialAllowance: special,
    conveyance: 1600,
    medicalAllowance: 1250,
    otherAllowance: 0,
    grossMonthly: gross,
    employerPf: Math.round(Math.min(basic, 15000) * 0.12),
    employerEsic: gross <= 21000 ? Math.round(gross * 0.0325) : 0,
    annualCTC: ctc,
  };
}

// Auto-generate the next employee code (e.g. 2020-0220) for a tenant.
async function codeInfo(tenantId: string) {
  const existing = await prisma.employee.findMany({
    where: { tenantId },
    select: { employeeCode: true },
  });
  const first = existing[0]?.employeeCode ?? "2020-0000";
  const prefix = first.replace(/\d+$/, "") || "2020-";
  let max = 0;
  for (const e of existing) {
    const m = e.employeeCode.match(/(\d+)$/);
    if (m) max = Math.max(max, parseInt(m[1], 10));
  }
  return { prefix, max };
}

// Shared onboarding payload schema (single + bulk rows).
const onboardingSchema = z.object({
  fullName: z.string().min(1, "Full name is required"),
  email: z.string().email("Invalid email"),
  phone: z.string().optional().default(""),
  department: z.string().min(1, "Department is required"),
  designation: z.string().min(1, "Designation is required"),
  annualCtc: z.coerce.number().positive("CTC must be positive"),
  joiningDate: z.string().min(1, "Joining date is required"),
  location: z.string().optional().default("Gurugram"),
  pan: z.string().min(1, "PAN is required"),
  uan: z.string().min(1, "UAN is required"),
  esicNumber: z.string().optional(),
  bankAccount: z.string().optional(),
  ifsc: z.string().optional(),
  bankName: z.string().optional(),
  gender: z.string().optional().default("Not specified"),
});

// Partial update payload for the PATCH /api/employees/:id endpoint.
const updateSchema = z.object({
  firstName: z.string().min(1).optional(),
  lastName: z.string().optional(),
  name: z.string().optional(),
  email: z.string().email("Invalid email").optional(),
  phone: z.string().optional(),
  department: z.string().optional(),
  designation: z.string().optional(),
  joiningDate: z.string().optional(),
  status: z.string().optional(),
  bankAccount: z.string().optional(),
  ifsc: z.string().optional(),
  pan: z.string().optional(),
  uan: z.string().optional(),
  ctc: z.coerce.number().positive("CTC must be positive").optional(),
});

// ---------------------------- Routes ----------------------------

// List employees (with optional department / status / search filters)
router.get(
  "/",
  asyncHandler(async (req, res) => {
    const tenantId = (req as any).tenantId as string;
    const { department, status, search } = req.query;

    const employees = await prisma.employee.findMany({
      where: {
        tenantId,
        ...(department ? { department: String(department) } : {}),
        ...(status ? { status: String(status) } : {}),
        ...(search
          ? {
              OR: [
                { firstName: { contains: String(search) } },
                { lastName: { contains: String(search) } },
                { email: { contains: String(search) } },
                { employeeCode: { contains: String(search) } },
              ],
            }
          : {}),
      },
      include: { salary: true },
      orderBy: { employeeCode: "asc" },
    });

    res.json({ data: employees, count: employees.length });
  })
);

// Bulk onboard many employees (from Excel/CSV) in a single transaction.
router.post(
  "/bulk",
  asyncHandler(async (req, res) => {
    const tenantId = (req as any).tenantId as string;
    const actor = (req as any).actor;

    const { employees } = z
      .object({ employees: z.array(onboardingSchema).min(1) })
      .parse(req.body);

    const created = await prisma.$transaction(async (tx) => {
      const info = await codeInfo(tenantId);
      let seq = info.max;
      const out: any[] = [];

      for (const row of employees) {
        seq += 1;
        const { firstName, lastName } = splitName(row.fullName);
        const salary = salaryFromCtc(row.annualCtc);

        const employee = await tx.employee.create({
          data: {
            tenantId,
            employeeCode: `${info.prefix}${String(seq).padStart(4, "0")}`,
            firstName,
            lastName,
            email: row.email,
            phone: row.phone,
            department: row.department,
            designation: row.designation,
            location: row.location,
            employmentType: "Full-time",
            status: "Active",
            dateOfJoining: new Date(row.joiningDate),
            dateOfBirth: new Date("1995-01-01"),
            gender: row.gender,
            pan: row.pan,
            uan: row.uan,
            esicNumber: row.esicNumber ?? null,
            pfNumber: null,
            bankName: row.bankName ?? null,
            accountNumber: row.bankAccount ?? null,
            ifsc: row.ifsc ?? null,
            accountHolder: row.fullName,
          },
        });

        await tx.salary.create({
          data: { employeeId: employee.id, tenantId, ...salary },
        });

        out.push(employee);
      }

      return out;
    });

    await writeAudit({
      tenantId,
      actorName: actor.name,
      actorRole: actor.role,
      action: "EMPLOYEES_BULK_ONBOARDED",
      entityType: "Employee",
      entityId: created.map((e) => e.id).join(","),
      afterState: { importedCount: created.length },
      ipAddress: clientIp(req),
    });

    res.status(201).json({ importedCount: created.length, employees: created });
  })
);

// Create a single employee (auto code + default salary + audit)
router.post(
  "/",
  asyncHandler(async (req, res) => {
    const tenantId = (req as any).tenantId as string;
    const actor = (req as any).actor;
    const data = onboardingSchema.parse(req.body);

    const { prefix, max } = await codeInfo(tenantId);
    const { firstName, lastName } = splitName(data.fullName);
    const salary = salaryFromCtc(data.annualCtc);

    const employee = await prisma.employee.create({
      data: {
        tenantId,
        employeeCode: `${prefix}${String(max + 1).padStart(4, "0")}`,
        firstName,
        lastName,
        email: data.email,
        phone: data.phone,
        department: data.department,
        designation: data.designation,
        location: data.location,
        employmentType: "Full-time",
        status: "Active",
        dateOfJoining: new Date(data.joiningDate),
        dateOfBirth: new Date("1995-01-01"),
        gender: data.gender,
        pan: data.pan,
        uan: data.uan,
        esicNumber: data.esicNumber ?? null,
        bankName: data.bankName ?? null,
        accountNumber: data.bankAccount ?? null,
        ifsc: data.ifsc ?? null,
        accountHolder: data.fullName,
      },
    });

    await prisma.salary.create({
      data: { employeeId: employee.id, tenantId, ...salary },
    });

    await writeAudit({
      tenantId,
      actorName: actor.name,
      actorRole: actor.role,
      action: "EMPLOYEE_ONBOARDED",
      entityType: "Employee",
      entityId: employee.id,
      afterState: {
        name: `${employee.firstName} ${employee.lastName}`,
        code: employee.employeeCode,
        annualCtc: data.annualCtc,
      },
      ipAddress: clientIp(req),
    });

    res.status(201).json({ data: employee });
  })
);

// Get a single employee with full detail
router.get(
  "/:id",
  asyncHandler(async (req, res) => {
    const tenantId = (req as any).tenantId as string;
    const employee = await prisma.employee.findFirst({
      where: { id: req.params.id, tenantId },
      include: { salary: true, user: true },
    });
    if (!employee) return res.status(404).json({ error: "Employee not found" });
    res.json({ data: employee });
  })
);

// Update employee (profile / KYC / salary revision)
router.patch(
  "/:id",
  asyncHandler(async (req, res) => {
    const tenantId = (req as any).tenantId as string;
    const actor = (req as any).actor;
    const data = updateSchema.parse(req.body);

    const existing = await prisma.employee.findFirst({
      where: { id: req.params.id, tenantId },
      include: { salary: true },
    });
    if (!existing) throw new HttpError(404, "Employee not found");

    // Build the profile update object from the validated payload.
    const profile: Record<string, any> = {};
    if (data.firstName !== undefined) profile.firstName = data.firstName;
    if (data.lastName !== undefined) profile.lastName = data.lastName;
    if (data.name) {
      const { firstName, lastName } = splitName(data.name);
      profile.firstName = firstName;
      profile.lastName = lastName;
    }
    if (data.email !== undefined) profile.email = data.email;
    if (data.phone !== undefined) profile.phone = data.phone;
    if (data.department !== undefined) profile.department = data.department;
    if (data.designation !== undefined) profile.designation = data.designation;
    if (data.status !== undefined) profile.status = data.status;
    if (data.joiningDate !== undefined) profile.dateOfJoining = new Date(data.joiningDate);
    if (data.pan !== undefined) profile.pan = data.pan;
    if (data.uan !== undefined) profile.uan = data.uan;
    if (data.bankAccount !== undefined) profile.accountNumber = data.bankAccount;
    if (data.ifsc !== undefined) profile.ifsc = data.ifsc;

    const updated = await prisma.employee.update({
      where: { id: existing.id },
      data: profile,
    });

    // Recalculate salary structure & log a revision when the CTC changes.
    const beforeCtc = existing.salary?.annualCTC ?? 0;
    let salary = existing.salary;

    if (
      data.ctc !== undefined &&
      Math.round(data.ctc) !== Math.round(beforeCtc)
    ) {
      const structure = salaryFromCtcRevision(data.ctc);
      salary = await prisma.salary.upsert({
        where: { employeeId: existing.id },
        update: structure,
        create: { employeeId: existing.id, tenantId, ...structure },
      });

      await writeAudit({
        tenantId,
        actorName: actor.name,
        actorRole: actor.role,
        action: "SALARY_REVISED",
        entityType: "Employee",
        entityId: updated.id,
        beforeState: {
          annualCTC: beforeCtc,
          grossMonthly: existing.salary?.grossMonthly ?? null,
          basic: existing.salary?.basic ?? null,
        },
        afterState: {
          annualCTC: structure.annualCTC,
          grossMonthly: structure.grossMonthly,
          basic: structure.basic,
          hra: structure.hra,
          specialAllowance: structure.specialAllowance,
        },
        ipAddress: clientIp(req),
      });
    }

    await writeAudit({
      tenantId,
      actorName: actor.name,
      actorRole: actor.role,
      action: "EMPLOYEE_UPDATED",
      entityType: "Employee",
      entityId: updated.id,
      beforeState: {
        designation: existing.designation,
        pan: existing.pan,
        uan: existing.uan,
      },
      afterState: {
        designation: updated.designation,
        pan: updated.pan,
        uan: updated.uan,
      },
      ipAddress: clientIp(req),
    });

    res.json({ ok: true, data: { ...updated, salary } });
  })
);

// Delete (offboard) employee
router.delete(
  "/:id",
  asyncHandler(async (req, res) => {
    const tenantId = (req as any).tenantId as string;
    const actor = (req as any).actor;
    const existing = await prisma.employee.findFirst({
      where: { id: req.params.id, tenantId },
    });
    if (!existing) throw new HttpError(404, "Employee not found");

    await prisma.employee.delete({ where: { id: existing.id } });

    await writeAudit({
      tenantId,
      actorName: actor.name,
      actorRole: actor.role,
      action: "EMPLOYEE_OFFBOARDED",
      entityType: "Employee",
      entityId: existing.id,
      beforeState: {
        name: `${existing.firstName} ${existing.lastName}`,
        code: existing.employeeCode,
      },
      ipAddress: clientIp(req),
    });

    res.json({ ok: true });
  })
);

export default router;
