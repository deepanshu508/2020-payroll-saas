import { Router } from "express";
import { prisma } from "../lib/prisma";
import { asyncHandler, HttpError } from "../middleware/error";
import { writeAudit, clientIp } from "../lib/audit";
import { z } from "zod";

const router = Router();

function startOfDay(d: Date) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

function time12(d: Date) {
  return d.toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}

async function resolveEmployee(tenantId: string, actor: any, explicitId?: string) {
  if (explicitId) {
    return prisma.employee.findFirst({ where: { id: explicitId, tenantId } });
  }
  if (actor?.id) {
    const byUser = await prisma.employee.findFirst({
      where: { tenantId, userId: actor.id },
    });
    if (byUser) return byUser;
  }
  return prisma.employee.findFirst({ where: { tenantId, status: "Active" } });
}

// List attendance for a date (defaults to today)
router.get(
  "/",
  asyncHandler(async (req, res) => {
    const tenantId = (req as any).tenantId as string;
    const date = req.query.date ? new Date(String(req.query.date)) : new Date();

    const start = startOfDay(date);
    const end = new Date(start);
    end.setHours(23, 59, 59, 999);

    const records = await prisma.attendance.findMany({
      where: { tenantId, date: { gte: start, lte: end } },
      include: { employee: true },
      orderBy: { clockIn: "asc" },
    });

    res.json({ data: records, count: records.length });
  })
);

// POST /api/attendance/clock-in
router.post(
  "/clock-in",
  asyncHandler(async (req, res) => {
    const tenantId = (req as any).tenantId as string;
    const actor = (req as any).actor;
    const employee = await resolveEmployee(tenantId, actor, req.body?.employeeId);
    if (!employee) throw new HttpError(404, "Employee not found");

    const now = new Date();
    const record = await prisma.attendance.upsert({
      where: {
        tenantId_employeeId_date: {
          tenantId,
          employeeId: employee.id,
          date: startOfDay(now),
        },
      },
      update: { clockIn: time12(now), status: "Present" },
      create: {
        tenantId,
        employeeId: employee.id,
        date: startOfDay(now),
        clockIn: time12(now),
        status: "Present",
        shift: "General",
      },
    });

    await writeAudit({
      tenantId,
      actorName: actor.name,
      actorRole: actor.role,
      action: "ATTENDANCE_CLOCK_IN",
      entityType: "Attendance",
      entityId: record.id,
      afterState: {
        employee: `${employee.firstName} ${employee.lastName}`,
        clockIn: record.clockIn,
      },
      ipAddress: clientIp(req),
    });

    res.status(201).json({ data: record });
  })
);

// POST /api/attendance/clock-out
router.post(
  "/clock-out",
  asyncHandler(async (req, res) => {
    const tenantId = (req as any).tenantId as string;
    const actor = (req as any).actor;
    const employee = await resolveEmployee(tenantId, actor, req.body?.employeeId);
    if (!employee) throw new HttpError(404, "Employee not found");

    const now = new Date();
    const existing = await prisma.attendance.findUnique({
      where: {
        tenantId_employeeId_date: {
          tenantId,
          employeeId: employee.id,
          date: startOfDay(now),
        },
      },
    });

    const record = await prisma.attendance.upsert({
      where: {
        tenantId_employeeId_date: {
          tenantId,
          employeeId: employee.id,
          date: startOfDay(now),
        },
      },
      update: { clockOut: time12(now) },
      create: {
        tenantId,
        employeeId: employee.id,
        date: startOfDay(now),
        clockOut: time12(now),
        status: "Present",
        shift: "General",
      },
    });

    await writeAudit({
      tenantId,
      actorName: actor.name,
      actorRole: actor.role,
      action: "ATTENDANCE_CLOCK_OUT",
      entityType: "Attendance",
      entityId: record.id,
      beforeState: existing
        ? { clockOut: existing.clockOut }
        : { clockOut: null },
      afterState: { clockOut: record.clockOut },
      ipAddress: clientIp(req),
    });

    res.json({ data: record });
  })
);

const markSchema = z.object({
  employeeId: z.string().min(1),
  date: z.string(),
  clockIn: z.string().optional(),
  clockOut: z.string().optional(),
  status: z.string().default("Present"),
  shift: z.string().optional(),
});

// Mark / regularize attendance
router.post(
  "/",
  asyncHandler(async (req, res) => {
    const tenantId = (req as any).tenantId as string;
    const actor = (req as any).actor;
    const data = markSchema.parse(req.body);

    const record = await prisma.attendance.upsert({
      where: {
        tenantId_employeeId_date: {
          tenantId,
          employeeId: data.employeeId,
          date: new Date(data.date),
        },
      },
      update: {
        clockIn: data.clockIn,
        clockOut: data.clockOut,
        status: data.status,
      },
      create: {
        tenantId,
        employeeId: data.employeeId,
        date: new Date(data.date),
        clockIn: data.clockIn,
        clockOut: data.clockOut,
        status: data.status,
        shift: data.shift ?? "General",
      },
    });

    await writeAudit({
      tenantId,
      actorName: actor.name,
      actorRole: actor.role,
      action: "ATTENDANCE_REGULARIZED",
      entityType: "Attendance",
      entityId: record.id,
      afterState: { status: data.status },
      ipAddress: clientIp(req),
    });

    res.status(201).json({ data: record });
  })
);

export default router;
