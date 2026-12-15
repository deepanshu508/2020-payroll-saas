import { Router } from "express";
import { prisma } from "../lib/prisma";
import { asyncHandler, HttpError } from "../middleware/error";
import { writeAudit, clientIp } from "../lib/audit";
import { z } from "zod";

const router = Router();

const annexureRowSchema = z.object({
  head: z.string(),
  monthly: z.coerce.number().finite().default(0),
  annual: z.coerce.number().finite().optional(),
  editable: z.boolean().optional(),
});

const offerLetterSchema = z.object({
  employeeId: z.string().optional().nullable(),
  employeeCode: z.string().default(""),
  employeeName: z.string().default(""),
  salutation: z.string().default(""),
  location: z.string().default("Delhi NCR."),
  offerDate: z.string().default(""),
  doj: z.string().default(""),
  clientName: z.string().default("Eresolution Consultancy Services Pvt Ltd"),
  designation: z.string().default(""),
  grade: z.string().default("S1"),
  monthlyCtc: z.coerce.number().finite().default(0),
  ctcInWords: z.string().default(""),
  pfMode: z.enum(["with", "without"]).default("with"),
  signatoryName: z.string().default("Rahul Nishad"),
  signatoryTitle: z.string().default("COO"),
  annexure: z.array(annexureRowSchema).default([]),
});

// Save-to-record payload. Accepts both the canonical field names used by the
// frontend (`salutationName`, `dateOfJoining`, `clientCompanyName`,
// `WITH_PF`/`WITHOUT_PF`) and the legacy PDF fields, so both flows work.
const breakupSchema = z.object({
  basic: z.coerce.number().finite().optional(),
  hra: z.coerce.number().finite().optional(),
  statutoryBonus: z.coerce.number().finite().optional(),
  specialAllowance: z.coerce.number().finite().optional(),
  employeePf: z.coerce.number().finite().optional(),
  employerPf: z.coerce.number().finite().optional(),
  grossSalary: z.coerce.number().finite().optional(),
  netInHand: z.coerce.number().finite().optional(),
});

const saveSchema = z.object({
  employeeId: z.string().optional().nullable(),
  employeeCode: z.string().default(""),
  employeeName: z.string().default(""),
  salutation: z.string().default(""),
  salutationName: z.string().default(""),
  location: z.string().default("Delhi NCR."),
  offerDate: z.string().default(""),
  doj: z.string().default(""),
  dateOfJoining: z.string().default(""),
  clientName: z.string().default(""),
  clientCompanyName: z.string().default(""),
  designation: z.string().default(""),
  grade: z.string().default("S1"),
  monthlyCtc: z.coerce.number().finite().default(0),
  ctcInWords: z.string().default(""),
  pfMode: z.string().default("with"),
  signatoryName: z.string().default("Rahul Nishad"),
  signatoryTitle: z.string().default("COO"),
  annexure: z.array(annexureRowSchema).default([]),
  breakup: breakupSchema.optional(),
});

type AnnexureRow = { head: string; monthly: number; annual: number };

function splitName(fullName: string): { firstName: string; lastName: string } {
  const parts = fullName.trim().split(/\s+/);
  return { firstName: parts[0] ?? "", lastName: parts.slice(1).join(" ") };
}

// Normalize "with"/"WITH_PF"/"without"/"WITHOUT_PF" → "with" | "without".
function normalizePfMode(v: string): "with" | "without" {
  const s = String(v || "").trim().toLowerCase();
  if (["without", "without_pf", "withoutpf", "no", "false", "0"].includes(s)) {
    return "without";
  }
  return "with";
}

function headValue(annexure: AnnexureRow[], head: string): number {
  return annexure.find((r) => r.head === head)?.monthly ?? 0;
}

// Parse a joining date from "DD.MM.YYYY" (offer letter format) or ISO.
function parseJoinDate(v: string): Date {
  if (!v) return new Date();
  const dot = v.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/);
  if (dot) return new Date(Number(dot[3]), Number(dot[2]) - 1, Number(dot[1]));
  const slash = v.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (slash) return new Date(Number(slash[3]), Number(slash[2]) - 1, Number(slash[1]));
  const d = new Date(v);
  return isNaN(d.getTime()) ? new Date() : d;
}

// Auto-generate the next employee code (e.g. EMP-0001) for a tenant.
async function nextEmployeeCode(tenantId: string): Promise<string> {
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
  return `${prefix}${String(max + 1).padStart(4, "0")}`;
}

// POST /api/offer-letters/generate-pdf — validate, persist and return the
// generated offer letter payload (history log for "Save to Employee Record").
router.post(
  "/generate-pdf",
  asyncHandler(async (req, res) => {
    const tenantId = (req as any).tenantId as string;
    const actor = (req as any).actor;

    const data = offerLetterSchema.parse(req.body ?? {});

    const annexure = (data.annexure ?? []).map((r) => ({
      head: r.head,
      monthly: Math.round(r.monthly || 0),
      annual: Math.round(r.annual ?? (r.monthly || 0) * 12),
    }));

    const record = await prisma.offerLetter.create({
      data: {
        tenantId,
        employeeId: data.employeeId ?? null,
        employeeCode: data.employeeCode,
        employeeName: data.employeeName,
        salutation: data.salutation,
        location: data.location,
        offerDate: data.offerDate,
        doj: data.doj,
        clientName: data.clientName,
        designation: data.designation,
        grade: data.grade,
        monthlyCtc: data.monthlyCtc,
        ctcInWords: data.ctcInWords,
        pfMode: data.pfMode,
        signatoryName: data.signatoryName,
        signatoryTitle: data.signatoryTitle,
        annexure: JSON.stringify(annexure),
      },
    });

    await writeAudit({
      tenantId,
      actorName: actor.name,
      actorRole: actor.role,
      action: "OFFER_LETTER_GENERATED",
      entityType: "OfferLetter",
      entityId: record.id,
      afterState: {
        employeeCode: record.employeeCode,
        employeeName: record.employeeName,
        designation: record.designation,
      },
      ipAddress: clientIp(req),
    });

    res.json({
      ok: true,
      data: { ...record, annexure },
    });
  })
);

// POST /api/offer-letters — "Save to Record": persist the offer letter snapshot
// and sync the candidate/employee + salary structure.
//
//   Case A (existing employee selected): update the Employee (designation,
//   grade/dateOfJoining where available, annual CTC, PF) and Salary structure,
//   then append an OfferLetter snapshot linked to that employee.
//   Case B (new candidate): create (or upsert by employee code) the employee
//   with a placeholder email, create the Salary structure, and append the
//   snapshot — all scoped to the current tenant.
router.post(
  "/",
  asyncHandler(async (req, res) => {
    const tenantId = (req as any).tenantId as string;
    const actor = (req as any).actor;

    const data = saveSchema.parse(req.body ?? {});

    const salutation = data.salutationName || data.salutation;
    const doj = data.dateOfJoining || data.doj;
    const clientName = data.clientCompanyName || data.clientName;
    const pfMode = normalizePfMode(data.pfMode);
    const pfEnabled = pfMode === "with";
    const monthlyCtc = data.monthlyCtc;
    const annualCtc = Math.round(monthlyCtc * 12);

    const annexure = (data.annexure ?? []).map((r) => ({
      head: r.head,
      monthly: Math.round(r.monthly || 0),
      annual: Math.round(r.annual ?? (r.monthly || 0) * 12),
    }));

    const basic = data.breakup?.basic ?? headValue(annexure, "Basic");
    const hra = data.breakup?.hra ?? headValue(annexure, "HRA");
    const specialAllowance =
      data.breakup?.specialAllowance ?? headValue(annexure, "Special Allowance");
    const employerPf =
      data.breakup?.employerPf ?? headValue(annexure, "Employer Provident Fund");
    const grossMonthly = Math.round(basic + hra + specialAllowance);

    const salaryData = {
      basic: Math.round(basic),
      hra: Math.round(hra),
      specialAllowance: Math.round(specialAllowance),
      conveyance: 0,
      medicalAllowance: 0,
      otherAllowance: 0,
      grossMonthly,
      employerPf: Math.round(employerPf),
      employerEsic: 0,
      annualCTC: annualCtc,
    };

    const { firstName, lastName } = splitName(data.employeeName);

    // Resolve the target employee: by id first, then by employee code.
    let existing = data.employeeId
      ? await prisma.employee.findFirst({ where: { id: data.employeeId, tenantId } })
      : null;
    if (data.employeeId && !existing) {
      throw new HttpError(404, "Selected employee not found");
    }
    if (!existing && data.employeeCode) {
      existing = await prisma.employee.findFirst({
        where: { tenantId, employeeCode: data.employeeCode },
      });
    }

    let generatedCode: string | null = null;
    if (!existing) {
      generatedCode = data.employeeCode || (await nextEmployeeCode(tenantId));
    }

    const result = await prisma.$transaction(async (tx) => {
      let employee: any;

      if (existing) {
        const profile: Record<string, any> = {
          annualCtc,
          pfEnabled,
        };
        if (data.employeeName) {
          profile.firstName = firstName;
          profile.lastName = lastName;
        }
        if (data.designation) profile.designation = data.designation;
        if (doj) profile.dateOfJoining = parseJoinDate(doj);

        employee = await tx.employee.update({
          where: { id: existing.id },
          data: profile,
        });

        await tx.salary.upsert({
          where: { employeeId: employee.id },
          update: salaryData,
          create: { employeeId: employee.id, tenantId, ...salaryData },
        });
      } else {
        const code = generatedCode as string;
        const email = `${code}@2020technologies.in`;

        employee = await tx.employee.create({
          data: {
            tenantId,
            employeeCode: code,
            firstName,
            lastName,
            email,
            phone: "",
            department: "General",
            designation: data.designation || "Executive",
            location: (data.location || "Gurugram").replace(/\.\s*$/, ""),
            employmentType: "Full-time",
            status: "Active",
            dateOfJoining: parseJoinDate(doj),
            dateOfBirth: new Date("1995-01-01"),
            gender: "Not specified",
            annualCtc,
            pfEnabled,
          },
        });

        await tx.salary.create({
          data: { employeeId: employee.id, tenantId, ...salaryData },
        });
      }

      const record = await tx.offerLetter.create({
        data: {
          tenantId,
          employeeId: employee.id,
          employeeCode: data.employeeCode || employee.employeeCode,
          employeeName: data.employeeName,
          salutation,
          location: data.location,
          offerDate: data.offerDate,
          doj,
          clientName,
          designation: data.designation,
          grade: data.grade,
          monthlyCtc,
          ctcInWords: data.ctcInWords,
          pfMode,
          signatoryName: data.signatoryName,
          signatoryTitle: data.signatoryTitle,
          annexure: JSON.stringify(annexure),
        },
      });

      return { employee, record };
    });

    await writeAudit({
      tenantId,
      actorName: actor.name,
      actorRole: actor.role,
      action: existing ? "OFFER_LETTER_SAVED" : "OFFER_LETTER_CANDIDATE_CREATED",
      entityType: "OfferLetter",
      entityId: result.record.id,
      afterState: {
        employeeId: result.employee.id,
        employeeCode: result.record.employeeCode,
        employeeName: result.record.employeeName,
        designation: result.record.designation,
        monthlyCtc: result.record.monthlyCtc,
      },
      ipAddress: clientIp(req),
    });

    res.status(201).json({
      ok: true,
      data: { ...result.record, annexure },
      employee: result.employee,
    });
  })
);

// GET /api/offer-letters — offer letter history for the tenant.
router.get(
  "/",
  asyncHandler(async (req, res) => {
    const tenantId = (req as any).tenantId as string;
    const list = await prisma.offerLetter.findMany({
      where: { tenantId },
      orderBy: { createdAt: "desc" },
    });
    const data = list.map((r) => ({
      ...r,
      annexure: safeParseAnnexure(r.annexure),
    }));
    res.json({ data, count: data.length });
  })
);

function safeParseAnnexure(raw: string): any[] {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default router;
