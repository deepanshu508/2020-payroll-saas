import { createApp } from "./app";
import { config } from "./config";
import { prisma } from "./lib/prisma";
import { hashPassword } from "./lib/password";

const app = createApp();

const ADMIN_EMAIL = "Salaryslips@2020technologies.in";
const LEGACY_ADMIN_EMAIL = "rajeev@2020technologies.in";

// Startup bootstrap: guarantee only the base Tenant and the primary HR Admin
// accounts exist. We never seed demo employees and never overwrite an existing
// Tenant (name, company profile, etc.) — those belong to the customer's live
// data in the persistent database.
async function bootstrap() {
  try {
    // Ensure the base tenant exists. If it already exists, leave it untouched
    // so a deployed Company Profile is never reset on restart.
    let tenant = await prisma.tenant.findUnique({
      where: { domain: config.defaultTenantDomain },
    });

    if (!tenant) {
      tenant = await prisma.tenant.create({
        data: {
          name: "2020Technologies",
          domain: config.defaultTenantDomain,
          plan: "Enterprise",
          seats: 0,
          maxSeats: 250,
        },
      });
      console.log(
        `[bootstrap] created base tenant: ${config.defaultTenantDomain}`
      );
    }

    // Ensure the Salaryslips admin account exists (create-only; update is a
    // no-op so an existing account is never modified).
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
    console.log(`Database provider: ${config.dbProvider}`);
  });
});
