"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  ColumnDef,
  ColumnFiltersState,
  SortingState,
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getSortedRowModel,
  useReactTable,
} from "@tanstack/react-table";
import { Search, Plus, Upload, ChevronDown, ChevronUp, ChevronsUpDown, Pencil, Trash2, Loader2, FileText, FileSignature } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { StatusPill } from "@/components/ui/status-pill";
import { EmployeeDrawer } from "@/components/people/employee-drawer";
import { EditEmployeeDialog } from "@/components/people/edit-employee-dialog";
import { ImportCsvDialog } from "@/components/people/import-csv-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { Employee } from "@/lib/types";
import { formatINR, initials } from "@/lib/format";
import { apiFetch } from "@/lib/api";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";

function mapApiEmployee(e: any): Employee {
  const s = e.salary ?? {};
  return {
    id: e.id,
    employeeCode: e.employeeCode,
    firstName: e.firstName,
    lastName: e.lastName,
    email: e.email,
    phone: e.phone,
    department: e.department,
    designation: e.designation,
    manager: e.manager ?? "",
    location: e.location,
    employmentType: e.employmentType,
    status: e.status,
    dateOfJoining: e.dateOfJoining?.slice(0, 10) ?? "",
    dateOfBirth: e.dateOfBirth?.slice(0, 10) ?? "",
    gender: e.gender,
    salary: {
      basic: s.basic ?? 0,
      hra: s.hra ?? 0,
      specialAllowance: s.specialAllowance ?? 0,
      conveyance: s.conveyance ?? 0,
      medicalAllowance: s.medicalAllowance ?? 0,
      otherAllowance: s.otherAllowance ?? 0,
      grossMonthly: s.grossMonthly ?? 0,
      employerPf: s.employerPf ?? 0,
      employerEsic: s.employerEsic ?? 0,
      annualCTC: s.annualCTC || e.annualCtc || 0,
    },
    statutory: {
      pan: e.pan ?? "",
      uan: e.uan ?? "",
      esicNumber: e.esicNumber ?? "",
      pfNumber: e.pfNumber ?? "",
      aadhaar: e.aadhaar ?? "",
    },
    bank: {
      accountNumber: e.accountNumber ?? "",
      ifsc: e.ifsc ?? "",
      bankName: e.bankName ?? "",
      accountHolder: e.accountHolder ?? "",
    },
    emergencyContact: { name: "", relation: "", phone: "" },
    address: e.address ?? "",
    attendanceRate: e.attendanceRate ?? 0,
    leaveBalance: { earned: 0, sick: 0, casual: 0 },
    pfEnabled: e.pfEnabled ?? true,
  };
}

export default function PeoplePage() {
  const router = useRouter();
  const [data, setData] = React.useState<Employee[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [sorting, setSorting] = React.useState<SortingState>([]);
  const [columnFilters, setColumnFilters] = React.useState<ColumnFiltersState>([]);
  const [rowSelection, setRowSelection] = React.useState({});
  const [selected, setSelected] = React.useState<Employee | null>(null);
  const [drawerOpen, setDrawerOpen] = React.useState(false);
  const [importOpen, setImportOpen] = React.useState(false);
  const [editEmployee, setEditEmployee] = React.useState<Employee | null>(null);
  const [editOpen, setEditOpen] = React.useState(false);
  const [deleteOpen, setDeleteOpen] = React.useState(false);
  const [deleting, setDeleting] = React.useState(false);
  const [deleteTarget, setDeleteTarget] = React.useState<Employee | null>(null);
  const [singleDeleting, setSingleDeleting] = React.useState(false);
  const [bulkEditOpen, setBulkEditOpen] = React.useState(false);
  const [bulkPf, setBulkPf] = React.useState<boolean>(true);
  const [bulkSaving, setBulkSaving] = React.useState(false);

  const loadEmployees = React.useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await apiFetch<{ data: any[] }>("/api/employees");
      // Always sync to the backend response, including an empty list (so a
      // full bulk-delete correctly shows "0 employees"). Never fall back to
      // mock employees when the backend is loading or returns [].
      setData(Array.isArray(res.data) ? res.data.map(mapApiEmployee) : []);
    } catch {
      setData([]);
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Live fetch from the backend with a clean loading state (no seed data).
  React.useEffect(() => {
    loadEmployees();
  }, [loadEmployees]);

  const columns = React.useMemo<ColumnDef<Employee>[]>(
    () => [
      {
        id: "select",
        header: ({ table }) => (
          <Checkbox
            checked={table.getIsAllPageRowsSelected()}
            onCheckedChange={(v) => table.toggleAllPageRowsSelected(!!v)}
            aria-label="Select all"
          />
        ),
        cell: ({ row }) => (
          <Checkbox
            checked={row.getIsSelected()}
            onCheckedChange={(v) => row.toggleSelected(!!v)}
            aria-label="Select row"
          />
        ),
        enableSorting: false,
        enableHiding: false,
      },
      {
        accessorKey: "name",
        header: "Employee",
        cell: ({ row }) => (
          <div className="flex items-center gap-2.5">
            <Avatar>
              <AvatarFallback>
                {initials(row.original.firstName, row.original.lastName)}
              </AvatarFallback>
            </Avatar>
            <div className="leading-tight">
              <div className="font-medium text-foreground">
                {row.original.firstName} {row.original.lastName}
              </div>
              <div className="text-[11px] text-muted-foreground">
                {row.original.email}
              </div>
            </div>
          </div>
        ),
      },
      {
        accessorKey: "employeeCode",
        header: "Emp Code",
        cell: ({ row }) => (
          <span className="tabular-nums text-muted-foreground">
            {row.original.employeeCode}
          </span>
        ),
      },
      {
        accessorKey: "department",
        header: "Department",
      },
      {
        accessorKey: "designation",
        header: "Designation",
      },
      {
        accessorKey: "location",
        header: "Location",
      },
      {
        accessorKey: "status",
        header: "Status",
        cell: ({ row }) => <StatusPill status={row.original.status} />,
      },
      {
        accessorKey: "ctc",
        header: () => <div className="text-right">Annual CTC</div>,
        cell: ({ row }) => (
          <div className="text-right tabular-nums font-medium text-foreground">
            {formatINR(row.original.salary.annualCTC)}
          </div>
        ),
      },
      {
        id: "actions",
        header: () => <div className="text-right">Actions</div>,
        enableSorting: false,
        cell: ({ row }) => (
          <div className="flex justify-end gap-1">
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7 text-[#2563EB] hover:bg-[#EFF6FF]"
              title="Generate Offer Letter"
              onClick={(e) => {
                e.stopPropagation();
                router.push(`/offer-letter?employeeId=${row.original.id}`);
              }}
            >
              <FileText className="h-3.5 w-3.5" strokeWidth={1.5} />
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="h-7"
              onClick={(e) => {
                e.stopPropagation();
                setEditEmployee(row.original);
                setEditOpen(true);
              }}
            >
              <Pencil className="h-3.5 w-3.5" strokeWidth={1.5} />
              Edit
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7 text-[#B91C1C] hover:bg-[#FEF2F2]"
              aria-label="Delete employee"
              onClick={(e) => {
                e.stopPropagation();
                setDeleteTarget(row.original);
              }}
            >
              <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
            </Button>
          </div>
        ),
      },
    ],
    []
  );

  const table = useReactTable({
    data,
    columns,
    state: { sorting, columnFilters, rowSelection },
    onSortingChange: setSorting,
    onColumnFiltersChange: setColumnFilters,
    onRowSelectionChange: setRowSelection,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
  });

  const openEmployee = (emp: Employee) => {
    setSelected(emp);
    setDrawerOpen(true);
  };

  const selectedIds = table.getSelectedRowModel().rows.map((r) => r.original.id);

  const confirmDelete = async () => {
    setDeleting(true);
    try {
      const res = await apiFetch<{ deletedCount?: number; deletedIds?: string[] }>(
        "/api/employees/bulk-delete",
        {
          method: "POST",
          body: JSON.stringify({ ids: selectedIds }),
        }
      );
      const deletedIds = res?.deletedIds ?? selectedIds;
      const deletedCount = res?.deletedCount ?? deletedIds.length;

      // Optimistically drop the deleted rows from local state, then re-fetch
      // so the count and rows stay in sync with the database.
      setData((prev) => prev.filter((e) => !deletedIds.includes(e.id)));
      setRowSelection({});
      setDeleteOpen(false);
      await loadEmployees();

      toast(`${deletedCount} employee(s) deleted`);
    } catch (e: any) {
      toast(e?.message ?? "Delete failed", "error");
    } finally {
      setDeleting(false);
    }
  };

  const confirmSingleDelete = async () => {
    if (!deleteTarget) return;
    setSingleDeleting(true);
    try {
      await apiFetch(`/api/employees/${deleteTarget.id}`, { method: "DELETE" });
      setData((prev) => prev.filter((e) => e.id !== deleteTarget.id));
      setDeleteTarget(null);
      await loadEmployees();
      toast(`${deleteTarget.firstName} ${deleteTarget.lastName} deleted`);
    } catch (e: any) {
      toast(e?.message ?? "Delete failed", "error");
    } finally {
      setSingleDeleting(false);
    }
  };

  const confirmBulkEdit = async () => {
    if (selectedIds.length === 0) return;
    setBulkSaving(true);
    try {
      await Promise.all(
        selectedIds.map((id) =>
          apiFetch(`/api/employees/${id}`, {
            method: "PATCH",
            body: JSON.stringify({ pfEnabled: bulkPf }),
          })
        )
      );
      toast(`PF Applicability updated for ${selectedIds.length} employee(s)`);
      setBulkEditOpen(false);
      await loadEmployees();
    } catch (e: any) {
      toast(e?.message ?? "Bulk edit failed", "error");
    } finally {
      setBulkSaving(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="People"
        description={`${data.length} employees across ${new Set(data.map((e) => e.department)).size} departments`}
        actions={
          <>
            <Button variant="outline" onClick={() => router.push("/offer-letter")}>
              <FileText className="h-4 w-4" strokeWidth={1.5} />
              Generate Offer Letter
            </Button>
            <Button variant="outline" onClick={() => router.push("/relieving-letter")}>
              <FileSignature className="h-4 w-4" strokeWidth={1.5} />
              Generate Relieving Letter
            </Button>
            <Button variant="outline" onClick={() => setImportOpen(true)}>
              <Upload className="h-4 w-4" strokeWidth={1.5} />
              Import CSV
            </Button>
            <Button
              onClick={() => router.push("/onboarding")}
            >
              <Plus className="h-4 w-4" strokeWidth={1.5} />
              Add Employee
            </Button>
          </>
        }
      />

      {/* Toolbar */}
      <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full max-w-xs">
          <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" strokeWidth={1.5} />
          <Input
            placeholder="Search name, email, code…"
            value={(table.getColumn("name")?.getFilterValue() as string) ?? ""}
            onChange={(e) => table.getColumn("name")?.setFilterValue(e.target.value)}
            className="pl-8"
          />
        </div>
        <div className="flex items-center gap-2">
          <Select
            value={(table.getColumn("department")?.getFilterValue() as string) ?? "all"}
            onValueChange={(v) =>
              table.getColumn("department")?.setFilterValue(v === "all" ? "" : v)
            }
          >
            <SelectTrigger className="w-[180px]">
              <SelectValue placeholder="All departments" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All departments</SelectItem>
              {Array.from(new Set(data.map((e) => e.department))).map((d) => (
                <SelectItem key={d} value={d}>
                  {d}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select
            value={(table.getColumn("status")?.getFilterValue() as string) ?? "all"}
            onValueChange={(v) =>
              table.getColumn("status")?.setFilterValue(v === "all" ? "" : v)
            }
          >
            <SelectTrigger className="w-[150px]">
              <SelectValue placeholder="All statuses" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              <SelectItem value="Active">Active</SelectItem>
              <SelectItem value="Probation">Probation</SelectItem>
              <SelectItem value="On Notice">On Notice</SelectItem>
              <SelectItem value="Resigned">Resigned</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Bulk selection bar */}
      {Object.keys(rowSelection).length > 0 && (
        <div className="mb-3 flex items-center justify-between rounded-md border border-accent/30 bg-[#EFF6FF] px-3 py-2">
          <span className="text-[13px] font-medium text-foreground">
            {Object.keys(rowSelection).length} selected
          </span>
          <div className="flex items-center gap-2">
            <Button size="sm" variant="outline" onClick={() => setRowSelection({})}>
              Clear
            </Button>
            <Button size="sm" variant="outline" onClick={() => setBulkEditOpen(true)}>
              Bulk Edit
            </Button>
            <Button size="sm" variant="outline" className="border-[#B91C1C] text-[#B91C1C] hover:bg-[#FEF2F2]">
              Offboard
            </Button>
            <Button size="sm" variant="destructive" onClick={() => setDeleteOpen(true)}>
              <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
              Delete Selected ({selectedIds.length})
            </Button>
          </div>
        </div>
      )}

      {/* Table */}
      <div className="rounded-lg border border-slate-200 bg-white">
        <Table>
          <TableHeader>
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow key={headerGroup.id} className="hover:bg-transparent">
                {headerGroup.headers.map((header) => {
                  const sorted = header.column.getIsSorted();
                  return (
                    <TableHead
                      key={header.id}
                      className={cn(
                        (header.column.id === "ctc" || header.column.id === "actions") &&
                          "text-right"
                      )}
                    >
                      {header.isPlaceholder ? null : header.column.getCanSort() ? (
                        <button
                          className="inline-flex cursor-pointer select-none items-center gap-1 uppercase tracking-wider"
                          onClick={header.column.getToggleSortingHandler()}
                        >
                          {flexRender(header.column.columnDef.header, header.getContext())}
                          {sorted === "asc" ? (
                            <ChevronUp className="h-3 w-3" strokeWidth={1.5} />
                          ) : sorted === "desc" ? (
                            <ChevronDown className="h-3 w-3" strokeWidth={1.5} />
                          ) : (
                            <ChevronsUpDown className="h-3 w-3 opacity-40" strokeWidth={1.5} />
                          )}
                        </button>
                      ) : (
                        flexRender(header.column.columnDef.header, header.getContext())
                      )}
                    </TableHead>
                  );
                })}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={columns.length} className="h-24 text-center text-muted-foreground">
                  <Loader2 className="mx-auto mb-2 h-5 w-5 animate-spin" strokeWidth={1.5} />
                  Loading employees…
                </TableCell>
              </TableRow>
            ) : table.getRowModel().rows.length ? (
              table.getRowModel().rows.map((row) => (
                <TableRow
                  key={row.id}
                  data-state={row.getIsSelected() && "selected"}
                  className="cursor-pointer"
                  onClick={() => openEmployee(row.original)}
                >
                  {row.getVisibleCells().map((cell) => (
                    <TableCell
                      key={cell.id}
                      className={cn(
                        (cell.column.id === "ctc" || cell.column.id === "actions") &&
                          "text-right"
                      )}
                    >
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={columns.length} className="h-24 text-center text-muted-foreground">
                  No employees found.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      <EmployeeDrawer
        employee={selected}
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
      />
      <EditEmployeeDialog
        employee={editEmployee}
        open={editOpen}
        onOpenChange={setEditOpen}
        onSaved={loadEmployees}
      />
      <ImportCsvDialog
        open={importOpen}
        onOpenChange={setImportOpen}
        onImport={loadEmployees}
      />

      <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Delete employees</DialogTitle>
            <DialogDescription>
              Are you sure you want to permanently delete {selectedIds.length} selected
              employee{selectedIds.length === 1 ? "" : "s"}? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteOpen(false)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={confirmDelete} disabled={deleting}>
              {deleting ? "Deleting…" : "Delete permanently"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={deleteTarget !== null}
        onOpenChange={(v) => !v && setDeleteTarget(null)}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              Delete {deleteTarget?.firstName} {deleteTarget?.lastName} (
              {deleteTarget?.employeeCode})?
            </DialogTitle>
            <DialogDescription>
              This will permanently remove the employee and their attendance/payroll
              records. This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteTarget(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={confirmSingleDelete}
              disabled={singleDeleting}
            >
              {singleDeleting ? "Deleting…" : "Delete permanently"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={bulkEditOpen} onOpenChange={setBulkEditOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Bulk Edit — PF Applicability</DialogTitle>
            <DialogDescription>
              Apply PF Applicability to {selectedIds.length} selected employee
              {selectedIds.length === 1 ? "" : "s"}.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <span className="text-[12px] font-medium text-[#475569]">
                PF Applicability
              </span>
              <Select value={bulkPf ? "with" : "without"} onValueChange={(v) => setBulkPf(v === "with")}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="with">With PF (Default)</SelectItem>
                  <SelectItem value="without">Without PF</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setBulkEditOpen(false)}>
              Cancel
            </Button>
            <Button onClick={confirmBulkEdit} disabled={bulkSaving}>
              {bulkSaving ? "Saving…" : "Apply"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
