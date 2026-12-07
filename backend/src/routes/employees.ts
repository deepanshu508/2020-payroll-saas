import { Router } from "express";
import { prisma } from "../lib/prisma";
import { asyncHandler, HttpError } from "../middleware/error";
import { writeAudit, clientIp } from "../lib/audit";
import { computeSalary, computeSalaryFromStructure, getActiveSalaryStructureComponents, parseCtc, slugify } from "../lib/salary";
import type { StructureComponent } from "../lib/salary";
import { z } from "zod";

const router = Router();

// ---------------------------- Helpers ----------------------------

function splitName(fullName: string): { firstName: string; lastName: string } {
  const parts = fullName.trim().split(/\s+/);
  if (parts.length === 0) return { firstName: "", lastName: "" };
  return { firstName: parts[0], lastName: parts.slice(1).join(" ") };
}

function str(v: unknown): string {
  if (v === null || v === undefined) return "";
  return String(v).trim();
}

// First non-empty value across a list of aliased column names.
function pick(row: Record<string, any>, keys: string[]): string {
  for (const k of keys) {
    const v = str(row[k]);
    if (v) return v;
  }
  return "";
}

// Compute a salary breakdown using the tenant's active structure when present.
function salaryFor(ctc: number, components: StructureComponent[] | null) {
  if (components && components.length > 0) {
    return computeSalaryFromStructure(ctc, components);
  }
  return computeSalary(ctc);
}

// Normalize a loose joining-date value (ISO, dd/mm/yyyy, Excel serial, etc.).
function parseDate(v: string): Date {
  if (!v) return new Date();
  const n = Number(v);
  if (n > 20000 && n < 60000) {
    return new Date(Math.round((n - 25569) * 86400 * 1000));
  }
  const direct = new Date(v);
  if (!isNaN(direct.getTime())) return direct;
  const m = v.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})$/);
  if (m) {
    const dd = Number(m[1]);
    const mm = Number(m[2]);
    const yy = Number(m[3]);
    const year = yy < 100 ? 2000 + yy : yy;
    const dt = new Date(year, mm - 1, dd);
    if (!isNaN(dt.getTime())) return dt;
  }
  return new Date();
}

type OnboardRow = {
  fullName: string;
  email: string;
  phone: string;
  department: string;
  designation: string;
  annualCtc: number;
  joiningDate: string;
  location: string;
  pan: string;
  uan: string;
  esicNumber: string;
  pfNumber: string;
  aadhaar: string;
  bankAccount: string;
  ifsc: string;
  bankName: string;
  gender: string;
  employeeCode: string;
};

// Flexible, auto-healing normalization of a raw Excel/CSV row. Only the name is
// mandatory; every other field is defaulted cleanly when blank.
function normalizeRow(row: unknown): OnboardRow | null {
  const obj = (row && typeof row === "object" ? row : {}) as Record<string, any>;
  const fullName = pick(obj, [
    "fullName", "Full Name", "name", "Name",
    "employeeName", "Employee Name", "employee", "Employee",
  ]);
  if (!fullName) return null;

  return {
    fullName,
    email: pick(obj, ["email", "Email", "workEmail", "Work Email", "mail", "Mail"]),
    phone: pick(obj, ["phone", "Phone", "mobile", "Mobile", "contact", "Contact"]),
    department: pick(obj, ["department", "Department", "dept", "Dept", "team", "Team"]) || "General",
    designation:
      pick(obj, ["designation", "Designation", "title", "Title", "role", "Role", "position", "Position"]) ||
      "Executive",
    annualCtc: parseCtc(
      pick(obj, [
        "annualCtc", "Annual CTC", "ctc", "CTC",
        "annualSalary", "Annual Salary", "salary", "Salary",
        "monthlySalary", "Monthly Salary", "gross", "Gross",
      ])
    ),
    joiningDate: pick(obj, [
      "joiningDate", "Joining Date", "dateOfJoining", "Date of Joining",
      "doj", "DOJ", "joining", "Joining",
    ]),
    location: pick(obj, ["location", "Location", "city", "City"]) || "Gurugram",
    pan: pick(obj, ["pan", "PAN", "panNumber", "Pan Number"]),
    uan: pick(obj, ["uan", "UAN", "uanNumber", "Uan Number"]),
    esicNumber: pick(obj, ["esicNumber", "ESIC Number", "esic", "ESIC"]),
    pfNumber: pick(obj, ["pfNumber", "PF Number", "pf", "PF"]),
    aadhaar: pick(obj, ["aadhaar", "Aadhaar", "aadhaarNumber", "Aadhaar Number"]),
    bankAccount: pick(obj, ["bankAccount", "Bank Account", "accountNumber", "Account Number", "account", "Account"]),
    ifsc: pick(obj, ["ifsc", "IFSC"]),
    bankName: pick(obj, ["bankName", "Bank Name", "bank", "Bank"]),
    gender: pick(obj, ["gender", "Gender"]) || "Not specified",
    employeeCode: pick(obj, ["employeeCode", "Employee Code", "empCode", "Emp Code", "code", "Code"]),
  };
}

function buildEmail(name: string, seq: number, domain: string) {
  const slug = slugify(name) || "employee";
  const cleanDomain = (domain || "company.in").replace(/^https?:\/\//, "");
  return `${slug}.${seq}@${cleanDomain}`;
}

// Auto-generate the next employee code (e.g. 2020-0220) for a tenant.
async function codeInfo(tenantId: string) {
  const existing = await prisma.employee.findMany({
    where: { tenantId },
    select: { employeeCode: true },
  });
  const first = existing[0]?.employeeCode ?? "EMP-0000";
  const prefix = first.replace(/\d+$/, "") || "EMP-";
  let max = 0;
  for (const e of existing) {
    const m = e.employeeCode.match(/(\d+)$/);
    if (m) max = Math.max(max, parseInt(m[1], 10));
  }
  return { prefix, max };
}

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
    const tenant = (req as any).tenant;
    const actor = (req as any).actor;

    const raw = z
      .object({ employees: z.array(z.any()).min(1) })
      .parse(req.body).employees;

    const components = await getActiveSalaryStructureComponents(tenantId);

    const created = await prisma.$transaction(async (tx) => {
      const info = await codeInfo(tenantId);
      let seq = info.max;
      const out: any[] = [];

      for (const rawRow of raw) {
        const row = normalizeRow(rawRow);
        if (!row) continue; // row with no name → skip silently

        seq += 1;
        const code = row.employeeCode || `${info.prefix}${String(seq).padStart(4, "0")}`;
        const email = row.email || buildEmail(row.fullName, seq, tenant?.domain);
        const { firstName, lastName } = splitName(row.fullName);
        const salary = salaryFor(row.annualCtc, components);

        const employee = await tx.employee.create({
          data: {
            tenantId,
            employeeCode: code,
            firstName,
            lastName,
            email,
            phone: row.phone,
            department: row.department,
            designation: row.designation,
            location: row.location,
            employmentType: "Full-time",
            status: "Active",
            dateOfJoining: parseDate(row.joiningDate),
            dateOfBirth: new Date("1995-01-01"),
            gender: row.gender,
            pan: row.pan || null,
            uan: row.uan || null,
            esicNumber: row.esicNumber || null,
            pfNumber: row.pfNumber || null,
            aadhaar: row.aadhaar || null,
            bankName: row.bankName || null,
            accountNumber: row.bankAccount || null,
            ifsc: row.ifsc || null,
            accountHolder: row.fullName,
            annualCtc: row.annualCtc,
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
      afterState: { importedCount: created.length, receivedCount: raw.length },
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
    const tenant = (req as any).tenant;
    const actor = (req as any).actor;

    const row = normalizeRow(req.body);
    if (!row) throw new HttpError(400, "Full name is required");

    const { prefix, max } = await codeInfo(tenantId);
    const seq = max + 1;
    const code = row.employeeCode || `${prefix}${String(seq).padStart(4, "0")}`;
    const email = row.email || buildEmail(row.fullName, seq, tenant?.domain);
    const { firstName, lastName } = splitName(row.fullName);
    const components = await getActiveSalaryStructureComponents(tenantId);
    const salary = salaryFor(row.annualCtc, components);

    const employee = await prisma.employee.create({
      data: {
        tenantId,
        employeeCode: code,
        firstName,
        lastName,
        email,
        phone: row.phone,
        department: row.department,
        designation: row.designation,
        location: row.location,
        employmentType: "Full-time",
        status: "Active",
        dateOfJoining: parseDate(row.joiningDate),
        dateOfBirth: new Date("1995-01-01"),
        gender: row.gender,
        pan: row.pan || null,
        uan: row.uan || null,
        esicNumber: row.esicNumber || null,
        pfNumber: row.pfNumber || null,
        aadhaar: row.aadhaar || null,
        bankName: row.bankName || null,
        accountNumber: row.bankAccount || null,
        ifsc: row.ifsc || null,
        accountHolder: row.fullName,
        annualCtc: row.annualCtc,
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
        annualCtc: row.annualCtc,
      },
      ipAddress: clientIp(req),
    });

    res.status(201).json({ data: employee });
  })
);

// Recalculate all salary structures onto the fixed Rs. 15,000 Basic rule.
router.post(
  "/recalculate-salaries",
  asyncHandler(async (req, res) => {
    const tenantId = (req as any).tenantId as string;
    const actor = (req as any).actor;

    const employees = await prisma.employee.findMany({
      where: { tenantId },
      select: { id: true, annualCtc: true },
    });

    const components = await getActiveSalaryStructureComponents(tenantId);

    let updated = 0;
    await prisma.$transaction(async (tx) => {
      for (const e of employees) {
        const s = salaryFor(e.annualCtc ?? 0, components);
        await tx.salary.upsert({
          where: { employeeId: e.id },
          update: s,
          create: { employeeId: e.id, tenantId, ...s },
        });
        updated += 1;
      }
    });

    await writeAudit({
      tenantId,
      actorName: actor.name,
      actorRole: actor.role,
      action: "SALARIES_RECALCULATED",
      entityType: "Employee",
      afterState: { updatedCount: updated },
      ipAddress: clientIp(req),
    });

    res.json({ ok: true, updatedCount: updated });
  })
);

const bulkDeleteSchema = z.object({ ids: z.array(z.string()).min(1) });

// Permanently delete multiple employees (and their dependent records).
router.post(
  "/bulk-delete",
  asyncHandler(async (req, res) => {
    const tenantId = (req as any).tenantId as string;
    const actor = (req as any).actor;
    const { ids } = bulkDeleteSchema.parse(req.body);

    // Deduplicate the incoming selection to avoid redundant deletes/dupes.
    const uniqueIds = [...new Set(ids)];

    const result = await prisma.$transaction(async (tx) => {
      // Only act on ids that actually belong to this tenant.
      const existing = await tx.employee.findMany({
        where: { id: { in: uniqueIds }, tenantId },
        select: { id: true },
      });
      const deletedIds = existing.map((e) => e.id);

      if (deletedIds.length === 0) {
        return { deletedCount: 0, deletedIds: [] as string[] };
      }

      // Delete every dependent relation before removing the Employee rows so
      // the transaction never trips a foreign-key constraint, even at scale.
      await tx.payslip.deleteMany({ where: { employeeId: { in: deletedIds } } });
      await tx.attendanceRecord.deleteMany({ where: { employeeId: { in: deletedIds } } });
      await tx.monthlyAttendanceSummary.deleteMany({ where: { employeeId: { in: deletedIds } } });
      await tx.leaveRequest.deleteMany({ where: { employeeId: { in: deletedIds } } });
      await tx.salary.deleteMany({ where: { employeeId: { in: deletedIds } } });
      await tx.expense.deleteMany({ where: { employeeId: { in: deletedIds } } });

      const deleted = await tx.employee.deleteMany({
        where: { id: { in: deletedIds } },
      });

      return { deletedCount: deleted.count, deletedIds };
    });

    await writeAudit({
      tenantId,
      actorName: actor.name,
      actorRole: actor.role,
      action: "EMPLOYEES_BULK_DELETED",
      entityType: "Employee",
      entityId: result.deletedIds.join(","),
      afterState: { deletedCount: result.deletedCount },
      ipAddress: clientIp(req),
    });

    res.json({
      ok: true,
      deletedCount: result.deletedCount,
      deletedIds: result.deletedIds,
    });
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
    const beforeCtc = existing.salary?.annualCTC ?? existing.annualCtc ?? 0;
    let salary = existing.salary;

    if (
      data.ctc !== undefined &&
      Math.round(data.ctc) !== Math.round(beforeCtc)
    ) {
      const components = await getActiveSalaryStructureComponents(tenantId);
      const structure = salaryFor(data.ctc, components);
      salary = await prisma.salary.upsert({
        where: { employeeId: existing.id },
        update: structure,
        create: { employeeId: existing.id, tenantId, ...structure },
      });
      await prisma.employee.update({
        where: { id: existing.id },
        data: { annualCtc: data.ctc },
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

    // Delete related records first so offboarding never trips FK constraints.
    await prisma.$transaction(async (tx) => {
      await tx.payslip.deleteMany({ where: { employeeId: existing.id } });
      await tx.attendanceRecord.deleteMany({ where: { employeeId: existing.id } });
      await tx.monthlyAttendanceSummary.deleteMany({ where: { employeeId: existing.id } });
      await tx.leaveRequest.deleteMany({ where: { employeeId: existing.id } });
      await tx.salary.deleteMany({ where: { employeeId: existing.id } });
      await tx.expense.deleteMany({ where: { employeeId: existing.id } });
      await tx.employee.delete({ where: { id: existing.id } });
    });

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
