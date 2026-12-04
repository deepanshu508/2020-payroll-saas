import { Router } from "express";
import { prisma } from "../lib/prisma";
import { asyncHandler } from "../middleware/error";
import { writeAudit, clientIp } from "../lib/audit";
import { z } from "zod";

const router = Router();

const companySchema = z.object({
  companyName: z.string().trim().optional(),
  address: z.string().trim().optional(),
  city: z.string().trim().optional(),
  state: z.string().trim().optional(),
  pincode: z.string().trim().optional(),
  gstin: z.string().trim().optional(),
  pan: z.string().trim().optional(),
  cin: z.string().trim().optional(),
  pfCode: z.string().trim().optional(),
  esicCode: z.string().trim().optional(),
});

// Reshape a Tenant record into the company-profile payload (falling back to
// the tenant name so the UI always has a company name to render).
function toCompanyProfile(tenant: any) {
  return {
    companyName: tenant.companyName ?? tenant.name,
    address: tenant.address ?? "",
    city: tenant.city ?? "",
    state: tenant.state ?? "",
    pincode: tenant.pincode ?? "",
    gstin: tenant.gstin ?? "",
    pan: tenant.pan ?? "",
    cin: tenant.cin ?? "",
    pfCode: tenant.pfCode ?? "",
    esicCode: tenant.esicCode ?? "",
  };
}

// Load the current tenant's company profile.
router.get(
  "/",
  asyncHandler(async (req, res) => {
    const tenantId = (req as any).tenantId as string;
    const tenant = await prisma.tenant.findUnique({ where: { id: tenantId } });
    if (!tenant) return res.status(404).json({ error: "Tenant not found" });
    res.json({ data: toCompanyProfile(tenant) });
  })
);

// Persist the company profile (legal entity + registered office) for the tenant.
router.put(
  "/",
  asyncHandler(async (req, res) => {
    const tenantId = (req as any).tenantId as string;
    const actor = (req as any).actor;
    const data = companySchema.parse(req.body);

    const updated = await prisma.tenant.update({
      where: { id: tenantId },
      data,
    });

    await writeAudit({
      tenantId,
      actorName: actor.name,
      actorRole: actor.role,
      action: "COMPANY_PROFILE_UPDATED",
      entityType: "Tenant",
      entityId: tenantId,
      afterState: data,
      ipAddress: clientIp(req),
    });

    res.json({ ok: true, data: toCompanyProfile(updated) });
  })
);

export default router;
