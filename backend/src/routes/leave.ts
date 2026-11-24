import { Router } from "express";
import { prisma } from "../lib/prisma";
import { asyncHandler, HttpError } from "../middleware/error";
import { writeAudit, clientIp } from "../lib/audit";
import { z } from "zod";

const router = Router();

// List leave requests
router.get(
  "/",
  asyncHandler(async (req, res) => {
    const tenantId = (req as any).tenantId as string;
    const { status } = req.query;
    const requests = await prisma.leaveRequest.findMany({
      where: { tenantId, ...(status ? { status: String(status) } : {}) },
      include: { employee: true },
      orderBy: { createdAt: "desc" },
    });
    res.json({ data: requests, count: requests.length });
  })
);

const createSchema = z.object({
  employeeId: z.string().min(1),
  type: z.string().min(1),
  from: z.string(),
  to: z.string(),
  days: z.number().positive(),
  reason: z.string().optional(),
});

// Apply for leave
router.post(
  "/",
  asyncHandler(async (req, res) => {
    const tenantId = (req as any).tenantId as string;
    const data = createSchema.parse(req.body);
    const request = await prisma.leaveRequest.create({
      data: {
        tenantId,
        employeeId: data.employeeId,
        type: data.type,
        from: new Date(data.from),
        to: new Date(data.to),
        days: data.days,
        reason: data.reason,
      },
    });
    res.status(201).json({ data: request });
  })
);

// Approve / reject
router.patch(
  "/:id/status",
  asyncHandler(async (req, res) => {
    const tenantId = (req as any).tenantId as string;
    const actor = (req as any).actor;
    const { status } = z
      .object({ status: z.enum(["Approved", "Rejected"]) })
      .parse(req.body);

    const existing = await prisma.leaveRequest.findFirst({
      where: { id: req.params.id, tenantId },
    });
    if (!existing) throw new HttpError(404, "Leave request not found");

    const updated = await prisma.leaveRequest.update({
      where: { id: existing.id },
      data: { status },
    });

    await writeAudit({
      tenantId,
      actorName: actor.name,
      actorRole: actor.role,
      action: status === "Approved" ? "LEAVE_APPROVED" : "LEAVE_REJECTED",
      entityType: "LeaveRequest",
      entityId: updated.id,
      beforeState: { status: existing.status },
      afterState: { status },
      ipAddress: clientIp(req),
    });

    res.json({ ok: true, data: updated });
  })
);

export default router;
