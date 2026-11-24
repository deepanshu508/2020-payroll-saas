import { Router } from "express";
import { prisma } from "../lib/prisma";
import { asyncHandler } from "../middleware/error";
import { z } from "zod";

const router = Router();

// List expenses
router.get(
  "/",
  asyncHandler(async (req, res) => {
    const tenantId = (req as any).tenantId as string;
    const { status } = req.query;
    const expenses = await prisma.expense.findMany({
      where: { tenantId, ...(status ? { status: String(status) } : {}) },
      orderBy: { date: "desc" },
    });
    res.json({ data: expenses });
  })
);

const createSchema = z.object({
  employeeId: z.string().min(1),
  category: z.string().min(1),
  amount: z.number().positive(),
  note: z.string().optional(),
  date: z.string().optional(),
});

// Submit expense claim
router.post(
  "/",
  asyncHandler(async (req, res) => {
    const tenantId = (req as any).tenantId as string;
    const data = createSchema.parse(req.body);
    const expense = await prisma.expense.create({
      data: {
        tenantId,
        employeeId: data.employeeId,
        category: data.category,
        amount: data.amount,
        note: data.note,
        date: data.date ? new Date(data.date) : new Date(),
      },
    });
    res.status(201).json({ data: expense });
  })
);

export default router;
