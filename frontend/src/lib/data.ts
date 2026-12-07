import type { Holiday, LeaveRequest } from "./types";

export const CURRENT_USER = {
  name: "Rajeev Sharma",
  firstName: "Rajeev",
  role: "HR Admin",
  email: "Salaryslips@2020technologies.in",
  employeeId: "2020-0001",
};

export const TENANTS = [
  {
    id: "2020technologies.in",
    name: "2020Technologies",
    domain: "2020technologies.in",
    plan: "Enterprise",
    seats: 142,
    maxSeats: 250,
    logoText: "20",
  },
  {
    id: "lumax.2020technologies.in",
    name: "Lumax Auto Components",
    domain: "lumax.2020technologies.in",
    plan: "Enterprise",
    seats: 480,
    maxSeats: 1000,
    logoText: "LX",
  },
] as const;

export const LEAVE_REQUESTS: LeaveRequest[] = [
  {
    id: "l1",
    employeeId: "e2",
    employee: "Ananya Iyer",
    type: "Earned Leave",
    from: "2024-11-18",
    to: "2024-11-22",
    days: 4,
    reason: "Family function in Chennai",
    status: "Pending",
  },
  {
    id: "l2",
    employeeId: "e12",
    employee: "Tanvi Joshi",
    type: "Sick Leave",
    from: "2024-11-20",
    to: "2024-11-20",
    days: 1,
    reason: "Fever and cold",
    status: "Pending",
  },
  {
    id: "l3",
    employeeId: "e6",
    employee: "Sneha Kulkarni",
    type: "Casual Leave",
    from: "2024-11-25",
    to: "2024-11-26",
    days: 2,
    reason: "Personal work",
    status: "Approved",
  },
  {
    id: "l4",
    employeeId: "e8",
    employee: "Kavya Reddy",
    type: "Loss of Pay",
    from: "2024-11-12",
    to: "2024-11-12",
    days: 1,
    reason: "Exhausted leave balance",
    status: "Approved",
  },
];

export const HOLIDAYS: Holiday[] = [
  { id: "h1", name: "Diwali (Deepavali)", date: "2024-10-31", state: "All India", type: "National" },
  { id: "h2", name: "Guru Nanak Jayanti", date: "2024-11-15", state: "Punjab, Haryana", type: "State" },
  { id: "h3", name: "Christmas Day", date: "2024-12-25", state: "All India", type: "National" },
  { id: "h4", name: "Republic Day", date: "2025-01-26", state: "All India", type: "National" },
  { id: "h5", name: "Holi", date: "2025-03-14", state: "All India", type: "National" },
  { id: "h6", name: "Makar Sankranti", date: "2025-01-14", state: "Maharashtra, Karnataka", type: "State" },
  { id: "h7", name: "Pongal", date: "2025-01-14", state: "Tamil Nadu", type: "State" },
  { id: "h8", name: "Eid al-Fitr", date: "2025-03-31", state: "All India", type: "Restricted" },
];

export const STATUTORY_RATES = {
  pfEmployee: 12,
  pfEmployer: 12,
  pfWageCeiling: 15000,
  esicEmployee: 0.75,
  esicEmployer: 3.25,
  esicWageCeiling: 21000,
  professionalTax: {
    maharashtra: 200,
    karnataka: 200,
    haryana: 200,
  },
  tdsOldRegime: "Old Regime (Section 80C etc.)",
  tdsNewRegime: "New Regime (115BAC)",
};

export const SETUP_STEPS = [
  { id: 1, label: "Create tenant workspace", done: true },
  { id: 2, label: "Configure company profile", done: true },
  { id: 3, label: "Invite employees & import data", done: true },
  { id: 4, label: "Set up salary structures", done: true },
  { id: 5, label: "Configure statutory (PF/ESIC/PT/TDS)", done: false },
  { id: 6, label: "Run first payroll", done: false },
];
