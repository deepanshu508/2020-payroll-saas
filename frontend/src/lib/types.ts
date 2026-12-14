export type RoleMode = "hr-admin" | "employee";

export type EmployeeStatus =
  | "Active"
  | "On Notice"
  | "Probation"
  | "Resigned";

export type Department =
  | "Engineering"
  | "Sales"
  | "Operations"
  | "Finance"
  | "Human Resources"
  | "Marketing"
  | "Customer Success";

export type EmploymentType =
  | "Full-time"
  | "Contract"
  | "Intern"
  | "Consultant";

export type Location = "Gurugram" | "Bengaluru" | "Pune" | "Remote";

export interface BankDetails {
  accountNumber: string;
  ifsc: string;
  bankName: string;
  accountHolder: string;
}

export interface StatutoryDetails {
  pan: string;
  uan: string;
  esicNumber: string;
  pfNumber: string;
  aadhaar: string;
}

export interface SalaryBreakup {
  basic: number;
  hra: number;
  specialAllowance: number;
  conveyance: number;
  medicalAllowance: number;
  otherAllowance: number;
  grossMonthly: number;
  employerPf: number;
  employerEsic: number;
  annualCTC: number;
}

export interface Employee {
  id: string;
  employeeCode: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  department: Department;
  designation: string;
  manager: string;
  location: Location;
  employmentType: EmploymentType;
  status: EmployeeStatus;
  dateOfJoining: string;
  dateOfBirth: string;
  gender: "Male" | "Female" | "Other";
  salary: SalaryBreakup;
  statutory: StatutoryDetails;
  bank: BankDetails;
  emergencyContact: { name: string; relation: string; phone: string };
  address: string;
  attendanceRate: number;
  leaveBalance: { earned: number; sick: number; casual: number };
  pfEnabled?: boolean;
}

export type ApprovalType = "leave" | "overtime" | "regularization";

export interface ApprovalItem {
  id: string;
  type: ApprovalType;
  employee: string;
  employeeCode: string;
  detail: string;
  requestedOn: string;
  duration?: string;
  status: "Pending" | "Approved" | "Rejected";
}

export interface AttendanceRecord {
  id: string;
  employeeId: string;
  date: string;
  clockIn: string;
  clockOut: string;
  status: "Present" | "Late" | "Absent" | "Leave" | "Half Day";
  workHours: number;
  overtimeHours: number;
  shift: string;
}

export interface Holiday {
  id: string;
  name: string;
  date: string;
  state: string;
  type: "National" | "State" | "Restricted";
}

export interface LeaveRequest {
  id: string;
  employeeId: string;
  employee: string;
  type: "Earned Leave" | "Sick Leave" | "Casual Leave" | "Loss of Pay";
  from: string;
  to: string;
  days: number;
  reason: string;
  status: "Pending" | "Approved" | "Rejected";
}

export interface Announcement {
  id: string;
  title: string;
  body: string;
  author: string;
  date: string;
  pinned: boolean;
}

export interface Birthday {
  id: string;
  name: string;
  department: Department;
  date: string;
}

export interface PayrollRun {
  id: string;
  period: string;
  month: string;
  status: "Draft" | "Processing" | "Approved" | "Paid" | "Completed";
  employees: number;
  netPay: number;
  grossPay: number;
  deductions: number;
  processedOn?: string;
}

export interface SalaryComponent {
  id: string;
  name: string;
  type: "earning" | "deduction" | "employer-contribution";
  calculationType: "fixed" | "percentage-of-basic" | "percentage-of-ctc" | "percentage-of-remaining" | "slab";
  value: number;
  taxable: boolean;
  statutory: boolean;
}

export type StructureComponentType =
  | "Earning"
  | "Deduction"
  | "Employer Contribution";

export type StructureCalculationType =
  | "Fixed amount"
  | "% of Basic"
  | "% of Remaining"
  | "% of CTC"
  | "Slab-based";

export interface SalaryStructureComponent {
  id: string;
  name: string;
  type: StructureComponentType;
  calculationType: StructureCalculationType;
  value: number;
  taxable: boolean;
  statutory: boolean;
}

export interface SalaryStructure {
  id: string;
  name: string;
  description: string;
  isActive: boolean;
  components: SalaryStructureComponent[];
}

export interface PayslipEarnings {
  basic: number;
  hra: number;
  specialAllowance: number;
  conveyance: number;
  medicalAllowance: number;
  otherAllowance: number;
  bonus?: number;
  grossEarnings: number;
}

export interface PayslipDeductions {
  epf: number;
  esic: number;
  pt: number;
  tds: number;
  lop: number;
  other?: number;
  employerPf?: number;
  totalDeductions: number;
}

export interface Payslip {
  id?: string;
  employeeId: string;
  employeeCode: string;
  name: string;
  department: string;
  designation: string;
  dateOfJoining: string;
  pan: string;
  uan: string;
  esicNumber: string;
  bankAccount: string;
  ifsc: string;
  bankName: string;
  paidDays: number;
  lopDays: number;
  earnings: PayslipEarnings;
  deductions: PayslipDeductions;
  netPay: number;
  status: string;
  period?: string;
  month?: string;
}

export interface PayslipBatch {
  period: string;
  month: string;
  employees: Payslip[];
  count: number;
}

export interface DashboardSummary {
  date: string;
  month: string;
  activeHeadcount: number;
  latestMonthlyNetPayroll: number;
  latestPayrollPeriod: string | null;
  latestPayrollMonth: string | null;
  attendance: {
    present: number;
    late: number;
    onLeave: number;
    absent: number;
    wfh: number;
    total: number;
  };
  pendingApprovals: number;
  statutory: { due: number; total: number };
  upcomingBirthdays: {
    id: string;
    name: string;
    department: string;
    date: string;
    inDays: number;
  }[];
  upcomingHolidays: {
    id: string;
    name: string;
    date: string;
    type: string;
  }[];
  dayOfMonth: number;
}
