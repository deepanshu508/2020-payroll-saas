import "dotenv/config";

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
};
