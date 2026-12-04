import { Router } from "express";
import jwt from "jsonwebtoken";
import { prisma } from "../lib/prisma";
import { asyncHandler, HttpError } from "../middleware/error";
import { config } from "../config";
import { verifyPassword } from "../lib/password";
import { writeAudit, clientIp } from "../lib/audit";

const router = Router();

// Demo credentials used by the 1-click role login buttons.
const DEMO_USERS: Record<string, { email: string; password: string }> = {
  HR_ADMIN: { email: "Salaryslips@2020technologies.in", password: "demo1234" },
  PAYROLL_MANAGER: {
    email: "priyanka@2020technologies.in",
    password: "demo1234",
  },
  EMPLOYEE: { email: "ananya@2020technologies.in", password: "demo1234" },
};

// POST /api/auth/login
router.post(
  "/login",
  asyncHandler(async (req, res) => {
    const { email, password, role } = req.body ?? {};

    const loginEmail =
      email || (role && DEMO_USERS[role] ? DEMO_USERS[role].email : undefined);
    const loginPassword =
      password ||
      (role && DEMO_USERS[role] ? DEMO_USERS[role].password : undefined);

    if (!loginEmail || !loginPassword) {
      throw new HttpError(400, "Email and password are required");
    }

    const user = await prisma.user.findUnique({
      where: { email: loginEmail },
      include: { tenant: true },
    });

    if (!user) throw new HttpError(401, "Invalid email or password");

    const passwordOk = user.passwordHash
      ? verifyPassword(loginPassword, user.passwordHash)
      : loginPassword === "demo1234";

    if (!passwordOk) throw new HttpError(401, "Invalid email or password");

    const token = jwt.sign(
      {
        sub: user.id,
        tenantId: user.tenantId,
        name: user.name,
        email: user.email,
        role: user.role,
      },
      config.jwtSecret,
      { expiresIn: config.jwtExpiresIn } as jwt.SignOptions
    );

    await writeAudit({
      tenantId: user.tenantId,
      actorName: user.name,
      actorRole: user.role,
      action: "AUTH_LOGIN",
      entityType: "User",
      entityId: user.id,
      afterState: { email: user.email, role: user.role },
      ipAddress: clientIp(req),
    });

    res.json({
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
      tenant: {
        id: user.tenant.id,
        name: user.tenant.name,
        domain: user.tenant.domain,
        plan: user.tenant.plan,
      },
    });
  })
);

// POST /api/auth/logout
router.post(
  "/logout",
  asyncHandler(async (req, res) => {
    const actor = (req as any).actor;
    await writeAudit({
      tenantId: (req as any).tenantId,
      actorName: actor.name,
      actorRole: actor.role,
      action: "AUTH_LOGOUT",
      entityType: "User",
      entityId: actor.id ?? undefined,
      ipAddress: clientIp(req),
    });
    res.json({ ok: true });
  })
);

// GET /api/auth/me
router.get(
  "/me",
  asyncHandler(async (req, res) => {
    const actor = (req as any).actor;
    if (!actor.id) throw new HttpError(401, "Not authenticated");

    const user = await prisma.user.findUnique({
      where: { id: actor.id },
      include: { tenant: true },
    });
    if (!user) throw new HttpError(401, "Not authenticated");

    res.json({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
      tenant: {
        id: user.tenant.id,
        name: user.tenant.name,
        domain: user.tenant.domain,
        plan: user.tenant.plan,
      },
    });
  })
);

export default router;
