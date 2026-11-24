import { prisma } from "./prisma";
import type { Request } from "express";

export interface AuditEntry {
  tenantId: string;
  actorName: string;
  actorRole: string;
  action: string;
  entityType: string;
  entityId?: string;
  beforeState?: unknown;
  afterState?: unknown;
  ipAddress?: string;
}

export async function writeAudit(entry: AuditEntry) {
  try {
    await prisma.auditLog.create({
      data: {
        tenantId: entry.tenantId,
        actorName: entry.actorName,
        actorRole: entry.actorRole,
        action: entry.action,
        entityType: entry.entityType,
        entityId: entry.entityId ?? null,
        beforeState: entry.beforeState
          ? JSON.stringify(entry.beforeState)
          : null,
        afterState: entry.afterState ? JSON.stringify(entry.afterState) : null,
        ipAddress: entry.ipAddress ?? null,
      },
    });
  } catch (e) {
    console.error("[audit] write failed", e);
  }
}

export function clientIp(req: Request): string {
  const fwd = req.header("x-forwarded-for");
  if (fwd) return fwd.split(",")[0]?.trim() ?? "unknown";
  return req.socket?.remoteAddress ?? req.ip ?? "unknown";
}
