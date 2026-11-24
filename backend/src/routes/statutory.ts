import { Router } from "express";
import { prisma } from "../lib/prisma";
import { asyncHandler } from "../middleware/error";

const router = Router();

// List statutory filings
router.get(
  "/filings",
  asyncHandler(async (req, res) => {
    const tenantId = (req as any).tenantId as string;
    const filings = await prisma.statutoryFiling.findMany({
      where: { tenantId },
      orderBy: { dueDate: "asc" },
    });
    res.json({ data: filings });
  })
);

// Statutory rates & compliance summary
router.get(
  "/summary",
  asyncHandler(async (req, res) => {
    const tenantId = (req as any).tenantId as string;
    const [filings, employees] = await Promise.all([
      prisma.statutoryFiling.findMany({ where: { tenantId } }),
      prisma.employee.count({ where: { tenantId } }),
    ]);

    const due = filings.filter((f) => f.status === "Due").length;
    const filed = filings.filter((f) => f.status === "Filed").length;
    const compliance = filings.length
      ? Math.round((filed / filings.length) * 100)
      : 100;

    res.json({
      data: {
        rates: {
          pfEmployee: 12,
          pfEmployer: 12,
          pfWageCeiling: 15000,
          esicEmployee: 0.75,
          esicEmployer: 3.25,
          esicWageCeiling: 21000,
        },
        employees,
        filingsTotal: filings.length,
        filingsDue: due,
        compliancePercent: compliance,
      },
    });
  })
);

export default router;
