// Shared salary & payroll computation helpers used across routes.

import { prisma } from "./prisma";

export const RATES = {
  pfEmployee: 0.12,
  pfEmployer: 0.12,
  pfWageCeiling: 15000,
  esicEmployee: 0,
  esicEmployer: 0,
  esicWageCeiling: 21000,
  professionalTax: 0,
};

// Fixed-Basic salary structure (matches the Google Sheet).
//   monthlyCtc  = max(16800, annualCtc >= 100000 ? round(annualCtc/12) : round(annualCtc))
//   basic       = 15000
//   employerPf  = 1800 (employer contribution; not in gross, not deducted)
//   remaining   = monthlyCtc - basic - employerPf
//   hra         = round(remaining * 0.40)
//   special     = remaining - hra
//   conveyance  = 0
//   medical     = 0
//   gross       = basic + hra + special
export const FIXED_BASIC = 15000;
export const FIXED_EMPLOYER_PF = 1800;
export const MONTHLY_CTC_FLOOR = 16800;

export function computeSalary(ctc: number, pfEnabled = true) {
  const annual = Math.max(0, Number(ctc) || 0);
  const monthlyCtc = Math.max(
    MONTHLY_CTC_FLOOR,
    annual >= 100000 ? Math.round(annual / 12) : Math.round(annual)
  );
  const basic = FIXED_BASIC;
  // HRA is 40% of the amount left after Basic + the statutory ₹1,800 Employer
  // PF. This base stays the same for "Without PF" so only Special Allowance
  // absorbs the difference.
  const hra = Math.round(
    Math.max(0, monthlyCtc - basic - FIXED_EMPLOYER_PF) * 0.4
  );
  const employerPf = pfEnabled ? FIXED_EMPLOYER_PF : 0;
  // Special Allowance fills whatever is left after Basic + HRA (+ Employer PF).
  const specialAllowance = Math.max(0, monthlyCtc - basic - hra - employerPf);
  const grossMonthly = basic + hra + specialAllowance;
  return {
    basic,
    hra,
    specialAllowance,
    conveyance: 0,
    medicalAllowance: 0,
    otherAllowance: 0,
    grossMonthly,
    employerPf,
    employerEsic:
      grossMonthly <= RATES.esicWageCeiling
        ? Math.round(grossMonthly * RATES.esicEmployer)
        : 0,
    annualCTC: annual,
  };
}

// A salary-structure component in the shape persisted by SalaryStructureComponent.
export interface StructureComponent {
  name: string;
  type: string; // Earning | Deduction | Employer Contribution
  calculationType: string; // Fixed amount | % of Basic | % of Remaining | % of CTC | Slab-based
  value: number;
  taxable: boolean;
  statutory: boolean;
}

type EarningField =
  | "basic"
  | "hra"
  | "specialAllowance"
  | "conveyance"
  | "medicalAllowance"
  | "otherAllowance";

function earningField(name: string): EarningField {
  const n = name.toLowerCase();
  if (n.includes("basic")) return "basic";
  if (n.includes("house rent") || n.includes("hra")) return "hra";
  if (n.includes("special")) return "specialAllowance";
  if (n.includes("conveyance")) return "conveyance";
  if (n.includes("medical")) return "medicalAllowance";
  return "otherAllowance";
}

// Compute a full monthly salary breakdown driven by a set of structure
// components. With the default structure this matches `computeSalary`.
export function computeSalaryFromStructure(
  ctc: number,
  components: StructureComponent[],
  pfEnabled = true,
) {
  const annual = Math.max(0, Number(ctc) || 0);
  const monthlyCtc = Math.max(
    MONTHLY_CTC_FLOOR,
    annual >= 100000 ? Math.round(annual / 12) : Math.round(annual),
  );

  const earnings = components.filter((c) => c.type === "Earning");
  const employer = components.filter((c) => c.type === "Employer Contribution");

  const fields: Record<EarningField, number> = {
    basic: 0,
    hra: 0,
    specialAllowance: 0,
    conveyance: 0,
    medicalAllowance: 0,
    otherAllowance: 0,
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

  // Remaining = monthly CTC minus fixed earnings and fixed employer cost.
  const remaining = Math.max(0, monthlyCtc - fixedEarnings - fixedEmployer);

  // "% of Remaining" components split the remainder; the last absorbs rounding.
  const pctRemaining = earnings.filter(
    (c) => c.calculationType === "% of Remaining",
  );
  let allocated = 0;
  pctRemaining.forEach((c, i) => {
    const isLast = i === pctRemaining.length - 1;
    const amt = isLast
      ? Math.max(0, remaining - allocated)
      : Math.round((remaining * c.value) / 100);
    fields[earningField(c.name)] += amt;
    allocated += amt;
  });

  // "% of Basic" and "% of CTC" earnings.
  for (const c of earnings) {
    if (c.calculationType === "% of Basic") {
      fields[earningField(c.name)] += Math.round((fields.basic * c.value) / 100);
    } else if (c.calculationType === "% of CTC") {
      fields[earningField(c.name)] += Math.round((monthlyCtc * c.value) / 100);
    }
  }

  let employerPf = fixedEmployer;

  // Without PF: no employer PF contribution, and Special Allowance absorbs the
  // difference so the full Monthly CTC lands in grossMonthly.
  if (!pfEnabled) {
    const nonSpecial =
      fields.basic +
      fields.hra +
      fields.conveyance +
      fields.medicalAllowance +
      fields.otherAllowance;
    fields.specialAllowance = Math.max(0, monthlyCtc - nonSpecial);
    employerPf = 0;
  }

  const grossMonthly =
    fields.basic +
    fields.hra +
    fields.specialAllowance +
    fields.conveyance +
    fields.medicalAllowance +
    fields.otherAllowance;

  let employerEsic = 0;
  for (const c of employer) {
    if (c.calculationType === "Slab-based") {
      employerEsic +=
        grossMonthly <= RATES.esicWageCeiling
          ? Math.round((grossMonthly * c.value) / 100)
          : 0;
    }
  }

  return {
    basic: fields.basic,
    hra: fields.hra,
    specialAllowance: fields.specialAllowance,
    conveyance: fields.conveyance,
    medicalAllowance: fields.medicalAllowance,
    otherAllowance: fields.otherAllowance,
    grossMonthly,
    employerPf,
    employerEsic,
    annualCTC: annual,
  };
}

// Employee-side deductions (PF / ESIC / PT / TDS) driven by structure components.
export function computeEmployeeDeductions(
  monthlyGross: number,
  basic: number,
  components: StructureComponent[],
  pfEnabled = true,
) {
  let epf = 0;
  let esic = 0;
  let pt = 0;
  let tds = 0;

  for (const c of components.filter((x) => x.type === "Deduction")) {
    const n = c.name.toLowerCase();
    if (n.includes("pf")) {
      if (!pfEnabled) continue; // Without PF → no employee PF deduction
      if (c.calculationType === "% of Basic") {
        epf += Math.round((Math.min(basic, RATES.pfWageCeiling) * c.value) / 100);
      } else if (c.calculationType === "Fixed amount") {
        epf += c.value;
      }
    } else if (n.includes("esic")) {
      esic +=
        monthlyGross <= RATES.esicWageCeiling
          ? Math.round((monthlyGross * c.value) / 100)
          : 0;
    } else if (n.includes("professional") || n.includes("tax")) {
      pt += c.value;
    } else if (n.includes("tds") || n.includes("income tax")) {
      if (c.calculationType === "Fixed amount") tds += c.value;
    }
  }

  return { epf, esic, pt, tds };
}

// Resolve the active salary structure's components (or null when absent).
export async function getActiveSalaryStructureComponents(
  tenantId: string,
): Promise<StructureComponent[] | null> {
  const structure = await prisma.salaryStructure.findFirst({
    where: { tenantId, isActive: true },
    include: { components: { orderBy: { order: "asc" } } },
  });
  if (!structure) return null;
  return structure.components.map((c) => ({
    name: c.name,
    type: c.type,
    calculationType: c.calculationType,
    value: c.value,
    taxable: c.taxable,
    statutory: c.statutory,
  }));
}

// Compute an employee's salary using the tenant's active structure when present.
export async function computeSalaryForTenant(
  tenantId: string,
  annualCtc: number,
  pfEnabled = true,
) {
  const components = await getActiveSalaryStructureComponents(tenantId);
  if (components && components.length > 0) {
    return computeSalaryFromStructure(annualCtc, components, pfEnabled);
  }
  return computeSalary(annualCtc, pfEnabled);
}

// True when a persisted Salary/Payslip record needs re-deriving: the salary
// structure must match the fixed-Basic rule, and every deduction except PF must
// be zero (totalDeductions === employeePf === 1800).
export function isSalaryStale(
  salary:
    | {
        basic?: number;
        conveyance?: number;
        medicalAllowance?: number;
        grossMonthly?: number;
        esic?: number;
        professionalTax?: number;
        tds?: number;
        lopDeduction?: number;
        totalDeductions?: number;
      }
    | null
    | undefined,
  annualCtc: number,
  pfEnabled = true,
): boolean {
  if (!salary) return true;
  if (Math.round(salary.basic ?? 0) !== FIXED_BASIC) return true;
  if ((salary.conveyance ?? 0) > 0) return true;
  if ((salary.medicalAllowance ?? 0) > 0) return true;
  const expectedGross = computeSalary(annualCtc ?? 0, pfEnabled).grossMonthly;
  if (Math.round(salary.grossMonthly ?? 0) !== expectedGross) return true;
  if ((salary.esic ?? 0) !== 0) return true;
  if ((salary.professionalTax ?? 0) !== 0) return true;
  if ((salary.tds ?? 0) !== 0) return true;
  if ((salary.lopDeduction ?? 0) !== 0) return true;
  if (
    salary.totalDeductions !== undefined &&
    Math.round(salary.totalDeductions) !== FIXED_EMPLOYER_PF
  ) {
    return true;
  }
  return false;
}

export function estimateMonthlyTds(annualCtc: number) {
  const standardDeduction = 50000;
  const sec80C = Math.min(150000, annualCtc * 0.05);
  const taxable = Math.max(0, annualCtc - standardDeduction - sec80C);
  let tax = 0;
  if (taxable > 250000) tax += Math.min(taxable - 250000, 250000) * 0.05;
  if (taxable > 500000) tax += Math.min(taxable - 500000, 500000) * 0.2;
  if (taxable > 1000000) tax += (taxable - 1000000) * 0.3;
  return Math.round(tax / 12);
}

export function daysInMonth(month: string): number {
  const [y, m] = month.split("-").map(Number);
  if (!y || !m) return 30;
  return new Date(y, m, 0).getDate();
}

function normalizeCtc(n: number): number {
  if (!isFinite(n) || n <= 0) return 0;
  // Anything below 1,00,000 is treated as a monthly figure → annualise.
  return Math.round(n < 100000 ? n * 12 : n);
}

// Parse a loose CTC/Salary value: "₹12,00,000", 1200000, 60000 (monthly), "12 LPA".
export function parseCtc(v: unknown): number {
  if (v === null || v === undefined) return 0;
  if (typeof v === "number") return normalizeCtc(v);
  const s = String(v).trim();
  if (!s) return 0;
  const lpa = s.match(/([\d.]+)\s*(lpa|lakh|lac)/i);
  if (lpa) return Math.round(parseFloat(lpa[1]) * 100000);
  const cleaned = s.replace(/[^0-9.]/g, "");
  if (!cleaned) return 0;
  return normalizeCtc(parseFloat(cleaned));
}

export function slugify(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, ".")
    .replace(/^\.+|\.+$/g, "");
}
