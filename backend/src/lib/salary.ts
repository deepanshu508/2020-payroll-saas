// Shared salary & payroll computation helpers used across routes.

export const RATES = {
  pfEmployee: 0.12,
  pfEmployer: 0.12,
  pfWageCeiling: 15000,
  esicEmployee: 0.0075,
  esicEmployer: 0.0325,
  esicWageCeiling: 21000,
  professionalTax: 200,
  conveyance: 1600,
  medicalAllowance: 1250,
};

// Compute a full monthly salary structure from an annual CTC.
// Basic = 50% of CTC, HRA = 40% of Basic, Special Allowance balances the gross,
// plus PF/ESIC employer eligibility. Mirrors the documented salary-structures rule.
export function computeSalary(ctc: number) {
  const annual = Math.max(0, Number(ctc) || 0);
  const gross = Math.round(annual / 12.5);
  const basic = Math.round((annual * 0.5) / 12);
  const hra = Math.round(basic * 0.4);
  const special = Math.max(
    0,
    gross - basic - hra - RATES.conveyance - RATES.medicalAllowance
  );
  return {
    basic,
    hra,
    specialAllowance: special,
    conveyance: RATES.conveyance,
    medicalAllowance: RATES.medicalAllowance,
    otherAllowance: 0,
    grossMonthly: gross,
    employerPf: Math.round(Math.min(basic, RATES.pfWageCeiling) * RATES.pfEmployer),
    employerEsic:
      gross <= RATES.esicWageCeiling ? Math.round(gross * RATES.esicEmployer) : 0,
    annualCTC: annual,
  };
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
