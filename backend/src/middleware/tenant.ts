import { NextFunction, Request, Response } from "express";
import { prisma } from "../lib/prisma";
import { config } from "../config";

// Resolves the tenant from the `X-Tenant-Domain` header (set by the frontend
// or a reverse proxy routing by subdomain). Falls back to the default tenant
// so the API works immediately in local development.
export async function tenantContext(
  req: Request,
  res: Response,
  next: NextFunction
) {
  const domain =
    req.header("X-Tenant-Domain") ?? config.defaultTenantDomain;

  let tenant = await prisma.tenant.findUnique({ where: { domain } });

  // Allow the login/session flow to resolve without a strict header match.
  if (!tenant) {
    tenant = await prisma.tenant.findFirst();
  }

  if (!tenant) {
    return res.status(404).json({ error: "Tenant not found" });
  }

  (req as any).tenantId = tenant.id;
  (req as any).tenant = tenant;
  next();
}
