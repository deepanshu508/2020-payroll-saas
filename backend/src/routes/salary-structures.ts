import { Router } from "express";
import { prisma } from "../lib/prisma";
import { asyncHandler, HttpError } from "../middleware/error";
import { writeAudit, clientIp } from "../lib/audit";
import { z } from "zod";

const router = Router();

const COMPONENT_TYPES = ["Earning", "Deduction", "Employer Contribution"] as const;
const CALCULATION_TYPES = [
  "Fixed amount",
  "% of Basic",
  "% of Remaining",
  "% of CTC",
  "Slab-based",
] as const;

const DEFAULT_STRUCTURE_NAME = "Default Structure — 2020Technologies";

// The nine default components (mirrors the fixed-Basic salary engine).
const DEFAULT_COMPONENTS = [
  { name: "Basic", type: "Earning", calculationType: "Fixed amount", value: 15000, taxable: true, statutory: true },
  { name: "House Rent Allowance (HRA)", type: "Earning", calculationType: "% of Remaining", value: 40, taxable: true, statutory: false },
  { name: "Special Allowance", type: "Earning", calculationType: "% of Remaining", value: 60, taxable: true, statutory: false },
  { name: "Employer PF (12%)", type: "Employer Contribution", calculationType: "Fixed amount", value: 1800, taxable: false, statutory: true },
  { name: "Employer ESIC (3.25%)", type: "Employer Contribution", calculationType: "Slab-based", value: 3.25, taxable: false, statutory: true },
  { name: "Employee PF (12%)", type: "Deduction", calculationType: "% of Basic", value: 12, taxable: false, statutory: true },
  { name: "Employee ESIC (0.75%)", type: "Deduction", calculationType: "Slab-based", value: 0.75, taxable: false, statutory: true },
  { name: "Professional Tax", type: "Deduction", calculationType: "Slab-based", value: 200, taxable: false, statutory: true },
  { name: "TDS", type: "Deduction", calculationType: "Slab-based", value: 0, taxable: false, statutory: true },
];

function componentInputSchema() {
  return z.object({
    name: z.string().trim().min(1),
    type: z.enum(COMPONENT_TYPES),
    calculationType: z.enum(CALCULATION_TYPES),
    value: z.coerce.number().finite().default(0),
    taxable: z.boolean().default(true),
    statutory: z.boolean().default(false),
  });
}

const createSchema = z.object({
  name: z.string().trim().min(1),
  description: z.string().trim().optional(),
  isActive: z.boolean().optional(),
  cloneFromId: z.string().optional(),
  components: z.array(componentInputSchema()).optional(),
});

const updateSchema = z.object({
  name: z.string().trim().min(1).optional(),
  description: z.string().trim().optional(),
  isActive: z.boolean().optional(),
});

const componentSchema = componentInputSchema();

const componentUpdateSchema = componentInputSchema().partial();

function toStructureShape(s: any) {
  return {
    id: s.id,
    name: s.name,
    description: s.description ?? "",
    isActive: s.isActive,
    components: (s.components ?? []).map((c: any) => ({
      id: c.id,
      name: c.name,
      type: c.type,
      calculationType: c.calculationType,
      value: c.value,
      taxable: c.taxable,
      statutory: c.statutory,
    })),
  };
}

// Create the default active structure for a tenant when none exist yet.
async function ensureDefaultStructure(tenantId: string) {
  const count = await prisma.salaryStructure.count({ where: { tenantId } });
  if (count > 0) return;

  await prisma.salaryStructure.create({
    data: {
      tenantId,
      name: DEFAULT_STRUCTURE_NAME,
      description: "Standard fixed-Basic Indian payroll structure",
      isActive: true,
      components: {
        create: DEFAULT_COMPONENTS.map((c, i) => ({ ...c, order: i })),
      },
    },
  });
}

// Deactivate every other structure so a tenant keeps a single active one.
async function deactivateOthers(tenantId: string, exceptId?: string) {
  await prisma.salaryStructure.updateMany({
    where: { tenantId, ...(exceptId ? { id: { not: exceptId } } : {}) },
    data: { isActive: false },
  });
}

// ---------------------------- Routes ----------------------------

// List all structures for the active company (with their ordered components).
router.get(
  "/",
  asyncHandler(async (req, res) => {
    const tenantId = (req as any).tenantId as string;
    await ensureDefaultStructure(tenantId);

    const structures = await prisma.salaryStructure.findMany({
      where: { tenantId },
      include: { components: { orderBy: { order: "asc" } } },
      orderBy: [{ isActive: "desc" }, { createdAt: "asc" }],
    });

    res.json({ data: structures.map(toStructureShape), count: structures.length });
  })
);

// Create a new structure (fresh, cloned, or with an explicit component list).
router.post(
  "/",
  asyncHandler(async (req, res) => {
    const tenantId = (req as any).tenantId as string;
    const actor = (req as any).actor;
    const body = createSchema.parse(req.body);

    let componentRows: { name: string; type: string; calculationType: string; value: number; taxable: boolean; statutory: boolean; order: number }[] = [];

    if (body.components && body.components.length > 0) {
      componentRows = body.components.map((c, i) => ({ ...c, order: i }));
    } else if (body.cloneFromId) {
      const source = await prisma.salaryStructure.findFirst({
        where: { id: body.cloneFromId, tenantId },
        include: { components: { orderBy: { order: "asc" } } },
      });
      if (!source) throw new HttpError(404, "Source structure not found");
      componentRows = source.components.map((c, i) => ({
        name: c.name,
        type: c.type,
        calculationType: c.calculationType,
        value: c.value,
        taxable: c.taxable,
        statutory: c.statutory,
        order: i,
      }));
    } else {
      componentRows = [];
    }

    const makeActive = body.isActive === true;
    const created = await prisma.$transaction(async (tx) => {
      if (makeActive) {
        await tx.salaryStructure.updateMany({
          where: { tenantId },
          data: { isActive: false },
        });
      }
      return tx.salaryStructure.create({
        data: {
          tenantId,
          name: body.name,
          description: body.description ?? "",
          isActive: makeActive,
          components: { create: componentRows },
        },
        include: { components: { orderBy: { order: "asc" } } },
      });
    });

    await writeAudit({
      tenantId,
      actorName: actor.name,
      actorRole: actor.role,
      action: "SALARY_STRUCTURE_CREATED",
      entityType: "SalaryStructure",
      entityId: created.id,
      afterState: { name: created.name, isActive: created.isActive, components: componentRows.length },
      ipAddress: clientIp(req),
    });

    res.status(201).json({ data: toStructureShape(created) });
  })
);

// Update name / description, or activate a structure (single active enforced).
router.patch(
  "/:id",
  asyncHandler(async (req, res) => {
    const tenantId = (req as any).tenantId as string;
    const actor = (req as any).actor;
    const body = updateSchema.parse(req.body);

    const existing = await prisma.salaryStructure.findFirst({
      where: { id: req.params.id, tenantId },
    });
    if (!existing) throw new HttpError(404, "Salary structure not found");

    const data: Record<string, any> = {};
    if (body.name !== undefined) data.name = body.name;
    if (body.description !== undefined) data.description = body.description;
    if (body.isActive !== undefined) data.isActive = body.isActive;

    const updated = await prisma.$transaction(async (tx) => {
      if (body.isActive === true) {
        await tx.salaryStructure.updateMany({
          where: { tenantId, id: { not: existing.id } },
          data: { isActive: false },
        });
      }
      return tx.salaryStructure.update({
        where: { id: existing.id },
        data,
        include: { components: { orderBy: { order: "asc" } } },
      });
    });

    await writeAudit({
      tenantId,
      actorName: actor.name,
      actorRole: actor.role,
      action: "SALARY_STRUCTURE_UPDATED",
      entityType: "SalaryStructure",
      entityId: updated.id,
      beforeState: { name: existing.name, isActive: existing.isActive },
      afterState: { name: updated.name, isActive: updated.isActive },
      ipAddress: clientIp(req),
    });

    res.json({ data: toStructureShape(updated) });
  })
);

// Delete a non-active structure (never the last remaining one).
router.delete(
  "/:id",
  asyncHandler(async (req, res) => {
    const tenantId = (req as any).tenantId as string;
    const actor = (req as any).actor;

    const existing = await prisma.salaryStructure.findFirst({
      where: { id: req.params.id, tenantId },
    });
    if (!existing) throw new HttpError(404, "Salary structure not found");
    if (existing.isActive) {
      throw new HttpError(400, "Activate another structure before deleting this one");
    }

    const count = await prisma.salaryStructure.count({ where: { tenantId } });
    if (count <= 1) {
      throw new HttpError(400, "Cannot delete the last remaining structure");
    }

    await prisma.salaryStructure.delete({ where: { id: existing.id } });

    await writeAudit({
      tenantId,
      actorName: actor.name,
      actorRole: actor.role,
      action: "SALARY_STRUCTURE_DELETED",
      entityType: "SalaryStructure",
      entityId: existing.id,
      beforeState: { name: existing.name },
      ipAddress: clientIp(req),
    });

    res.json({ ok: true });
  })
);

// Add a component to a structure.
router.post(
  "/:id/components",
  asyncHandler(async (req, res) => {
    const tenantId = (req as any).tenantId as string;
    const actor = (req as any).actor;
    const body = componentSchema.parse(req.body);

    const structure = await prisma.salaryStructure.findFirst({
      where: { id: req.params.id, tenantId },
      include: { components: { orderBy: { order: "desc" }, take: 1 } },
    });
    if (!structure) throw new HttpError(404, "Salary structure not found");

    const order = (structure.components[0]?.order ?? -1) + 1;
    const component = await prisma.salaryStructureComponent.create({
      data: {
        structureId: structure.id,
        name: body.name,
        type: body.type,
        calculationType: body.calculationType,
        value: body.value,
        taxable: body.taxable,
        statutory: body.statutory,
        order,
      },
    });

    await writeAudit({
      tenantId,
      actorName: actor.name,
      actorRole: actor.role,
      action: "SALARY_STRUCTURE_COMPONENT_ADDED",
      entityType: "SalaryStructureComponent",
      entityId: component.id,
      afterState: { structureId: structure.id, name: component.name },
      ipAddress: clientIp(req),
    });

    res.status(201).json({ data: component });
  })
);

// Edit a component.
router.patch(
  "/:id/components/:componentId",
  asyncHandler(async (req, res) => {
    const tenantId = (req as any).tenantId as string;
    const actor = (req as any).actor;
    const body = componentUpdateSchema.parse(req.body);

    const structure = await prisma.salaryStructure.findFirst({
      where: { id: req.params.id, tenantId },
    });
    if (!structure) throw new HttpError(404, "Salary structure not found");

    const existing = await prisma.salaryStructureComponent.findFirst({
      where: { id: req.params.componentId, structureId: structure.id },
    });
    if (!existing) throw new HttpError(404, "Component not found");

    const updated = await prisma.salaryStructureComponent.update({
      where: { id: existing.id },
      data: body,
    });

    await writeAudit({
      tenantId,
      actorName: actor.name,
      actorRole: actor.role,
      action: "SALARY_STRUCTURE_COMPONENT_UPDATED",
      entityType: "SalaryStructureComponent",
      entityId: updated.id,
      beforeState: { name: existing.name, value: existing.value },
      afterState: { name: updated.name, value: updated.value },
      ipAddress: clientIp(req),
    });

    res.json({ data: updated });
  })
);

// Delete a component.
router.delete(
  "/:id/components/:componentId",
  asyncHandler(async (req, res) => {
    const tenantId = (req as any).tenantId as string;
    const actor = (req as any).actor;

    const structure = await prisma.salaryStructure.findFirst({
      where: { id: req.params.id, tenantId },
    });
    if (!structure) throw new HttpError(404, "Salary structure not found");

    const existing = await prisma.salaryStructureComponent.findFirst({
      where: { id: req.params.componentId, structureId: structure.id },
    });
    if (!existing) throw new HttpError(404, "Component not found");

    await prisma.salaryStructureComponent.delete({ where: { id: existing.id } });

    await writeAudit({
      tenantId,
      actorName: actor.name,
      actorRole: actor.role,
      action: "SALARY_STRUCTURE_COMPONENT_DELETED",
      entityType: "SalaryStructureComponent",
      entityId: existing.id,
      beforeState: { name: existing.name, structureId: structure.id },
      ipAddress: clientIp(req),
    });

    res.json({ ok: true });
  })
);

export default router;
