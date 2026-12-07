import { Router } from "express";
import { prisma } from "../lib/prisma";
import { asyncHandler } from "../middleware/error";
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
