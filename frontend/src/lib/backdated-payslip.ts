// Shared helpers for the "Backdated Payslip" feature — mirrors the standard
// 2020Technologies payroll rules so the modal and the generated PDF agree.

export const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

export interface BackdatedBreakup {
  basic: number;
  hra: number;
  specialAllowance: number;
  employerPf: number;
  employeePf: number;
  grossEarnings: number;
}

// Standard 2020Technologies salary structure from a Monthly CTC:
//   Basic      = min(15,000, 50% of CTC)  (₹15,000 standard; 50% when CTC < ₹30,000)
//   EmployerPF = ₹1,800
//   EmployeePF = ₹1,800
//   HRA        = 40% of (CTC - EmployerPF - Basic)
//   Special    = remaining so Basic + HRA + Special = CTC - EmployerPF
export function computeBackdatedBreakup(monthlyCtc: number): BackdatedBreakup {
  const ctc = Math.max(0, Number(monthlyCtc) || 0);
  const basic = Math.min(15000, Math.round(ctc * 0.5));
  const employerPf = 1800;
  const employeePf = 1800;
  const remaining = Math.max(0, ctc - employerPf - basic);
  const hra = Math.round(remaining * 0.4);
  const specialAllowance = Math.max(0, remaining - hra);
  const grossEarnings = basic + hra + specialAllowance;
  return { basic, hra, specialAllowance, employerPf, employeePf, grossEarnings };
}

// Days in a "YYYY-MM" month.
export function daysInMonth(month: string): number {
  const [y, m] = month.split("-").map(Number);
  if (!y || !m) return 30;
  return new Date(y, m, 0).getDate();
}

// Last day of a "YYYY-MM" month as "YYYY-MM-DD".
export function lastDayOfMonth(month: string): string {
  const [y, m] = month.split("-").map(Number);
  if (!y || !m) return "";
  const day = new Date(y, m, 0).getDate();
  return `${month}-${String(day).padStart(2, "0")}`;
}

// "YYYY-MM" -> "January 2024".
export function monthLabel(month: string): string {
  const [y, m] = month.split("-").map(Number);
  if (!y || !m) return "";
  return `${MONTH_NAMES[m - 1]} ${y}`;
}
