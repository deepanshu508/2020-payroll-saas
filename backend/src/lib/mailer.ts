import nodemailer from "nodemailer";
import type { Transporter } from "nodemailer";
import { config } from "../config";

const PLACEHOLDER_PASSWORD = "REPLACE_WITH_16_DIGIT_APP_PASSWORD";

// Lazily-created SMTP transporter. Created on first use so the app can boot
// even before an app password is configured.
let transporter: Transporter | null = null;

function getTransporter(): Transporter {
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: config.smtp.host,
      port: config.smtp.port,
      secure: config.smtp.secure,
      auth: {
        user: config.smtp.user,
        pass: config.smtp.pass,
      },
    });
  }
  return transporter;
}

export function isSmtpConfigured(): boolean {
  return Boolean(
    config.smtp.pass &&
      config.smtp.pass !== PLACEHOLDER_PASSWORD &&
      config.smtp.user
  );
}

export interface MailOptions {
  to: string | string[];
  subject: string;
  html?: string;
  text?: string;
  attachments?: any[];
}

export interface SendMailResult {
  accepted: string[];
  rejected: string[];
  messageId: string;
}

export async function sendMail(options: MailOptions): Promise<SendMailResult> {
  if (!isSmtpConfigured()) {
    throw new Error(
      "SMTP is not configured. Set SMTP_PASS to a valid Gmail app password."
    );
  }

  const info = await getTransporter().sendMail({
    from: `"${config.smtp.fromName}" <${config.smtp.fromEmail}>`,
    to: options.to,
    subject: options.subject,
    html: options.html,
    text: options.text,
    attachments: options.attachments,
  });

  return {
    accepted: info.accepted as string[],
    rejected: (info.rejected as string[]) ?? [],
    messageId: info.messageId,
  };
}
