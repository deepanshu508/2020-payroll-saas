import "dotenv/config";

// Detect the database provider from the connection string without exposing any
// credentials in logs. Only the scheme (postgresql:// vs file:) is inspected.
function detectDbProvider(
  url: string | undefined
): "postgresql" | "sqlite" | "unknown" {
  if (!url) return "unknown";
  if (/^postgres(ql)?:\/\//i.test(url)) return "postgresql";
  if (/^file:/i.test(url)) return "sqlite";
  return "unknown";
}

const defaultCorsOrigins = [
  "https://app.2020technologies.in",
  "https://payroll.2020technologies.in",
  "https://2020technologies.in",
  "http://localhost:3000",
];

export const config = {
  port: Number(process.env.PORT ?? 4000),
  nodeEnv: process.env.NODE_ENV ?? "development",
  jwtSecret: process.env.JWT_SECRET ?? "dev-secret-change-me",
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? "7d",
  corsOrigins: (process.env.CORS_ORIGIN ?? defaultCorsOrigins.join(","))
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean),
  apiDomain: process.env.API_DOMAIN ?? "api.2020technologies.in",
  defaultTenantDomain:
    process.env.DEFAULT_TENANT_DOMAIN ?? "2020technologies.in",
  dbProvider: detectDbProvider(process.env.DATABASE_URL),
  smtp: {
    host: process.env.SMTP_HOST ?? "smtp.gmail.com",
    port: Number(process.env.SMTP_PORT ?? 465),
    secure: (process.env.SMTP_SECURE ?? "true") === "true",
    user: process.env.SMTP_USER ?? "chanda@2020technologies.in",
    pass: process.env.SMTP_PASS ?? "",
    fromEmail:
      process.env.SMTP_FROM_EMAIL ?? "Salaryslips@2020technologies.in",
    fromName: process.env.SMTP_FROM_NAME ?? "2020Technologies Payroll",
  },
};
