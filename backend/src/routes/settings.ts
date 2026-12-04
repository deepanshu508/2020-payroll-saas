import { Router } from "express";
import { asyncHandler, HttpError } from "../middleware/error";
import { writeAudit, clientIp } from "../lib/audit";
import { sendMail, isSmtpConfigured } from "../lib/mailer";
import { config } from "../config";
import { z } from "zod";

const router = Router();

const testEmailSchema = z.object({
  to: z.string().email("Invalid recipient email").optional(),
});

// Send a real SMTP test email (used by Settings â†’ Send Test Email).
router.post(
  "/test-email",
  asyncHandler(async (req, res) => {
    const tenantId = (req as any).tenantId as string;
    const actor = (req as any).actor;
    const { to } = testEmailSchema.parse(req.body ?? {});

    if (!isSmtpConfigured()) {
      throw new HttpError(
        400,
        "SMTP not configured: set real 16-digit Gmail App Password in SMTP_PASS"
      );
    }

    const recipient = to ?? config.smtp.fromEmail;

    try {
      const result = await sendMail({
        to: recipient,
        subject: "Test email from 2020Technologies Payroll",
        html: `<p>This is a test email from <b>${config.smtp.fromName}</b>.</p><p>Your SMTP integration is working correctly.</p>`,
      });

      await writeAudit({
        tenantId,
        actorName: actor.name,
        actorRole: actor.role,
        action: "SMTP_TEST_EMAIL_SENT",
        entityType: "Settings",
        afterState: { to: recipient, messageId: result.messageId },
        ipAddress: clientIp(req),
      });

      res.json({ ok: true, messageId: result.messageId, to: recipient });
    } catch (e: any) {
      res.status(502).json({ error: e?.message ?? "Failed to send test email" });
    }
  })
);

export default router;
