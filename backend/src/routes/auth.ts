import { Router } from "express";
import jwt from "jsonwebtoken";
import { prisma } from "../lib/prisma";
import { asyncHandler, HttpError } from "../middleware/error";
import { config } from "../config";
import { hashPassword, verifyPassword } from "../lib/password";
import { sendMail, isSmtpConfigured } from "../lib/mailer";
import { writeAudit, clientIp } from "../lib/audit";

const router = Router();

// The single authorised sign-in identity for this deployment.
const ALLOWED_ADMIN_EMAIL = "deepanshu.verma@2020technologies.in";

function normalizeEmail(email: unknown): string {
  return String(email ?? "").trim().toLowerCase();
}

// Build the session/JWT + payload shared by login and reset-password.
function sessionFor(user: any) {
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

  return {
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
  };
}

// POST /api/auth/login
router.post(
  "/login",
  asyncHandler(async (req, res) => {
    const { email, password } = req.body ?? {};
    const loginEmail = normalizeEmail(email);
    const loginPassword = String(password ?? "");

    if (!loginEmail || !loginPassword) {
      throw new HttpError(400, "Email and password are required");
    }

    if (loginEmail !== ALLOWED_ADMIN_EMAIL) {
      throw new HttpError(
        403,
        "Access restricted. Only authorized admin email can sign in."
      );
    }

    const user = await prisma.user.findFirst({
      where: { email: { equals: loginEmail, mode: "insensitive" } },
      include: { tenant: true },
    });

    if (!user) throw new HttpError(401, "Invalid email or password");

    const passwordOk = user.passwordHash
      ? verifyPassword(loginPassword, user.passwordHash)
      : false;

    if (!passwordOk) throw new HttpError(401, "Invalid email or password");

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

    res.json(sessionFor(user));
  })
);

// POST /api/auth/forgot-password — send a 6-digit OTP to the admin email.
router.post(
  "/forgot-password",
  asyncHandler(async (req, res) => {
    const email = normalizeEmail((req.body ?? {}).email);
    if (email !== ALLOWED_ADMIN_EMAIL) {
      throw new HttpError(
        403,
        "Access restricted. Only authorized admin email can sign in."
      );
    }

    const user = await prisma.user.findFirst({
      where: { email: { equals: email, mode: "insensitive" } },
    });
    if (!user) throw new HttpError(404, "Account not found");

    if (!isSmtpConfigured()) {
      throw new HttpError(500, "Email service is not configured");
    }

    const otp = String(Math.floor(100000 + Math.random() * 900000));
    const resetOtpHash = hashPassword(otp);
    const resetOtpExpiresAt = new Date(Date.now() + 10 * 60 * 1000);

    await prisma.user.update({
      where: { id: user.id },
      data: { resetOtpHash, resetOtpExpiresAt },
    });

    await sendMail({
      to: email,
      subject: "Your password reset OTP",
      html: `<p>Your password reset OTP is <strong>${otp}</strong>.</p><p>It is valid for 10 minutes. If you did not request this, you can safely ignore this email.</p>`,
    });

    res.json({ ok: true, message: "OTP sent to your email" });
  })
);

// POST /api/auth/reset-password — verify OTP and set a new password.
router.post(
  "/reset-password",
  asyncHandler(async (req, res) => {
    const { email, otp, newPassword } = req.body ?? {};
    const resetEmail = normalizeEmail(email);

    if (resetEmail !== ALLOWED_ADMIN_EMAIL) {
      throw new HttpError(
        403,
        "Access restricted. Only authorized admin email can sign in."
      );
    }
    if (!otp || !newPassword) {
      throw new HttpError(400, "OTP and new password are required");
    }

    const user = await prisma.user.findFirst({
      where: { email: { equals: resetEmail, mode: "insensitive" } },
      include: { tenant: true },
    });
    if (!user) throw new HttpError(404, "Account not found");

    if (!user.resetOtpHash || !user.resetOtpExpiresAt) {
      throw new HttpError(400, "No password reset request found");
    }
    if (user.resetOtpExpiresAt.getTime() < Date.now()) {
      throw new HttpError(400, "OTP has expired");
    }
    if (!verifyPassword(String(otp), user.resetOtpHash)) {
      throw new HttpError(400, "Invalid OTP");
    }

    const updated = await prisma.user.update({
      where: { id: user.id },
      data: {
        passwordHash: hashPassword(String(newPassword)),
        resetOtpHash: null,
        resetOtpExpiresAt: null,
      },
    });

    const session = sessionFor({ ...updated, tenant: user.tenant });

    await writeAudit({
      tenantId: updated.tenantId,
      actorName: updated.name,
      actorRole: updated.role,
      action: "AUTH_PASSWORD_RESET",
      entityType: "User",
      entityId: updated.id,
      ipAddress: clientIp(req),
    });

    res.json(session);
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
