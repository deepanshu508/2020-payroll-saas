import { Router } from "express";
import { prisma } from "../lib/prisma";
import { asyncHandler } from "../middleware/error";

const router = Router();

// GET /api/audit-logs — filterable compliance ledger
router.get(
  "/",
  asyncHandler(async (req, res) => {
    const tenantId = (req as any).tenantId as string;
    const { search, entityType, action } = req.query;

    const logs = await prisma.auditLog.findMany({
      where: {
        tenantId,
        ...(entityType ? { entityType: String(entityType) } : {}),
        ...(action ? { action: String(action) } : {}),
        ...(search
          ? {
              OR: [
                { actorName: { contains: String(search) } },
                { action: { contains: String(search) } },
                { entityType: { contains: String(search) } },
                { ipAddress: { contains: String(search) } },
              ],
            }
          : {}),
      },
      orderBy: { createdAt: "desc" },
      take: 300,
    });

    res.json({ data: logs, count: logs.length });
  })
);

export default router;
