"use client";

import * as React from "react";
import { Plus, Pencil, Trash2, IndianRupee, Check, Loader2 } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { apiFetch } from "@/lib/api";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import type {
  SalaryStructure,
  SalaryStructureComponent,
  StructureComponentType,
  StructureCalculationType,
} from "@/lib/types";

const COMPONENT_TYPES: StructureComponentType[] = [
  "Earning",
  "Deduction",
  "Employer Contribution",
];

const CALCULATION_TYPES: StructureCalculationType[] = [
  "Fixed amount",
  "% of Basic",
  "% of Remaining",
  "% of CTC",
  "Slab-based",
];

const TYPE_BADGE: Record<StructureComponentType, "success" | "warning" | "info"> = {
  Earning: "success",
  Deduction: "warning",
  "Employer Contribution": "info",
};

function earningField(name: string) {
  const n = name.toLowerCase();
  if (n.includes("basic")) return "basic";
  if (n.includes("house rent") || n.includes("hra")) return "hra";
  if (n.includes("special")) return "special";
  if (n.includes("conveyance")) return "conveyance";
  if (n.includes("medical")) return "medical";
  return "other";
}

function previewBreakdown(monthlyCtc: number, components: SalaryStructureComponent[]) {
  const earnings = components.filter((c) => c.type === "Earning");
  const employer = components.filter((c) => c.type === "Employer Contribution");
  const deductions = components.filter((c) => c.type === "Deduction");

  const fields: Record<string, number> = {
    basic: 0,
    hra: 0,
    special: 0,
    conveyance: 0,
    medical: 0,
    other: 0,
  };

  let fixedEarnings = 0;
  for (const c of earnings) {
    if (c.calculationType === "Fixed amount") {
      fields[earningField(c.name)] += c.value;
      fixedEarnings += c.value;
    }
  }

  let fixedEmployer = 0;
  for (const c of employer) {
    if (c.calculationType === "Fixed amount") fixedEmployer += c.value;
  }

  const remaining = Math.max(0, monthlyCtc - fixedEarnings - fixedEmployer);
  const pctRemaining = earnings.filter((c) => c.calculationType === "% of Remaining");
  let allocated = 0;
  pctRemaining.forEach((c, i) => {
    const isLast = i === pctRemaining.length - 1;
    const amt = isLast
      ? Math.max(0, remaining - allocated)
      : Math.round((remaining * c.value) / 100);
    fields[earningField(c.name)] += amt;
    allocated += amt;
  });

  for (const c of earnings) {
    if (c.calculationType === "% of Basic") {
      fields[earningField(c.name)] += Math.round((fields.basic * c.value) / 100);
    } else if (c.calculationType === "% of CTC") {
      fields[earningField(c.name)] += Math.round((monthlyCtc * c.value) / 100);
    }
  }

  const gross =
    fields.basic + fields.hra + fields.special + fields.conveyance + fields.medical + fields.other;

  let epf = 0;
  let esic = 0;
  let pt = 0;
  let tds = 0;
  for (const c of deductions) {
    const n = c.name.toLowerCase();
    if (n.includes("pf")) {
      if (c.calculationType === "% of Basic") {
        epf += Math.round((Math.min(fields.basic, 15000) * c.value) / 100);
      } else if (c.calculationType === "Fixed amount") {
        epf += c.value;
      }
    } else if (n.includes("esic")) {
      esic += gross <= 21000 ? Math.round((gross * c.value) / 100) : 0;
    } else if (n.includes("professional") || n.includes("tax")) {
      pt += c.value;
    } else if (n.includes("tds") || n.includes("income tax")) {
      if (c.calculationType === "Fixed amount") tds += c.value;
    }
  }

  const totalDeductions = epf + esic + pt + tds;
  const net = gross - totalDeductions;

  return { fields, gross, epf, esic, pt, tds, totalDeductions, net };
}

export default function SalaryStructuresPage() {
  const [structures, setStructures] = React.useState<SalaryStructure[]>([]);
  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(true);

  const [structureModal, setStructureModal] = React.useState<{
    open: boolean;
    mode: "create" | "rename";
    structure: SalaryStructure | null;
  }>({ open: false, mode: "create", structure: null });

  const [componentModal, setComponentModal] = React.useState<{
    open: boolean;
    component: SalaryStructureComponent | null;
  }>({ open: false, component: null });

  const loadStructures = React.useCallback(async () => {
    try {
      const res = await apiFetch<{ data: SalaryStructure[] }>("/api/salary-structures");
      setStructures(res.data ?? []);
      setSelectedId((prev) => {
        if (prev && res.data?.some((s) => s.id === prev)) return prev;
        return res.data?.find((s) => s.isActive)?.id ?? res.data?.[0]?.id ?? null;
      });
    } catch (e: any) {
      toast(e?.message ?? "Could not load salary structures", "error");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    loadStructures();
  }, [loadStructures]);

  const selected =
    structures.find((s) => s.id === selectedId) ??
    structures.find((s) => s.isActive) ??
    structures[0] ??
    null;

  const setActive = async (s: SalaryStructure) => {
    try {
      await apiFetch(`/api/salary-structures/${s.id}`, {
        method: "PATCH",
        body: JSON.stringify({ isActive: true }),
      });
      toast(`"${s.name}" is now the active structure`);
      loadStructures();
    } catch (e: any) {
      toast(e?.message ?? "Could not activate structure", "error");
    }
  };

  const deleteStructure = async (s: SalaryStructure) => {
    if (!window.confirm(`Delete "${s.name}"? This cannot be undone.`)) return;
    try {
      await apiFetch(`/api/salary-structures/${s.id}`, { method: "DELETE" });
      toast("Structure deleted");
      loadStructures();
    } catch (e: any) {
      toast(e?.message ?? "Could not delete structure", "error");
    }
  };

  const deleteComponent = async (c: SalaryStructureComponent) => {
    if (!selected) return;
    if (!window.confirm(`Remove "${c.name}" from "${selected.name}"?`)) return;
    try {
      await apiFetch(`/api/salary-structures/${selected.id}/components/${c.id}`, {
        method: "DELETE",
      });
      toast("Component removed");
      loadStructures();
    } catch (e: any) {
      toast(e?.message ?? "Could not delete component", "error");
    }
  };

  return (
    <div>
      <PageHeader
        title="Salary Structures"
        description="Configure reusable earning and deduction components"
        actions={
          <Button onClick={() => setStructureModal({ open: true, mode: "create", structure: null })}>
            <Plus className="h-4 w-4" strokeWidth={1.5} />
            New Structure
          </Button>
        }
      />

      {loading ? (
        <div className="flex items-center justify-center py-16 text-muted-foreground">
          <Loader2 className="h-5 w-5 animate-spin" strokeWidth={1.5} />
        </div>
      ) : (
        <>
          {/* Structure switcher */}
          <div className="mb-4 flex flex-wrap gap-3">
            {structures.map((s) => {
              const isSelected = s.id === selected?.id;
              return (
                <div
                  key={s.id}
                  className={cn(
                    "w-64 rounded-md border bg-white p-3 transition-colors",
                    isSelected ? "border-accent ring-1 ring-accent" : "border-slate-200"
                  )}
                >
                  <button
                    className="w-full text-left"
                    onClick={() => setSelectedId(s.id)}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-[13px] font-medium text-foreground">
                        {s.name}
                      </span>
                      {s.isActive && <Badge variant="success">Active</Badge>}
                    </div>
                    <div className="mt-0.5 truncate text-[11px] text-muted-foreground">
                      {s.description || "No description"}
                    </div>
                  </button>
                  <div className="mt-2 flex items-center gap-1">
                    {!s.isActive && (
                      <Button size="sm" variant="outline" className="h-7" onClick={() => setActive(s)}>
                        <Check className="h-3 w-3" strokeWidth={1.5} />
                        Set Active
                      </Button>
                    )}
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7"
                      onClick={() => setStructureModal({ open: true, mode: "rename", structure: s })}
                    >
                      <Pencil className="h-3.5 w-3.5" strokeWidth={1.5} />
                    </Button>
                    {!s.isActive && (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-[#B91C1C]"
                        onClick={() => deleteStructure(s)}
                      >
                        <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Selected structure */}
          <Card>
            <CardHeader className="flex-row items-center justify-between space-y-0 pb-2">
              <div className="flex items-center gap-2">
                <CardTitle>{selected?.name ?? "No structure selected"}</CardTitle>
                {selected?.isActive && <Badge variant="slate">Active</Badge>}
              </div>
              {selected && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setComponentModal({ open: true, component: null })}
                >
                  <Plus className="h-3.5 w-3.5" strokeWidth={1.5} />
                  Add Component
                </Button>
              )}
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Component</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Calculation</TableHead>
                    <TableHead className="text-right">Value</TableHead>
                    <TableHead>Taxable</TableHead>
                    <TableHead>Statutory</TableHead>
                    <TableHead className="w-20" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {selected?.components.map((c) => (
                    <TableRow key={c.id}>
                      <TableCell className="font-medium">{c.name}</TableCell>
                      <TableCell>
                        <Badge variant={TYPE_BADGE[c.type]}>{c.type}</Badge>
                      </TableCell>
                      <TableCell className="text-muted-foreground">{c.calculationType}</TableCell>
                      <TableCell className="text-right tabular-nums">
                        {c.calculationType === "Fixed amount" ? (
                          <span className="inline-flex items-center gap-0.5">
                            <IndianRupee className="h-3 w-3" strokeWidth={1.5} />
                            {c.value.toLocaleString("en-IN")}
                          </span>
                        ) : (
                          `${c.value}${c.calculationType.startsWith("%") ? "%" : ""}`
                        )}
                      </TableCell>
                      <TableCell>{c.taxable ? "Yes" : "No"}</TableCell>
                      <TableCell>{c.statutory ? "Yes" : "No"}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7"
                            onClick={() => setComponentModal({ open: true, component: c })}
                          >
                            <Pencil className="h-3.5 w-3.5" strokeWidth={1.5} />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 text-[#B91C1C]"
                            onClick={() => deleteComponent(c)}
                          >
                            <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                  {!selected?.components.length && (
                    <TableRow>
                      <TableCell colSpan={7} className="py-8 text-center text-muted-foreground">
                        No components yet. Add your first component to this structure.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          {/* CTC preview */}
          <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle>CTC breakup example</CardTitle>
              </CardHeader>
              <CardContent className="text-[12px] text-muted-foreground">
                {selected?.components.length ? (
                  <CtcPreview components={selected.components} />
                ) : (
                  <span>Add components to preview the monthly CTC breakup.</span>
                )}
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle>Statutory caps</CardTitle>
              </CardHeader>
              <CardContent className="text-[12px] text-muted-foreground">
                PF computed on wages up to ₹15,000. ESIC applies below ₹21,000 gross.
                Professional Tax slabs vary by state (MH ₹200, KA ₹200, HR ₹200).
              </CardContent>
            </Card>
          </div>
        </>
      )}

      <StructureFormModal
        open={structureModal.open}
        mode={structureModal.mode}
        structure={structureModal.structure}
        structures={structures}
        onOpenChange={(open) => setStructureModal((m) => ({ ...m, open }))}
        onSaved={loadStructures}
      />

      {selected && (
        <ComponentFormModal
          open={componentModal.open}
          structureId={selected.id}
          component={componentModal.component}
          onOpenChange={(open) => setComponentModal((m) => ({ ...m, open }))}
          onSaved={loadStructures}
        />
      )}
    </div>
  );
}

function CtcPreview({ components }: { components: SalaryStructureComponent[] }) {
  const rows = [25000, 50000].map((ctc) => ({
    ctc,
    b: previewBreakdown(ctc, components),
  }));

  return (
    <div className="space-y-3">
      {rows.map(({ ctc, b }) => (
        <div key={ctc} className="rounded-md border border-slate-200 bg-[#F8FAFC] p-3">
          <div className="flex items-center justify-between">
            <span className="text-[13px] font-semibold text-foreground">
              ₹{ctc.toLocaleString("en-IN")} monthly
            </span>
            <span className="text-[12px] tabular-nums">
              Net <span className="font-semibold text-foreground">₹{b.net.toLocaleString("en-IN")}</span>
            </span>
          </div>
          <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-[12px]">
            <div className="flex justify-between"><span>Basic</span><span>₹{b.fields.basic.toLocaleString("en-IN")}</span></div>
            <div className="flex justify-between"><span>HRA</span><span>₹{b.fields.hra.toLocaleString("en-IN")}</span></div>
            <div className="flex justify-between"><span>Special</span><span>₹{b.fields.special.toLocaleString("en-IN")}</span></div>
            <div className="flex justify-between"><span>Gross</span><span>₹{b.gross.toLocaleString("en-IN")}</span></div>
            <div className="flex justify-between"><span>PF</span><span>-₹{b.epf.toLocaleString("en-IN")}</span></div>
            <div className="flex justify-between"><span>PT</span><span>-₹{b.pt.toLocaleString("en-IN")}</span></div>
            <div className="flex justify-between"><span>ESIC</span><span>-₹{b.esic.toLocaleString("en-IN")}</span></div>
            <div className="flex justify-between"><span>TDS</span><span>-₹{b.tds.toLocaleString("en-IN")}</span></div>
          </div>
        </div>
      ))}
    </div>
  );
}

function StructureFormModal({
  open,
  mode,
  structure,
  structures,
  onOpenChange,
  onSaved,
}: {
  open: boolean;
  mode: "create" | "rename";
  structure: SalaryStructure | null;
  structures: SalaryStructure[];
  onOpenChange: (v: boolean) => void;
  onSaved: () => void;
}) {
  const [name, setName] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [isActive, setIsActive] = React.useState(false);
  const [cloneFromId, setCloneFromId] = React.useState("");
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    if (open) {
      setName(mode === "rename" ? structure?.name ?? "" : "");
      setDescription(mode === "rename" ? structure?.description ?? "" : "");
      setIsActive(mode === "rename" ? structure?.isActive ?? false : false);
      setCloneFromId("");
    }
  }, [open, mode, structure]);

  const save = async () => {
    if (!name.trim()) return;
    setSaving(true);
    try {
      if (mode === "rename" && structure) {
        await apiFetch(`/api/salary-structures/${structure.id}`, {
          method: "PATCH",
          body: JSON.stringify({ name: name.trim(), description: description.trim() }),
        });
        toast("Structure updated");
      } else {
        await apiFetch("/api/salary-structures", {
          method: "POST",
          body: JSON.stringify({
            name: name.trim(),
            description: description.trim(),
            isActive,
            ...(cloneFromId ? { cloneFromId } : {}),
          }),
        });
        toast("Structure created");
      }
      onOpenChange(false);
      onSaved();
    } catch (e: any) {
      toast(e?.message ?? "Could not save structure", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{mode === "rename" ? "Rename structure" : "New salary structure"}</DialogTitle>
          <DialogDescription>
            {mode === "rename"
              ? "Update the structure name and description."
              : "Create a structure from scratch or clone an existing one."}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label>Structure name</Label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Executive CTC Structure"
            />
          </div>
          <div className="space-y-1.5">
            <Label>Description</Label>
            <Input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Optional description"
            />
          </div>

          {mode === "create" && (
            <>
              <div className="space-y-1.5">
                <Label>Clone components from</Label>
                <Select value={cloneFromId} onValueChange={setCloneFromId}>
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Start fresh (no components)" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">Start fresh (no components)</SelectItem>
                    {structures.map((s) => (
                      <SelectItem key={s.id} value={s.id}>
                        {s.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <label className="flex items-center gap-2 text-[13px]">
                <Checkbox checked={isActive} onCheckedChange={(v) => setIsActive(v === true)} />
                Set as active structure
              </label>
            </>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={save} disabled={saving || !name.trim()}>
            {saving ? <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.5} /> : null}
            {mode === "rename" ? "Save" : "Create structure"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ComponentFormModal({
  open,
  structureId,
  component,
  onOpenChange,
  onSaved,
}: {
  open: boolean;
  structureId: string;
  component: SalaryStructureComponent | null;
  onOpenChange: (v: boolean) => void;
  onSaved: () => void;
}) {
  const [name, setName] = React.useState("");
  const [type, setType] = React.useState<StructureComponentType>("Earning");
  const [calculationType, setCalculationType] = React.useState<StructureCalculationType>("Fixed amount");
  const [value, setValue] = React.useState("0");
  const [taxable, setTaxable] = React.useState(true);
  const [statutory, setStatutory] = React.useState(false);
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    if (open) {
      setName(component?.name ?? "");
      setType(component?.type ?? "Earning");
      setCalculationType(component?.calculationType ?? "Fixed amount");
      setValue(component ? String(component.value) : "0");
      setTaxable(component?.taxable ?? true);
      setStatutory(component?.statutory ?? false);
    }
  }, [open, component]);

  const save = async () => {
    if (!name.trim()) return;
    setSaving(true);
    const payload = {
      name: name.trim(),
      type,
      calculationType,
      value: Number(value) || 0,
      taxable,
      statutory,
    };
    try {
      if (component) {
        await apiFetch(`/api/salary-structures/${structureId}/components/${component.id}`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        });
        toast("Component updated");
      } else {
        await apiFetch(`/api/salary-structures/${structureId}/components`, {
          method: "POST",
          body: JSON.stringify(payload),
        });
        toast("Component added");
      }
      onOpenChange(false);
      onSaved();
    } catch (e: any) {
      toast(e?.message ?? "Could not save component", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{component ? "Edit component" : "Add component"}</DialogTitle>
          <DialogDescription>
            Define how this earning, deduction or contribution is calculated.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label>Component name</Label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Basic, HRA, Employee PF"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Type</Label>
              <Select value={type} onValueChange={(v) => setType(v as StructureComponentType)}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {COMPONENT_TYPES.map((t) => (
                    <SelectItem key={t} value={t}>
                      {t}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Calculation</Label>
              <Select
                value={calculationType}
                onValueChange={(v) => setCalculationType(v as StructureCalculationType)}
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CALCULATION_TYPES.map((t) => (
                    <SelectItem key={t} value={t}>
                      {t}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>Value</Label>
            <Input
              type="number"
              step="any"
              value={value}
              onChange={(e) => setValue(e.target.value)}
            />
          </div>
          <div className="flex items-center gap-6">
            <label className="flex items-center gap-2 text-[13px]">
              <Checkbox checked={taxable} onCheckedChange={(v) => setTaxable(v === true)} />
              Taxable
            </label>
            <label className="flex items-center gap-2 text-[13px]">
              <Checkbox checked={statutory} onCheckedChange={(v) => setStatutory(v === true)} />
              Statutory
            </label>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={save} disabled={saving || !name.trim()}>
            {saving ? <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.5} /> : null}
            {component ? "Save changes" : "Add component"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
