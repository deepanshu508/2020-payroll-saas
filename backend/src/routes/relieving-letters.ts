import { Router } from "express";
import { prisma } from "../lib/prisma";
import { asyncHandler } from "../middleware/error";
import { writeAudit, clientIp } from "../lib/audit";
import { z } from "zod";

const router = Router();

const relievingLetterSchema = z.object({
  employeeId: z.string().optional().nullable(),
  employeeCode: z.string().default(""),
  employeeName: z.string().default(""),
  salutation: z.string().default(""),
  designation: z.string().default(""),
  department: z.string().default(""),
  location: z.string().default(""),
  issueDate: z.string().default(""),
  dateOfJoining: z.string().default(""),
  resignationDate: z.string().default(""),
  lastWorkingDay: z.string().default(""),
  includeExperience: z.boolean().default(false),
  letterNumber: z.string().default(""),
  markRelieved: z.boolean().default(true),
});

// Derive a reference number "2020TECH/REL/<Year>/<EmpCode>" when not provided.
function referenceNumber(data: {
  issueDate: string;
  employeeCode: string;
  letterNumber: string;
}): string {
  if (data.letterNumber.trim()) return data.letterNumber.trim();
  const yearMatch = (data.issueDate || "").match(/(\d{4})/);
  const year = yearMatch ? yearMatch[1] : String(new Date().getFullYear());
  const code = data.employeeCode.trim() || "NA";
  return `2020TECH/REL/${year}/${code}`;
}

// POST /api/relieving-letters — persist a relieving letter snapshot and,
// optionally, mark the linked employee's status as "Relieved".
router.post(
  "/",
  asyncHandler(async (req, res) => {
    const tenantId = (req as any).tenantId as string;
    const actor = (req as any).actor;

    const data = relievingLetterSchema.parse(req.body ?? {});
    const letterNumber = referenceNumber(data);

    const record = await prisma.$transaction(async (tx) => {
      if (data.employeeId && data.markRelieved) {
        await tx.employee.updateMany({
          where: { id: data.employeeId, tenantId },
          data: { status: "RELIEVED" },
        });
      }

      return tx.relievingLetter.create({
        data: {
          tenantId,
          employeeId: data.employeeId ?? null,
          employeeCode: data.employeeCode.trim(),
          employeeName: data.employeeName,
          designation: data.designation,
          department: data.department,
          location: data.location,
          issueDate: data.issueDate,
          dateOfJoining: data.dateOfJoining,
          resignationDate: data.resignationDate,
          lastWorkingDay: data.lastWorkingDay,
          includeExperience: data.includeExperience,
          letterNumber,
        },
      });
    });

    await writeAudit({
      tenantId,
      actorName: actor.name,
      actorRole: actor.role,
      action: "RELIEVING_LETTER_SAVED",
      entityType: "RelievingLetter",
      entityId: record.id,
      afterState: {
        employeeId: record.employeeId,
        employeeCode: record.employeeCode,
        employeeName: record.employeeName,
        letterNumber: record.letterNumber,
      },
      ipAddress: clientIp(req),
    });

    res.status(201).json({ ok: true, data: record });
  })
);

// GET /api/relieving-letters — relieving letter history for the tenant.
router.get(
  "/",
  asyncHandler(async (req, res) => {
    const tenantId = (req as any).tenantId as string;
    const list = await prisma.relievingLetter.findMany({
      where: { tenantId },
      orderBy: { createdAt: "desc" },
    });
    res.json({ data: list, count: list.length });
  })
);

export default router;
