import { Router } from "express";
import { prisma } from "../lib/prisma";
import { asyncHandler, HttpError } from "../middleware/error";
import { writeAudit, clientIp } from "../lib/audit";
import { computeSalary, computeSalaryFromStructure, getActiveSalaryStructureComponents, slugify } from "../lib/salary";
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

// Invisible Unicode formatting / control characters that Excel often embeds
// around identifiers and numbers (LTR/RTL marks, zero-width spaces, BOM).
const INVISIBLE_RE = /[\u200B-\u200F\u202A-\u202E\u2060-\u2064\uFEFF]/g;

// Normalize a header key to a stable slug: strip invisible marks, lowercase,
// and drop every non-alphanumeric character. So "FInal CTC", "Final CTC",
// "Annual CTC", "Employee Code" and "employeeCode" all collapse cleanly.
function normalizeKey(k: unknown): string {
  return str(k)
    .replace(INVISIBLE_RE, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

// Strip ₹ / INR / commas / invisible marks for numeric/string cleaning.
function cleanNumberText(v: unknown): string {
  return str(v)
    .replace(INVISIBLE_RE, "")
    .replace(/[\u20B9\u20A8\u09F3]/g, "")
    .replace(/INR/gi, "")
    .replace(/,/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

// Parse a loose numeric value: "₹12,00,000", "12 LPA", 23600, 2.6e5, etc.
function toNumber(v: unknown): number {
  if (v === null || v === undefined) return 0;
  if (typeof v === "number") return isFinite(v) ? v : 0;
  const s = cleanNumberText(v);
  if (!s) return 0;
  const lpa = s.match(/([\d.]+)\s*(lpa|lakh|lac|cr|crore)/i);
  if (lpa) {
    const n = parseFloat(lpa[1]);
    if (!isFinite(n)) return 0;
    return /cr|crore/i.test(lpa[2])
      ? Math.round(n * 10000000)
      : Math.round(n * 100000);
  }
  const cleaned = s.replace(/[^0-9.]/g, "");
  if (!cleaned) return 0;
  const n = parseFloat(cleaned);
  return isFinite(n) ? n : 0;
}

// Collapse a numeric identifier (UAN / bank account / PAN) into clean digits,
// converting scientific-notation numbers (e.g. "1.0123456789E+11") to plain
// digit strings and stripping commas, ₹, INR and invisible direction marks.
function toDigits(v: unknown): string {
  if (v === null || v === undefined) return "";
  if (typeof v === "number") {
    if (!isFinite(v)) return "";
    return String(Math.round(v));
  }
  const s = cleanNumberText(v).replace(/[^0-9eE.+-]/g, "");
  if (!s) return "";
  if (/[eE]/.test(s)) {
    const n = Number(s);
    if (isFinite(n)) return String(Math.round(n));
  }
  return s.replace(/[^0-9]/g, "");
}

// Smart Monthly-to-Annual CTC resolution. A header that says "Monthly" (or a
// value below ₹1,00,000) is a monthly figure and is annualised ×12; an
// "Annual" header or a value ≥ ₹1,00,000 is taken as-is.
function resolveAnnualCtc(value: unknown, header: string): number {
  const num = toNumber(value);
  if (!num || num <= 0) return 0;
  const h = header.toLowerCase();
  const monthlyHint = h.includes("month");
  const annualHint =
    h.includes("annual") ||
    h.includes("year") ||
    h.includes("annum") ||
    h.includes("p.a.") ||
    h.includes("lpa") ||
    h.includes("lakh") ||
    h.includes("lac");
  if (monthlyHint && !annualHint) return Math.round(num * 12);
  if (annualHint) return Math.round(num);
  return Math.round(num >= 100000 ? num : num * 12);
}

// Parse a PF-applicability cell ("With PF" / "Without PF" / "Yes" / "No" / …).
// Defaults to `true` (With PF) when blank or unrecognised.
function parsePfEnabled(v: unknown): boolean {
  const s = normalizeKey(v);
  if (!s) return true;
  if (["no", "n", "false", "0", "without", "withoutpf", "nopf", "off"].includes(s)) {
    return false;
  }
  return true;
}

type RowEntry = { key: string; value: string };

function toRowMap(row: unknown): Map<string, RowEntry> {
  const obj = (row && typeof row === "object" ? row : {}) as Record<string, any>;
  const map = new Map<string, RowEntry>();
  for (const [k, v] of Object.entries(obj)) {
    const nk = normalizeKey(k);
    if (nk && !map.has(nk)) map.set(nk, { key: k, value: str(v) });
  }
  return map;
}

// First non-empty value across a list of aliased column names.
function pick(map: Map<string, RowEntry>, keys: string[]): string {
  for (const k of keys) {
    const entry = map.get(normalizeKey(k));
    if (entry && entry.value) return entry.value;
  }
  return "";
}

// Locate the CTC column, preferring explicit CTC headers then falling back to
// any header mentioning "ctc" / "salary" / "compensation".
const CTC_ALIASES = [
  "final ctc", "annual ctc", "monthly ctc", "gross ctc", "ctc",
  "annual salary", "monthly salary", "gross salary", "salary",
  "cost to company",
];

function findCtc(map: Map<string, RowEntry>): { value: string; header: string } {
  for (const a of CTC_ALIASES) {
    const entry = map.get(normalizeKey(a));
    if (entry && toNumber(entry.value) > 0) {
      return { value: entry.value, header: entry.key };
    }
  }
  for (const [nk, entry] of map) {
    if (
      entry &&
      (nk.includes("ctc") || nk.includes("salary") || nk.includes("compensation")) &&
      toNumber(entry.value) > 0
    ) {
      return { value: entry.value, header: entry.key };
    }
  }
  return { value: "", header: "" };
}

// Compute a salary breakdown using the tenant's active structure when present.
function salaryFor(
  ctc: number,
  components: StructureComponent[] | null,
  pfEnabled = true,
) {
  if (components && components.length > 0) {
    return computeSalaryFromStructure(ctc, components, pfEnabled);
  }
  return computeSalary(ctc, pfEnabled);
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
  pfEnabled: boolean;
};

// Flexible, auto-healing normalization of a raw Excel/CSV row. Only the name is
// mandatory; every other field is defaulted cleanly when blank.
function normalizeRow(row: unknown): OnboardRow | null {
  const map = toRowMap(row);

  let fullName = pick(map, ["full name", "name", "employee name", "employee"]);
  if (!fullName) {
    const first = pick(map, ["first name"]);
    const last = pick(map, ["last name"]);
    fullName = [first, last].filter(Boolean).join(" ").trim();
  }
  if (!fullName) return null;

  const ctc = findCtc(map);

  return {
    fullName,
    email: pick(map, ["email", "work email", "mail", "e-mail", "email id"]),
    phone: pick(map, ["phone", "mobile", "contact", "phone number", "mobile number"]),
    department: pick(map, ["department", "dept", "team"]) || "General",
    designation:
      pick(map, ["designation", "title", "role", "position", "designation/role"]) ||
      "Executive",
    annualCtc: resolveAnnualCtc(ctc.value, ctc.header),
    joiningDate: pick(map, ["joining date", "date of joining", "doj", "joining", "date of join"]),
    location: pick(map, ["location", "city"]) || "Gurugram",
    pan: pick(map, ["pan", "pan number", "pan no"]),
    uan: toDigits(pick(map, ["uan", "uan number", "uan no"])),
    esicNumber: pick(map, ["esic number", "esic", "esic no"]),
    pfNumber: pick(map, ["pf number", "pf", "pf no"]),
    aadhaar: pick(map, ["aadhaar", "aadhaar number", "aadhar"]),
    bankAccount: toDigits(
      pick(map, ["bank account", "account number", "bank account number", "account no", "account"])
    ),
    ifsc: pick(map, ["ifsc", "ifsc code", "bank ifsc"]),
    bankName: pick(map, ["bank name", "bank"]),
    gender: pick(map, ["gender"]) || "Not specified",
    employeeCode: pick(map, ["employee code", "emp code", "employee id", "code", "emp id"]),
    pfEnabled: parsePfEnabled(
      pick(map, [
        "pf", "pf enabled", "pf applicable", "pf applicability", "with pf",
        "without pf", "pf mode", "pf enabled?", "pf status",
      ])
    ),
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
  employeeCode: z.string().optional(),
  ctc: z.coerce.number().positive("CTC must be positive").optional(),
  pfEnabled: z.boolean().optional(),
});

// Reject a manual employee code that is already used by another employee in
// the same tenant (trimmed, case-sensitive, exact match on the unique key).
async function assertCodeAvailable(tenantId: string, code: string, excludeId?: string) {
  const clash = await prisma.employee.findFirst({
    where: {
      tenantId,
      employeeCode: code,
      ...(excludeId ? { id: { not: excludeId } } : {}),
    },
  });
  if (clash) throw new HttpError(400, "Employee code already exists");
}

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

    // Surface a single, always-resolved `annualCtc` per employee so downstream
    // screens (People / Salary Structures / Run Payroll / Dashboard) never show
    // ₹0 when either the Employee or Salary record carries the real figure.
    const data = employees.map((e) => ({
      ...e,
      annualCtc: Math.max(e.annualCtc || 0, e.salary?.annualCTC || 0),
    }));

    res.json({ data, count: data.length });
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
      .object({ employees: z.array(z.any()).min(1), mode: z.string().optional() })
      .parse(req.body).employees;

    const components = await getActiveSalaryStructureComponents(tenantId);

    const result = await prisma.$transaction(async (tx) => {
      const info = await codeInfo(tenantId);
      let seq = info.max;
      let createdCount = 0;
      let updatedCount = 0;
      const errors: { row: number; message: string }[] = [];
      const out: any[] = [];

      for (const [idx, rawRow] of raw.entries()) {
        const rowNumber = idx + 1;
        const row = normalizeRow(rawRow);
        if (!row) {
          errors.push({ row: rowNumber, message: "Missing Full Name" });
          continue;
        }

        const { firstName, lastName } = splitName(row.fullName);

        // Re-import upsert: match by employee code or email within the tenant
        // and update the existing employee (and their salary structure) rather
        // than creating a duplicate.
        const match: any[] = [];
        if (row.employeeCode) match.push({ employeeCode: row.employeeCode });
        if (row.email) match.push({ email: row.email });

        const existing = match.length
          ? await tx.employee.findFirst({ where: { tenantId, OR: match } })
          : null;

        let employee: any;

        if (existing) {
          const profile: Record<string, any> = { firstName, lastName };
          if (row.phone) profile.phone = row.phone;
          if (row.department) profile.department = row.department;
          if (row.designation) profile.designation = row.designation;
          if (row.joiningDate) profile.dateOfJoining = parseDate(row.joiningDate);
          if (row.pan) profile.pan = row.pan;
          if (row.uan) profile.uan = row.uan;
          if (row.bankAccount) profile.accountNumber = row.bankAccount;
          if (row.ifsc) profile.ifsc = row.ifsc;
          if (row.bankName) profile.bankName = row.bankName;
          profile.annualCtc = row.annualCtc;
          profile.pfEnabled = row.pfEnabled;

          employee = await tx.employee.update({
            where: { id: existing.id },
            data: profile,
          });

          // Always overwrite the employee's salary rows with the freshly
          // computed breakdown so a stale ₹0 record can't mask the real CTC.
          const salary = salaryFor(row.annualCtc, components, row.pfEnabled);
          const updated = await tx.salary.updateMany({
            where: { employeeId: employee.id },
            data: salary,
          });
          if (updated.count === 0) {
            await tx.salary.create({
              data: { employeeId: employee.id, tenantId, ...salary },
            });
          }

          updatedCount += 1;
        } else {
          seq += 1;
          const code =
            row.employeeCode || `${info.prefix}${String(seq).padStart(4, "0")}`;
          const email =
            row.email || buildEmail(row.fullName, seq, tenant?.domain);
          const salary = salaryFor(row.annualCtc, components, row.pfEnabled);

          employee = await tx.employee.create({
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
              pfEnabled: row.pfEnabled,
            },
          });

          await tx.salary.create({
            data: { employeeId: employee.id, tenantId, ...salary },
          });

          createdCount += 1;
        }

        out.push(employee);
      }

      return { out, createdCount, updatedCount, errors };
    });

    await writeAudit({
      tenantId,
      actorName: actor.name,
      actorRole: actor.role,
      action: "EMPLOYEES_BULK_IMPORTED",
      entityType: "Employee",
      entityId: result.out.map((e) => e.id).join(","),
      afterState: {
        importedCount: result.out.length,
        createdCount: result.createdCount,
        updatedCount: result.updatedCount,
        errorCount: result.errors.length,
        receivedCount: raw.length,
      },
      ipAddress: clientIp(req),
    });

    res.status(201).json({
      importedCount: result.out.length,
      created: result.createdCount,
      updated: result.updatedCount,
      errors: result.errors,
      employees: result.out,
    });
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
    const manualCode = (row.employeeCode || "").trim();
    if (manualCode) {
      await assertCodeAvailable(tenantId, manualCode);
    }
    const code = manualCode || `${prefix}${String(seq).padStart(4, "0")}`;
    const email = row.email || buildEmail(row.fullName, seq, tenant?.domain);
    const { firstName, lastName } = splitName(row.fullName);
    const components = await getActiveSalaryStructureComponents(tenantId);
    const salary = salaryFor(row.annualCtc, components, row.pfEnabled);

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
        pfEnabled: row.pfEnabled,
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
      select: { id: true, annualCtc: true, pfEnabled: true },
    });

    const components = await getActiveSalaryStructureComponents(tenantId);

    let updated = 0;
    await prisma.$transaction(async (tx) => {
      for (const e of employees) {
        const s = salaryFor(e.annualCtc ?? 0, components, e.pfEnabled !== false);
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
    if (data.employeeCode !== undefined) {
      const code = data.employeeCode.trim();
      if (code && code !== existing.employeeCode) {
        await assertCodeAvailable(tenantId, code, existing.id);
        profile.employeeCode = code;
      }
    }
    if (data.status !== undefined) profile.status = data.status;
    if (data.joiningDate !== undefined) profile.dateOfJoining = new Date(data.joiningDate);
    if (data.pan !== undefined) profile.pan = data.pan;
    if (data.uan !== undefined) profile.uan = data.uan;
    if (data.bankAccount !== undefined) profile.accountNumber = data.bankAccount;
    if (data.ifsc !== undefined) profile.ifsc = data.ifsc;
    if (data.pfEnabled !== undefined) profile.pfEnabled = data.pfEnabled;

    const updated = await prisma.employee.update({
      where: { id: existing.id },
      data: profile,
    });

    // Recalculate salary structure & log a revision when the CTC or PF
    // applicability changes.
    const beforeCtc = existing.salary?.annualCTC ?? existing.annualCtc ?? 0;
    let salary = existing.salary;

    const effectivePf = data.pfEnabled ?? existing.pfEnabled ?? true;
    const ctcChanged =
      data.ctc !== undefined && Math.round(data.ctc) !== Math.round(beforeCtc);
    const pfChanged =
      data.pfEnabled !== undefined && data.pfEnabled !== (existing.pfEnabled ?? true);

    if (ctcChanged || pfChanged) {
      const newCtc = data.ctc !== undefined ? data.ctc : beforeCtc;
      const components = await getActiveSalaryStructureComponents(tenantId);
      const structure = salaryFor(newCtc, components, effectivePf);
      salary = await prisma.salary.upsert({
        where: { employeeId: existing.id },
        update: structure,
        create: { employeeId: existing.id, tenantId, ...structure },
      });
      await prisma.employee.update({
        where: { id: existing.id },
        data: { annualCtc: newCtc, pfEnabled: effectivePf },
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
          pfEnabled: existing.pfEnabled ?? true,
        },
        afterState: {
          annualCTC: structure.annualCTC,
          grossMonthly: structure.grossMonthly,
          basic: structure.basic,
          hra: structure.hra,
          specialAllowance: structure.specialAllowance,
          employerPf: structure.employerPf,
          pfEnabled: effectivePf,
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
