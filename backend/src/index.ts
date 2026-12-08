import { createApp } from "./app";
import { config } from "./config";
import { prisma } from "./lib/prisma";
import { hashPassword } from "./lib/password";

const app = createApp();

// The single authorised HR Admin identity for this deployment.
const ADMIN_EMAIL = "deepanshu.verma@2020technologies.in";
const ADMIN_PASSWORD = "2020Tech@9810";

// Startup bootstrap: guarantee the base Tenant and the authorised HR Admin
// account exist. We never seed demo employees and never overwrite an existing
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

    // Ensure the authorised admin account exists (case-insensitive). The strong
    // initial password is only set on first creation (or when no hash exists
    // yet) so a future password reset is preserved.
    const existing = await prisma.user.findFirst({
      where: { email: { equals: ADMIN_EMAIL, mode: "insensitive" } },
    });

    if (!existing) {
      await prisma.user.create({
        data: {
          tenantId: tenant.id,
          email: ADMIN_EMAIL,
          name: "Deepanshu Verma",
          firstName: "Deepanshu",
          lastName: "Verma",
          role: "HR_ADMIN",
          passwordHash: hashPassword(ADMIN_PASSWORD),
        },
      });
      console.log(`[bootstrap] Authorized HR Admin created: ${ADMIN_EMAIL}`);
      console.log(`[bootstrap] Initial password: ${ADMIN_PASSWORD}`);
    } else if (!existing.passwordHash) {
      await prisma.user.update({
        where: { id: existing.id },
        data: {
          passwordHash: hashPassword(ADMIN_PASSWORD),
          role: "HR_ADMIN",
        },
      });
      console.log(`[bootstrap] Authorized HR Admin password initialized: ${ADMIN_EMAIL}`);
      console.log(`[bootstrap] Initial password: ${ADMIN_PASSWORD}`);
    } else {
      console.log(`[bootstrap] Authorized HR Admin ready: ${ADMIN_EMAIL} (password already set)`);
    }
  } catch (e) {
    console.error("[bootstrap] failed to ensure admin user", e);
  }
}

bootstrap().finally(() => {
  app.listen(config.port, () => {
    console.log(`2020 HRMS API listening on http://localhost:${config.port}`);
    console.log(`API domain: ${config.apiDomain}`);
    console.log(`Database provider: ${config.dbProvider}`);
  });
});
