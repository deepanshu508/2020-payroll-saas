import { Router } from "express";
import { prisma } from "../lib/prisma";
import { asyncHandler, HttpError } from "../middleware/error";
import { writeAudit, clientIp } from "../lib/audit";
import {
  istToday,
  istParts,
  istMinutesNow,
  GRACE_CUTOFF_MINUTES,
  STANDARD_WORK_MINUTES,
  HALF_DAY_MAX_MINUTES,
  parseTimeToMinutes,
  workMinutesBetween,
} from "../lib/ist";
import { z } from "zod";
import multer from "multer";
import * as XLSX from "xlsx";
import {
  RATES,
  computeSalary,
  computeSalaryFromStructure,
  computeEmployeeDeductions,
  getActiveSalaryStructureComponents,
  daysInMonth,
  slugify,
} from "../lib/salary";
import type { StructureComponent } from "../lib/salary";

const router = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024 },
});

const ATTENDANCE_STATUSES = [
  "Present",
  "Late",
  "Half Day",
  "Absent",
  "On Leave",
  "WFH",
  "Holiday",
  "Week Off",
] as const;

type AttendanceStatus = (typeof ATTENDANCE_STATUSES)[number];

function isValidDateString(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value);
}

function toMinutes(v: Date | null | undefined): number {
  return v ? Math.max(0, Math.round(v.getTime() / 60000)) : 0;
}

function minutesBetween(start: Date, end: Date): number {
  return Math.max(0, Math.round((end.getTime() - start.getTime()) / 60000));
}

// Resolve (or auto-create) the Employee record tied to the current actor so the
// web clock never throws 404/500 for an admin without a linked employee row.
async function resolveClockEmployee(tenantId: string, actor: any, explicitId?: string) {
  if (explicitId) {
    const emp = await prisma.employee.findFirst({
      where: { id: explicitId, tenantId },
    });
    if (emp) return emp;
  }

  let user: any = null;
  if (actor?.id) {
    user = await prisma.user.findFirst({
      where: { id: actor.id, tenantId },
      include: { employee: true },
    });
  }
  if (!user && actor?.name) {
    user = await prisma.user.findFirst({
      where: { tenantId, name: actor.name },
      include: { employee: true },
    });
  }

  if (user?.employee) return user.employee;

  // Try to link by email (user email or actor email).
  const email = user?.email ?? actor?.email;
  if (email) {
    const byEmail = await prisma.employee.findFirst({
      where: { tenantId, email },
    });
    if (byEmail) {
      if (user && !byEmail.userId) {
        await prisma.employee.update({
          where: { id: byEmail.id },
          data: { userId: user.id },
        });
      }
      return byEmail;
    }
  }

  // Auto-create a minimal employee row for an authenticated user so clocking
  // works end-to-end. Only do this when we have enough identity info.
  if (user) {
    const firstName = user.firstName ?? user.name?.split(" ")[0] ?? "Team";
    const lastName =
      user.lastName ?? user.name?.split(" ").slice(1).join(" ") ?? "Member";
    const employeeEmail = user.email;
    const existing = await prisma.employee.findFirst({
      where: { tenantId, employeeCode: { startsWith: "AUTO-" } },
      orderBy: { employeeCode: "desc" },
    });
    const seq = existing
      ? parseInt(existing.employeeCode.replace(/\D/g, ""), 10) || 0
      : 0;
    const code = `AUTO-${String(seq + 1).padStart(4, "0")}`;

    const created = await prisma.employee.create({
      data: {
        tenantId,
        employeeCode: code,
        firstName,
        lastName,
        email: employeeEmail,
        phone: user.phone ?? "",
        department: "Administration",
        designation: "Employee",
        location: "Remote",
        employmentType: "Full-time",
        status: "Active",
        dateOfJoining: new Date(),
        dateOfBirth: new Date("1995-01-01"),
        gender: "Not specified",
        userId: user.id,
      },
    });
    return created;
  }

  return null;
}

function rowForEmployee(emp: any, record: any, date: string) {
  return {
    id: record?.id ?? null,
    employeeId: emp.id,
    employeeCode: emp.employeeCode,
    firstName: emp.firstName,
    lastName: emp.lastName,
    email: emp.email,
    department: emp.department,
    designation: emp.designation,
    date,
    shiftName: record?.shiftName ?? "General",
    clockIn: record?.clockIn ?? null,
    clockOut: record?.clockOut ?? null,
    workMinutes: record?.workMinutes ?? 0,
    overtimeMinutes: record?.overtimeMinutes ?? 0,
    status: record?.status ?? "Not Marked",
    source: record?.source ?? null,
    notes: record?.notes ?? null,
  };
}

// GET /api/attendance?date=YYYY-MM-DD&search=&department=&status=
router.get(
  "/",
  asyncHandler(async (req, res) => {
    const tenantId = (req as any).tenantId as string;
    const date = String(req.query.date ?? istToday());
    const search = req.query.search ? String(req.query.search).trim() : "";
    const department = req.query.department ? String(req.query.department) : "";
    const statusFilter = req.query.status ? String(req.query.status) : "";

    if (!isValidDateString(date)) throw new HttpError(400, "Invalid date");

    const where: any = { tenantId, status: "Active" };
    if (department) where.department = department;
    if (search) {
      where.OR = [
        { firstName: { contains: search } },
        { lastName: { contains: search } },
        { email: { contains: search } },
        { employeeCode: { contains: search } },
      ];
    }

    const employees = await prisma.employee.findMany({
      where,
      orderBy: { employeeCode: "asc" },
    });

    const employeeIds = employees.map((e) => e.id);
    const records = await prisma.attendanceRecord.findMany({
      where: { tenantId, employeeId: { in: employeeIds }, date },
    });
    const recordByEmployee = new Map(records.map((r) => [r.employeeId, r]));

    let rows = employees.map((emp) =>
      rowForEmployee(emp, recordByEmployee.get(emp.id), date)
    );

    const summary = {
      totalActive: employees.length,
      present: rows.filter((r) => r.status === "Present").length,
      late: rows.filter((r) => r.status === "Late").length,
      halfDay: rows.filter((r) => r.status === "Half Day").length,
      onLeave: rows.filter((r) => r.status === "On Leave").length,
      absent: rows.filter((r) => r.status === "Absent").length,
      wfh: rows.filter((r) => r.status === "WFH").length,
      holiday: rows.filter((r) => r.status === "Holiday").length,
      weekOff: rows.filter((r) => r.status === "Week Off").length,
      notMarked: rows.filter((r) => r.status === "Not Marked").length,
    };

    if (statusFilter) {
      rows = rows.filter((r) => r.status === statusFilter);
    }

    res.json({ data: rows, summary, count: rows.length });
  })
);

// GET /api/attendance/my-today — the current user's live web-clock state.
router.get(
  "/my-today",
  asyncHandler(async (req, res) => {
    const tenantId = (req as any).tenantId as string;
    const actor = (req as any).actor;
    const date = istToday();

    const employee = await resolveClockEmployee(tenantId, actor);
    if (!employee) {
      return res.json({
        data: {
          employeeId: null,
          date,
          clockIn: null,
          clockOut: null,
          workMinutes: 0,
          status: "Not Marked",
          linked: false,
        },
      });
    }

    const record = await prisma.attendanceRecord.findUnique({
      where: {
        tenantId_employeeId_date: { tenantId, employeeId: employee.id, date },
      },
    });

    res.json({
      data: {
        employeeId: employee.id,
        employeeCode: employee.employeeCode,
        name: `${employee.firstName} ${employee.lastName}`.trim(),
        date,
        clockIn: record?.clockIn ?? null,
        clockOut: record?.clockOut ?? null,
        workMinutes: record?.workMinutes ?? 0,
        overtimeMinutes: record?.overtimeMinutes ?? 0,
        status: record?.status ?? "Not Marked",
        shiftName: record?.shiftName ?? "General",
        linked: true,
      },
    });
  })
);

// POST /api/attendance/clock-in — idempotent for today IST.
router.post(
  "/clock-in",
  asyncHandler(async (req, res) => {
    const tenantId = (req as any).tenantId as string;
    const actor = (req as any).actor;
    const date = istToday();

    const employee = await resolveClockEmployee(tenantId, actor, req.body?.employeeId);
    if (!employee) {
      return res.status(200).json({
        ok: false,
        status: "no_employee",
        message: "No linked employee record for this account; clock-in was not recorded.",
      });
    }

    const existing = await prisma.attendanceRecord.findUnique({
      where: {
        tenantId_employeeId_date: { tenantId, employeeId: employee.id, date },
      },
    });

    // Idempotent: never create a duplicate clock-in for today.
    if (existing?.clockIn) {
      return res.json({
        data: existing,
        alreadyClockedIn: true,
      });
    }

    const now = new Date();
    const late = istMinutesNow() > GRACE_CUTOFF_MINUTES;
    const status: AttendanceStatus = late ? "Late" : "Present";

    const record = await prisma.attendanceRecord.upsert({
      where: {
        tenantId_employeeId_date: { tenantId, employeeId: employee.id, date },
      },
      update: { clockIn: now, status, source: "web_clock" },
      create: {
        tenantId,
        employeeId: employee.id,
        date,
        clockIn: now,
        status,
        source: "web_clock",
        shiftName: "General",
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
        date,
        clockIn: record.clockIn,
        status,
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
    const date = istToday();

    const employee = await resolveClockEmployee(tenantId, actor, req.body?.employeeId);
    if (!employee) {
      return res.status(200).json({
        ok: false,
        status: "no_employee",
        message: "No linked employee record for this account.",
      });
    }

    const now = new Date();
    const existing = await prisma.attendanceRecord.findUnique({
      where: {
        tenantId_employeeId_date: { tenantId, employeeId: employee.id, date },
      },
    });

    const clockIn = existing?.clockIn ?? now;
    const workMinutes = minutesBetween(clockIn, now);
    const overtimeMinutes = Math.max(0, workMinutes - STANDARD_WORK_MINUTES);

    let status: AttendanceStatus = "Present";
    if (existing?.status === "On Leave") {
      status = "On Leave";
    } else if (existing?.clockIn) {
      const p = istParts(existing.clockIn);
      const clockInMinutes = p.hour * 60 + p.minute;
      status = clockInMinutes > GRACE_CUTOFF_MINUTES ? "Late" : "Present";
    }
    if (status !== "On Leave" && workMinutes < HALF_DAY_MAX_MINUTES) {
      status = "Half Day";
    }

    const record = await prisma.attendanceRecord.upsert({
      where: {
        tenantId_employeeId_date: { tenantId, employeeId: employee.id, date },
      },
      update: {
        clockOut: now,
        workMinutes,
        overtimeMinutes,
        status,
      },
      create: {
        tenantId,
        employeeId: employee.id,
        date,
        clockIn: existing?.clockIn ?? now,
        clockOut: now,
        workMinutes,
        overtimeMinutes,
        status,
        source: "web_clock",
        shiftName: "General",
      },
    });

    await writeAudit({
      tenantId,
      actorName: actor.name,
      actorRole: actor.role,
      action: "ATTENDANCE_CLOCK_OUT",
      entityType: "Attendance",
      entityId: record.id,
      beforeState: existing ? { clockOut: existing.clockOut } : { clockOut: null },
      afterState: { clockOut: record.clockOut, workMinutes, overtimeMinutes, status },
      ipAddress: clientIp(req),
    });

    res.json({ data: record });
  })
);

const markSchema = z.object({
  employeeId: z.string().min(1).optional(),
  employeeIds: z.array(z.string()).optional(),
  date: z.string(),
  status: z.string().default("Present"),
  shiftName: z.string().optional(),
  clockInTime: z.string().optional(),
  clockOutTime: z.string().optional(),
  notes: z.string().optional(),
});

// Compute work/overtime minutes from optional "HH:MM" clock strings.
function computeMinutes(status: string, clockInTime?: string, clockOutTime?: string) {
  let workMinutes = 0;
  if (clockInTime && clockOutTime) {
    workMinutes = workMinutesBetween(clockInTime, clockOutTime);
  } else if (clockInTime) {
    workMinutes = parseTimeToMinutes(clockInTime) ?? 0;
  }
  const overtimeMinutes = Math.max(0, workMinutes - STANDARD_WORK_MINUTES);
  return { workMinutes, overtimeMinutes };
}

async function upsertAttendance(params: {
  tenantId: string;
  employeeId: string;
  date: string;
  status: string;
  shiftName: string;
  clockInTime?: string;
  clockOutTime?: string;
  notes?: string;
  source: string;
}) {
  const { tenantId, employeeId, date, status, shiftName, clockInTime, clockOutTime, notes, source } = params;
  const { workMinutes, overtimeMinutes } = computeMinutes(status, clockInTime, clockOutTime);

  // Only persist clock instants when both boundary times are provided; otherwise
  // derive DateTimes from the IST wall-clock times on the given date.
  let clockIn: Date | null = null;
  let clockOut: Date | null = null;
  if (clockInTime) {
    clockIn = istDateTimeFromTime(date, clockInTime);
  }
  if (clockOutTime) {
    clockOut = istDateTimeFromTime(date, clockOutTime);
  }

  const data = {
    shiftName,
    clockIn,
    clockOut,
    workMinutes,
    overtimeMinutes,
    status,
    source,
    notes: notes ?? null,
  };

  return prisma.attendanceRecord.upsert({
    where: { tenantId_employeeId_date: { tenantId, employeeId, date } },
    update: data,
    create: { tenantId, employeeId, date, ...data },
  });
}

// Convert a "YYYY-MM-DD" + "HH:MM" pair into a Date instant (interpreted in IST).
function istDateTimeFromTime(date: string, time: string): Date {
  const minutes = parseTimeToMinutes(time);
  const hh = minutes === null ? 0 : Math.floor(minutes / 60);
  const mm = minutes === null ? 0 : minutes % 60;
  const [y, m, d] = date.split("-").map(Number);
  // Build the UTC instant corresponding to the IST wall-clock: IST = UTC + 5:30.
  return new Date(Date.UTC(y, m - 1, d, hh - 5, mm - 30, 0, 0));
}

// POST /api/attendance — mark / regularize a single employee.
router.post(
  "/",
  asyncHandler(async (req, res) => {
    const tenantId = (req as any).tenantId as string;
    const actor = (req as any).actor;
    const data = markSchema.parse(req.body);

    if (!data.employeeId) throw new HttpError(400, "employeeId is required");
    if (!isValidDateString(data.date)) throw new HttpError(400, "Invalid date");
    if (!ATTENDANCE_STATUSES.includes(data.status as AttendanceStatus)) {
      throw new HttpError(400, "Invalid status");
    }

    const emp = await prisma.employee.findFirst({
      where: { id: data.employeeId, tenantId },
    });
    if (!emp) throw new HttpError(404, "Employee not found");

    const record = await upsertAttendance({
      tenantId,
      employeeId: emp.id,
      date: data.date,
      status: data.status,
      shiftName: data.shiftName ?? "General",
      clockInTime: data.clockInTime,
      clockOutTime: data.clockOutTime,
      notes: data.notes,
      source: "hr_admin",
    });

    await writeAudit({
      tenantId,
      actorName: actor.name,
      actorRole: actor.role,
      action: "ATTENDANCE_REGULARIZED",
      entityType: "Attendance",
      entityId: record.id,
      afterState: {
        employee: `${emp.firstName} ${emp.lastName}`,
        date: data.date,
        status: data.status,
      },
      ipAddress: clientIp(req),
    });

    res.status(201).json({ data: record });
  })
);

// POST /api/attendance/bulk-mark — mark multiple employees for one date.
router.post(
  "/bulk-mark",
  asyncHandler(async (req, res) => {
    const tenantId = (req as any).tenantId as string;
    const actor = (req as any).actor;
    const data = markSchema.parse(req.body);

    const employeeIds = data.employeeIds ?? (data.employeeId ? [data.employeeId] : []);
    if (employeeIds.length === 0) throw new HttpError(400, "employeeIds is required");
    if (!isValidDateString(data.date)) throw new HttpError(400, "Invalid date");
    if (!ATTENDANCE_STATUSES.includes(data.status as AttendanceStatus)) {
      throw new HttpError(400, "Invalid status");
    }

    const employees = await prisma.employee.findMany({
      where: { tenantId, id: { in: [...new Set(employeeIds)] } },
      select: { id: true },
    });
    const validIds = employees.map((e) => e.id);

    const records = [];
    for (const id of validIds) {
      const record = await upsertAttendance({
        tenantId,
        employeeId: id,
        date: data.date,
        status: data.status,
        shiftName: data.shiftName ?? "General",
        clockInTime: data.clockInTime,
        clockOutTime: data.clockOutTime,
        notes: data.notes,
        source: "bulk_import",
      });
      records.push(record);
    }

    await writeAudit({
      tenantId,
      actorName: actor.name,
      actorRole: actor.role,
      action: "ATTENDANCE_BULK_MARKED",
      entityType: "Attendance",
      afterState: { date: data.date, status: data.status, count: records.length },
      ipAddress: clientIp(req),
    });

    res.status(201).json({ data: records, count: records.length });
  })
);

const markAllPresentSchema = z.object({
  date: z.string(),
  force: z.boolean().optional().default(false),
});

// POST /api/attendance/mark-all-present — mark every active employee present.
router.post(
  "/mark-all-present",
  asyncHandler(async (req, res) => {
    const tenantId = (req as any).tenantId as string;
    const actor = (req as any).actor;
    const { date, force } = markAllPresentSchema.parse(req.body);

    if (!isValidDateString(date)) throw new HttpError(400, "Invalid date");

    const employees = await prisma.employee.findMany({
      where: { tenantId, status: "Active" },
      select: { id: true },
    });
    const employeeIds = employees.map((e) => e.id);

    const existing = await prisma.attendanceRecord.findMany({
      where: { tenantId, employeeId: { in: employeeIds }, date },
      select: { employeeId: true, status: true },
    });
    const statusByEmployee = new Map(existing.map((r) => [r.employeeId, r.status]));

    let marked = 0;
    let skipped = 0;

    for (const id of employeeIds) {
      const current = statusByEmployee.get(id);
      if (!force && (current === "On Leave" || current === "Absent")) {
        skipped += 1;
        continue;
      }
      await prisma.attendanceRecord.upsert({
        where: { tenantId_employeeId_date: { tenantId, employeeId: id, date } },
        update: { status: "Present", source: "hr_admin", shiftName: "General" },
        create: {
          tenantId,
          employeeId: id,
          date,
          status: "Present",
          source: "hr_admin",
          shiftName: "General",
        },
      });
      marked += 1;
    }

    await writeAudit({
      tenantId,
      actorName: actor.name,
      actorRole: actor.role,
      action: "ATTENDANCE_MARK_ALL_PRESENT",
      entityType: "Attendance",
      afterState: { date, marked, skipped },
      ipAddress: clientIp(req),
    });

    res.json({ ok: true, marked, skipped });
  })
);

// GET /api/attendance/monthly?month=YYYY-MM — per-employee monthly roll-up.
router.get(
  "/monthly",
  asyncHandler(async (req, res) => {
    const tenantId = (req as any).tenantId as string;
    const month = String(req.query.month ?? istToday().slice(0, 7));
    if (!/^\d{4}-\d{2}$/.test(month)) throw new HttpError(400, "Invalid month");

    const [y, m] = month.split("-").map(Number);
    const totalDaysInMonth = new Date(y, m, 0).getDate();

    const employees = await prisma.employee.findMany({
      where: { tenantId, status: "Active" },
      orderBy: { employeeCode: "asc" },
    });
    const employeeIds = employees.map((e) => e.id);

    const records = await prisma.attendanceRecord.findMany({
      where: {
        tenantId,
        employeeId: { in: employeeIds },
        date: { startsWith: month },
      },
    });

    const byEmployee = new Map<string, any[]>();
    for (const r of records) {
      const list = byEmployee.get(r.employeeId) ?? [];
      list.push(r);
      byEmployee.set(r.employeeId, list);
    }

    const rows = employees.map((emp) => {
      const list = byEmployee.get(emp.id) ?? [];
      const presentDays = list.filter((r) => r.status === "Present").length;
      const lateDays = list.filter((r) => r.status === "Late").length;
      const halfDays = list.filter((r) => r.status === "Half Day").length;
      const wfhDays = list.filter((r) => r.status === "WFH").length;
      const onLeaveDays = list.filter((r) => r.status === "On Leave").length;
      const absentDays = list.filter((r) => r.status === "Absent").length;
      const totalWorkMinutes = list.reduce((s, r) => s + (r.workMinutes ?? 0), 0);
      const totalOvertimeMinutes = list.reduce((s, r) => s + (r.overtimeMinutes ?? 0), 0);
      const paidDays = Math.max(
        0,
        totalDaysInMonth - absentDays - halfDays * 0.5
      );

      return {
        employeeId: emp.id,
        employeeCode: emp.employeeCode,
        name: `${emp.firstName} ${emp.lastName}`.trim(),
        department: emp.department,
        designation: emp.designation,
        totalDaysInMonth,
        presentDays,
        lateDays,
        halfDays,
        wfhDays,
        onLeaveDays,
        absentDays,
        lopDays: absentDays + halfDays * 0.5,
        paidDays,
        totalWorkHours: Math.round((totalWorkMinutes / 60) * 100) / 100,
        overtimeHours: Math.round((totalOvertimeMinutes / 60) * 100) / 100,
      };
    });

    res.json({ data: rows, month, count: rows.length });
  })
);

// DELETE /api/attendance/bulk — clear attendance by date, month, or (month +
// employeeId). Clearing a month also removes the imported MonthlyAttendanceSummary
// rows so uploaded sheets can be cleanly reset.
router.delete(
  "/bulk",
  asyncHandler(async (req, res) => {
    const tenantId = (req as any).tenantId as string;
    const actor = (req as any).actor;
    const { date, month, employeeId } = z
      .object({
        date: z.string().optional(),
        month: z.string().optional(),
        employeeId: z.string().optional(),
      })
      .parse(req.body ?? {});

    if (!date && !month) {
      throw new HttpError(400, "Provide either `date` or `month`");
    }
    if (date && !isValidDateString(date)) throw new HttpError(400, "Invalid date");
    if (month && !/^\d{4}-\d{2}$/.test(month)) throw new HttpError(400, "Invalid month");

    let deletedCount = 0;
    let summaryDeleted = 0;

    await prisma.$transaction(async (tx) => {
      const where: any = { tenantId };
      if (date) where.date = date;
      else if (month) where.date = { startsWith: month };
      if (employeeId) where.employeeId = employeeId;

      const daily = await tx.attendanceRecord.deleteMany({ where });
      deletedCount = daily.count;

      if (month) {
        const summary = await tx.monthlyAttendanceSummary.deleteMany({
          where: { tenantId, month, ...(employeeId ? { employeeId } : {}) },
        });
        summaryDeleted = summary.count;
      }
    });

    await writeAudit({
      tenantId,
      actorName: actor.name,
      actorRole: actor.role,
      action: "ATTENDANCE_BULK_DELETED",
      entityType: "Attendance",
      afterState: { date, month, employeeId, deletedCount, summaryDeleted },
      ipAddress: clientIp(req),
    });

    res.json({ ok: true, deletedCount, summaryDeleted });
  })
);

// DELETE /api/attendance/:id — delete a single attendance entry (HR Admin).
router.delete(
  "/:id",
  asyncHandler(async (req, res) => {
    const tenantId = (req as any).tenantId as string;
    const actor = (req as any).actor;

    const existing = await prisma.attendanceRecord.findFirst({
      where: { id: req.params.id, tenantId },
    });
    if (!existing) throw new HttpError(404, "Attendance record not found");

    await prisma.attendanceRecord.delete({ where: { id: existing.id } });

    await writeAudit({
      tenantId,
      actorName: actor.name,
      actorRole: actor.role,
      action: "ATTENDANCE_DELETED",
      entityType: "Attendance",
      entityId: existing.id,
      beforeState: {
        employeeId: existing.employeeId,
        date: existing.date,
        status: existing.status,
      },
      ipAddress: clientIp(req),
    });

    res.json({ ok: true });
  })
);

const resetSchema = z.object({
  employeeId: z.string().min(1),
  date: z.string(),
});

// POST /api/attendance/reset — clear an entry back to "Not Marked".
router.post(
  "/reset",
  asyncHandler(async (req, res) => {
    const tenantId = (req as any).tenantId as string;
    const actor = (req as any).actor;
    const { employeeId, date } = resetSchema.parse(req.body);

    if (!isValidDateString(date)) throw new HttpError(400, "Invalid date");

    const existing = await prisma.attendanceRecord.findUnique({
      where: { tenantId_employeeId_date: { tenantId, employeeId, date } },
    });

    if (existing) {
      await prisma.attendanceRecord.delete({ where: { id: existing.id } });
    }

    await writeAudit({
      tenantId,
      actorName: actor.name,
      actorRole: actor.role,
      action: "ATTENDANCE_RESET",
      entityType: "Attendance",
      entityId: existing?.id,
      beforeState: existing
        ? { employeeId, date, status: existing.status }
        : { employeeId, date, status: "Not Marked" },
      afterState: { employeeId, date, status: "Not Marked" },
      ipAddress: clientIp(req),
    });

    res.json({ ok: true, status: "Not Marked" });
  })
);

// ---------------------------- Sheet import ----------------------------

type RawRow = Record<string, any>;

interface ImportEntry {
  empCode: string;
  name: string;
  doj: string | null;
  agency: string;
  month: string;
  paidDays: number;
}

const MONTH_NUMBERS: Record<string, string> = {
  january: "01", february: "02", march: "03", april: "04", may: "05",
  june: "06", july: "07", august: "08", september: "09", october: "10",
  november: "11", december: "12",
};

function pad2(n: number | string): string {
  return String(n).padStart(2, "0");
}

function excelSerialToDate(serial: number): Date | null {
  if (!isFinite(serial) || serial <= 0) return null;
  const d = new Date(Math.round((serial - 25569) * 86400 * 1000));
  return isNaN(d.getTime()) ? null : d;
}

// Parse DOJ from Excel serial, YYYY-MM-DD or DD-MM-YYYY into "YYYY-MM-DD".
function parseDateValue(v: unknown): string | null {
  if (v === null || v === undefined) return null;
  if (typeof v === "number") {
    const d = excelSerialToDate(v);
    return d ? d.toISOString().slice(0, 10) : null;
  }
  const s = String(v).trim();
  if (!s) return null;
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  const m = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})/);
  if (m) return `${m[3]}-${pad2(m[2])}-${pad2(m[1])}`;
  const num = Number(s);
  if (!isNaN(num) && num > 20000 && num < 60000) {
    const d = excelSerialToDate(num);
    return d ? d.toISOString().slice(0, 10) : null;
  }
  return null;
}

// Parse "Salary Of (Month)" into "YYYY-MM", with fallback to defaultMonth.
function parseMonthValue(v: unknown, fallback?: string): string | null {
  if (v === null || v === undefined || v === "") return fallback ?? null;
  if (typeof v === "number") {
    const d = excelSerialToDate(v);
    return d
      ? `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}`
      : (fallback ?? null);
  }
  const s = String(v).trim();
  if (!s) return fallback ?? null;
  const m = s.match(/^(\d{4})-(\d{2})/);
  if (m) return `${m[1]}-${m[2]}`;
  const named = s.match(/^([A-Za-z]+)\s+(\d{4})/);
  if (named) {
    const key = MONTH_NUMBERS[named[1].toLowerCase()];
    if (key) return `${named[2]}-${key}`;
  }
  const num = Number(s);
  if (!isNaN(num) && num > 20000 && num < 60000) {
    const d = excelSerialToDate(num);
    return d
      ? `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}`
      : (fallback ?? null);
  }
  return fallback ?? null;
}

function findHeaderKey(row: RawRow, patterns: RegExp[]): string | null {
  for (const key of Object.keys(row)) {
    const k = key.trim().toLowerCase();
    for (const p of patterns) {
      if (p.test(k)) return key;
    }
  }
  return null;
}

function cellValue(row: RawRow, patterns: RegExp[]): unknown {
  const key = findHeaderKey(row, patterns);
  return key ? row[key] : undefined;
}

function toFloat(v: unknown): number | null {
  if (v === null || v === undefined || v === "") return null;
  const n = parseFloat(String(v).replace(/[^0-9.\-]/g, ""));
  return isNaN(n) ? null : n;
}

function splitName(fullName: string): { firstName: string; lastName: string } {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return { firstName: "", lastName: "" };
  return { firstName: parts[0], lastName: parts.slice(1).join(" ") };
}

function salaryForImport(ctc: number, components: StructureComponent[] | null) {
  if (components && components.length > 0) {
    return computeSalaryFromStructure(ctc, components);
  }
  return computeSalary(ctc);
}

// POST /api/attendance/import-sheet — parse an uploaded agency/attendance sheet
// (2020 Nov.xlsx, .xlsx/.xls/.csv), upsert employees, store monthly paid-days
// summaries and immediately return payroll calculations for every row.
router.post(
  "/import-sheet",
  upload.single("file"),
  asyncHandler(async (req, res) => {
    const tenantId = (req as any).tenantId as string;
    const tenant = (req as any).tenant;
    const actor = (req as any).actor;

    const rawMonth = (req.body?.defaultMonth ?? req.query?.defaultMonth) as
      | string
      | undefined;
    const defaultMonth =
      typeof rawMonth === "string" && /^\d{4}-\d{2}$/.test(rawMonth)
        ? rawMonth
        : istToday().slice(0, 7);

    if (!req.file) throw new HttpError(400, "No file uploaded");

    let rows: RawRow[] = [];
    try {
      const wb = XLSX.read(req.file.buffer, { type: "buffer", cellDates: false });
      const sheetName = wb.SheetNames[0];
      if (!sheetName) throw new Error("empty workbook");
      rows = XLSX.utils.sheet_to_json<RawRow>(wb.Sheets[sheetName], {
        defval: "",
      });
    } catch {
      throw new HttpError(400, "Could not parse file — upload a valid .xlsx/.xls/.csv");
    }

    if (rows.length === 0) throw new HttpError(400, "No data rows found in sheet");

    // 1. Normalize every row into a typed entry.
    const entries: ImportEntry[] = [];
    for (const row of rows) {
      const empCode = String(cellValue(row, [/\b(code|emp\s*code|employee\s*code)\b/]) ?? "").trim();
      const name = String(
        cellValue(row, [/^name$/, /^employee\s*name$/, /^employee$/]) ?? ""
      ).trim();
      if (!empCode && !name) continue;

      const doj = parseDateValue(
        cellValue(row, [/\bdoj\b/, /date\s*of\s*joining/, /joining\s*date/])
      );
      const agency =
        String(cellValue(row, [/agency/, /department/, /company/]) ?? "").trim() ||
        "Operations";
      const month = parseMonthValue(
        cellValue(row, [/salary\s*of/, /\bmonth\b/]),
        defaultMonth
      );
      const paidRaw = toFloat(cellValue(row, [/paid\s*days/, /paid/]));
      // Blank / unparseable paid days => full month (no LOP).
      const totalDays = daysInMonth(month ?? defaultMonth);
      const paidDays =
        paidRaw === null ? totalDays : Math.max(0, Math.min(paidRaw, totalDays));

      entries.push({
        empCode: empCode || `AUTO-${slugify(name) || "employee"}`,
        name: name || empCode || "Employee",
        doj,
        agency,
        month: month ?? defaultMonth,
        paidDays,
      });
    }

    if (entries.length === 0) throw new HttpError(400, "No recognizable rows found");

    const components = await getActiveSalaryStructureComponents(tenantId);
    const cleanDomain = (tenant?.domain ?? "company.in").replace(/^https?:\/\//, "");

    // 2. Upsert employees by Employee Code (deduped across both months).
    const uniqueCodes = [...new Set(entries.map((e) => e.empCode))];
    const empMap = new Map<string, { employee: any; salary: any; hasStructure: boolean }>();

    for (const code of uniqueCodes) {
      const entry = entries.find((e) => e.empCode === code)!;
      const { firstName, lastName } = splitName(entry.name);
      const doj = entry.doj ? new Date(entry.doj) : new Date();
      const department = entry.agency || "Operations";

      const existing = await prisma.employee.findUnique({
        where: { tenantId_employeeCode: { tenantId, employeeCode: code } },
        include: { salary: true },
      });

      if (existing) {
        const updated = await prisma.employee.update({
          where: { id: existing.id },
          data: { firstName, lastName, dateOfJoining: doj, department, status: "Active" },
          include: { salary: true },
        });
        empMap.set(code, {
          employee: updated,
          salary: updated.salary ?? salaryForImport(updated.annualCtc ?? 0, components),
          hasStructure: Boolean(updated.salary),
        });
      } else {
        const salary = salaryForImport(0, components);
        const created = await prisma.employee.create({
          data: {
            tenantId,
            employeeCode: code,
            firstName,
            lastName,
            email: `${slugify(entry.name) || "employee"}.${code}@${cleanDomain}`,
            phone: "",
            department,
            designation: "Operations",
            location: "",
            employmentType: "Full-time",
            status: "Active",
            dateOfJoining: doj,
            dateOfBirth: new Date("1995-01-01"),
            gender: "Not specified",
            annualCtc: 0,
          },
        });
        await prisma.salary.create({
          data: { employeeId: created.id, tenantId, ...salary },
        });
        empMap.set(code, {
          employee: created,
          salary,
          hasStructure: true,
        });
      }
    }

    // 3. Upsert MonthlyAttendanceSummary for each (employee, month) pair.
    for (const entry of entries) {
      const mapped = empMap.get(entry.empCode);
      if (!mapped) continue;
      const totalDays = daysInMonth(entry.month);
      const paidDays = Math.max(0, Math.min(entry.paidDays, totalDays));
      const lopDays = Math.max(0, Math.round((totalDays - paidDays) * 100) / 100);
      const halfDays = Math.abs(paidDays - Math.round(paidDays)) === 0.5 ? 1 : 0;

      await prisma.monthlyAttendanceSummary.upsert({
        where: {
          tenantId_employeeId_month: {
            tenantId,
            employeeId: mapped.employee.id,
            month: entry.month,
          },
        },
        update: {
          paidDays,
          totalMonthDays: totalDays,
          lopDays,
          halfDays,
          source: "import",
        },
        create: {
          tenantId,
          employeeId: mapped.employee.id,
          month: entry.month,
          paidDays,
          totalMonthDays: totalDays,
          lopDays,
          halfDays,
          source: "import",
        },
      });
    }

    // 4. Build the instant calculation rows grouped by month.
    const calcRows: any[] = [];
    for (const entry of entries) {
      const mapped = empMap.get(entry.empCode);
      if (!mapped) continue;
      const salary = mapped.salary ?? {};
      const annualCtc = salary.annualCTC ?? mapped.employee.annualCtc ?? 0;
      const monthlyGross = salary.grossMonthly ?? 0;
      const basic = salary.basic ?? 0;
      const totalDays = daysInMonth(entry.month);
      const paidDays = Math.max(0, Math.min(entry.paidDays, totalDays));
      const lopDays = Math.max(0, Math.round((totalDays - paidDays) * 100) / 100);
      const earnedGross = Math.round((monthlyGross * paidDays) / totalDays);

      let pf = Math.round(Math.min(basic, RATES.pfWageCeiling) * RATES.pfEmployee);
      let esic = 0;
      let pt = 0;
      let tds = 0;
      if (components && components.length > 0) {
        const d = computeEmployeeDeductions(monthlyGross, basic, components);
        pf = d.epf;
        esic = d.esic;
        pt = d.pt;
        tds = d.tds;
      }
      const totalDeductions = pf + esic + pt + tds;
      const netPay = Math.max(0, earnedGross - totalDeductions);

      calcRows.push({
        empCode: entry.empCode,
        name: entry.name,
        doj: entry.doj,
        department: entry.agency || "Operations",
        month: entry.month,
        totalDays,
        paidDays,
        lopDays,
        annualCtc,
        monthlyGross,
        earnedGross,
        pf,
        esic,
        pt,
        tds,
        netPay,
        hasSalaryStructure: mapped.hasStructure,
      });
    }

    const monthsDetected = [...new Set(calcRows.map((r) => r.month))].sort();
    const totalGross = calcRows.reduce((s, r) => s + r.earnedGross, 0);
    const totalNetPay = calcRows.reduce((s, r) => s + r.netPay, 0);
    const totalLopDays = calcRows.reduce((s, r) => s + r.lopDays, 0);

    await writeAudit({
      tenantId,
      actorName: actor.name,
      actorRole: actor.role,
      action: "ATTENDANCE_SHEET_IMPORTED",
      entityType: "Attendance",
      afterState: {
        employeesSynced: uniqueCodes.length,
        rowsProcessed: entries.length,
        monthsDetected,
      },
      ipAddress: clientIp(req),
    });

    res.json({
      ok: true,
      monthsDetected,
      employeesSynced: uniqueCodes.length,
      rowsProcessed: entries.length,
      summary: { totalGross, totalNetPay, totalLopDays },
      rows: calcRows,
    });
  })
);

export default router;
