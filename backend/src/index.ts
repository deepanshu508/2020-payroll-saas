import { createApp } from "./app";
import { config } from "./config";
import { prisma } from "./lib/prisma";
import { hashPassword } from "./lib/password";

const app = createApp();

const ADMIN_EMAIL = "Salaryslips@2020technologies.in";
const LEGACY_ADMIN_EMAIL = "rajeev@2020technologies.in";

// Startup bootstrap: guarantee the primary HR Admin account (the outbound
// "sender") exists and that the legacy admin email keeps working, so existing
// sessions issued for the old address continue to resolve.
async function bootstrap() {
  try {
    const tenant =
      (await prisma.tenant.findUnique({
        where: { domain: config.defaultTenantDomain },
      })) ?? (await prisma.tenant.findFirst());

    if (!tenant) return;

    // Ensure the Salaryslips admin account exists.
    await prisma.user.upsert({
      where: { email: ADMIN_EMAIL },
      update: {},
      create: {
        tenantId: tenant.id,
        email: ADMIN_EMAIL,
        name: "Rajeev Sharma",
        firstName: "Rajeev",
        lastName: "Sharma",
        role: "HR_ADMIN",
        passwordHash: hashPassword("demo1234"),
      },
    });

    // Keep the legacy admin email usable (do not delete it) and link it to the
    // same tenant so older logins keep working.
    const legacy = await prisma.user.findUnique({
      where: { email: LEGACY_ADMIN_EMAIL },
    });
    if (!legacy) {
      await prisma.user.upsert({
        where: { email: LEGACY_ADMIN_EMAIL },
        update: {},
        create: {
          tenantId: tenant.id,
          email: LEGACY_ADMIN_EMAIL,
          name: "Rajeev Sharma",
          firstName: "Rajeev",
          lastName: "Sharma",
          role: "HR_ADMIN",
          passwordHash: hashPassword("demo1234"),
        },
      });
    }

    console.log(`[bootstrap] HR admin ready: ${ADMIN_EMAIL}`);
  } catch (e) {
    console.error("[bootstrap] failed to ensure admin users", e);
  }
}

bootstrap().finally(() => {
  app.listen(config.port, () => {
    console.log(`2020 HRMS API listening on http://localhost:${config.port}`);
    console.log(`API domain: ${config.apiDomain}`);
  });
});
