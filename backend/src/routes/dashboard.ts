import { Router } from "express";
import { prisma } from "../lib/prisma";
import { asyncHandler } from "../middleware/error";
import { istToday, istParts } from "../lib/ist";

const router = Router();

// GET /api/dashboard/summary — live KPIs for the current tenant.
router.get(
  "/summary",
  asyncHandler(async (req, res) => {
    const tenantId = (req as any).tenantId as string;
    const today = istToday();
    const todayParts = istParts();
    const month = today.slice(0, 7);

    const [
      activeHeadcount,
      employees,
      latestRun,
      pendingLeave,
      holidays,
      birthdays,
      statutoryDue,
      statutoryTotal,
    ] = await Promise.all([
      prisma.employee.count({ where: { tenantId, status: "Active" } }),
      prisma.employee.findMany({
        where: { tenantId, status: "Active" },
        select: {
          id: true,
          firstName: true,
          lastName: true,
          department: true,
          dateOfBirth: true,
        },
      }),
      prisma.payrollRun.findFirst({
        where: { tenantId, status: { in: ["Paid", "Completed"] } },
        orderBy: { month: "desc" },
        select: { netPay: true, period: true, month: true },
      }),
      prisma.leaveRequest.count({
        where: { tenantId, status: "Pending" },
      }),
      prisma.holiday.findMany({
        where: { tenantId, date: { gte: new Date(today) } },
        orderBy: { date: "asc" },
        take: 5,
        select: { id: true, name: true, date: true, type: true },
      }),
      prisma.employee.findMany({
        where: { tenantId, status: "Active" },
        select: {
          id: true,
          firstName: true,
          lastName: true,
          department: true,
          dateOfBirth: true,
        },
      }),
      prisma.statutoryFiling.count({
        where: { tenantId, status: "Due" },
      }),
      prisma.statutoryFiling.count({ where: { tenantId } }),
    ]);

    const employeeIds = employees.map((e) => e.id);
    const records = await prisma.attendanceRecord.findMany({
      where: { tenantId, employeeId: { in: employeeIds }, date: today },
      select: { status: true },
    });

    const present = records.filter((r) => r.status === "Present").length;
    const late = records.filter((r) => r.status === "Late").length;
    const onLeave = records.filter((r) => r.status === "On Leave").length;
    const absent = records.filter((r) => r.status === "Absent").length;
    const wfh = records.filter((r) => r.status === "WFH").length;

    // Upcoming birthdays: next occurrence of each employee's birth month/day.
    const now = new Date();
    const upcomingBirthdays = birthdays
      .map((b) => {
        const dob = b.dateOfBirth ? new Date(b.dateOfBirth) : null;
        if (!dob || isNaN(dob.getTime())) return null;
        const next = new Date(
          now.getFullYear(),
          dob.getMonth(),
          dob.getDate()
        );
        if (next < new Date(today)) {
          next.setFullYear(next.getFullYear() + 1);
        }
        const diffDays = Math.round(
          (next.getTime() - new Date(today).getTime()) / 86400000
        );
        if (diffDays < 0 || diffDays > 60) return null;
        return {
          id: b.id,
          name: `${b.firstName} ${b.lastName}`.trim(),
          department: b.department,
          date: next.toISOString().slice(0, 10),
          inDays: diffDays,
        };
      })
      .filter(Boolean)
      .sort((a: any, b: any) => a.inDays - b.inDays)
      .slice(0, 5);

    const upcomingHolidays = holidays.map((h) => ({
      id: h.id,
      name: h.name,
      date: h.date.toISOString().slice(0, 10),
      type: h.type,
    }));

    res.json({
      data: {
        date: today,
        month,
        activeHeadcount,
        latestMonthlyNetPayroll: latestRun?.netPay ?? 0,
        latestPayrollPeriod: latestRun?.period ?? null,
        latestPayrollMonth: latestRun?.month ?? null,
        attendance: {
          present,
          late,
          onLeave,
          absent,
          wfh,
          total: employeeIds.length,
        },
        pendingApprovals: pendingLeave,
        statutory: { due: statutoryDue, total: statutoryTotal },
        upcomingBirthdays,
        upcomingHolidays,
        dayOfMonth: todayParts.day,
      },
    });
  })
);

export default router;
