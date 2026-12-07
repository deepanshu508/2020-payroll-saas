import { PrismaClient } from "@prisma/client";
import { hashPassword } from "../src/lib/password";
import { computeSalary } from "../src/lib/salary";

const prisma = new PrismaClient();

// This script is strictly opt-in: it must only be run manually via
// `npm run prisma:seed`. It is destructive (clearData wipes the database), so
// refuse to run against production unless explicitly forced.
if (process.env.NODE_ENV === "production" && process.env.SEED_FORCE !== "1") {
  console.error(
    "[seed] Refusing to run in production. The seed script is destructive and must be invoked manually. Set SEED_FORCE=1 to override."
  );
  process.exit(1);
}

const DEMO_PASSWORD = "demo1234";

type EmployeeSeed = {
  code: string;
  first: string;
  last: string;
  dept: string;
  designation: string;
  location: string;
  ctc: number;
  gender: "Male" | "Female";
  manager: string;
  pan: string;
  uan: string;
  ifsc: string;
  bank: string;
  joined: string;
  dob: string;
  esic?: string;
};

function salaryFromCtc(ctc: number) {
  return computeSalary(ctc);
}

const PRIMARY_EMPLOYEES: EmployeeSeed[] = [
  { code: "2020-0001", first: "Rajeev", last: "Sharma", dept: "Human Resources", designation: "Head of HR", location: "Gurugram", ctc: 2640000, gender: "Male", manager: "Amit Verma", pan: "AKXPS2345L", uan: "100482913344", ifsc: "HDFC0001234", bank: "HDFC Bank", joined: "2018-04-02", dob: "1988-11-14" },
  { code: "2020-0018", first: "Ananya", last: "Iyer", dept: "Engineering", designation: "Staff Software Engineer", location: "Bengaluru", ctc: 2100000, gender: "Female", manager: "Vikram Singh", pan: "BKCPI8821M", uan: "100782346190", ifsc: "ICIC0000441", bank: "ICICI Bank", joined: "2020-08-17", dob: "1995-03-09" },
  { code: "2020-0079", first: "Vikram", last: "Singh", dept: "Engineering", designation: "Engineering Director", location: "Bengaluru", ctc: 3080000, gender: "Male", manager: "Amit Verma", pan: "GKQPS9911H", uan: "100398211455", ifsc: "HDFC0000781", bank: "HDFC Bank", joined: "2016-05-30", dob: "1986-09-03" },
  { code: "2020-0114", first: "Aditya", last: "Menon", dept: "Engineering", designation: "QA Engineer", location: "Remote", ctc: 890000, gender: "Male", manager: "Vikram Singh", pan: "MNVKA1108T", uan: "101134567890", ifsc: "SBIN0001100", bank: "State Bank of India", joined: "2024-01-08", dob: "1997-10-16" },
  { code: "2020-0131", first: "Kavya", last: "Reddy", dept: "Engineering", designation: "Backend Engineer", location: "Bengaluru", ctc: 1560000, gender: "Female", manager: "Vikram Singh", pan: "HMZKR2210Q", uan: "101245670011", ifsc: "YESB0000998", bank: "Yes Bank", joined: "2022-02-07", dob: "1996-04-19" },
  { code: "2020-0148", first: "Rohan", last: "Bhatt", dept: "Engineering", designation: "DevOps Engineer", location: "Gurugram", ctc: 1320000, gender: "Male", manager: "Vikram Singh", pan: "JNMPB6654L", uan: "101098223344", ifsc: "ICIC0001120", bank: "ICICI Bank", joined: "2023-07-10", dob: "1999-01-28" },
  { code: "2020-0042", first: "Mohammed", last: "Rizwan", dept: "Sales", designation: "Regional Sales Manager", location: "Gurugram", ctc: 1800000, gender: "Male", manager: "Rohit Malhotra", pan: "CJZPR7702K", uan: "100661204889", ifsc: "SBIN0004455", bank: "State Bank of India", joined: "2019-01-21", dob: "1991-07-30" },
  { code: "2020-0160", first: "Neha", last: "Kapoor", dept: "Sales", designation: "Account Executive", location: "Delhi", ctc: 960000, gender: "Female", manager: "Mohammed Rizwan", pan: "OPWJT5566E", uan: "101256780022", ifsc: "UTIB0000091", bank: "Axis Bank", joined: "2023-09-11", dob: "1998-06-21" },
  { code: "2020-0171", first: "Rahul", last: "Verma", dept: "Sales", designation: "Sales Development Rep", location: "Gurugram", ctc: 720000, gender: "Male", manager: "Mohammed Rizwan", pan: "ABCPR1122K", uan: "101289900033", ifsc: "KKBK0000441", bank: "Kotak Mahindra Bank", joined: "2024-06-03", dob: "2000-02-14" },
  { code: "2020-0185", first: "Sanjay", last: "Gupta", dept: "Sales", designation: "Key Account Manager", location: "Mumbai", ctc: 1440000, gender: "Male", manager: "Rohit Malhotra", pan: "DEFSG3344P", uan: "101312300044", ifsc: "HDFC0002210", bank: "HDFC Bank", joined: "2021-11-15", dob: "1993-12-01" },
  { code: "2020-0055", first: "Priyanka", last: "Deshmukh", dept: "Finance", designation: "Payroll Manager", location: "Pune", ctc: 1900000, gender: "Female", manager: "Rajeev Sharma", pan: "DVPKD1234P", uan: "100520987766", ifsc: "ICIC0000098", bank: "ICICI Bank", joined: "2017-11-06", dob: "1990-12-18" },
  { code: "2020-0120", first: "Tanvi", last: "Joshi", dept: "Finance", designation: "Accounts Executive", location: "Gurugram", ctc: 670000, gender: "Female", manager: "Priyanka Deshmukh", pan: "OPWJT5566E", uan: "101210987654", esic: "3100223344", ifsc: "UTIB0000091", bank: "Axis Bank", joined: "2023-04-03", dob: "2000-05-24" },
  { code: "2020-0202", first: "Amit", last: "Patel", dept: "Finance", designation: "Finance Analyst", location: "Ahmedabad", ctc: 840000, gender: "Male", manager: "Priyanka Deshmukh", pan: "GHIAP5566T", uan: "101367800055", esic: "3100556677", ifsc: "SBIN0001122", bank: "State Bank of India", joined: "2023-02-20", dob: "1997-08-08" },
  { code: "2020-0067", first: "Arjun", last: "Nair", dept: "Operations", designation: "Operations Lead", location: "Gurugram", ctc: 1020000, gender: "Male", manager: "Amit Verma", pan: "EPVKN3345J", uan: "101001234567", ifsc: "UTIB0000231", bank: "Axis Bank", joined: "2024-09-02", dob: "1998-02-22" },
  { code: "2020-0219", first: "Deepak", last: "Kumar", dept: "Operations", designation: "Operations Executive", location: "Delhi", ctc: 540000, gender: "Male", manager: "Arjun Nair", pan: "JKLDK7788U", uan: "101399900066", esic: "3100667788", ifsc: "PUNB0002233", bank: "Punjab National Bank", joined: "2024-10-14", dob: "1999-09-09" },
];

const LUMAX_EMPLOYEES: EmployeeSeed[] = [
  { code: "LMX-0001", first: "Suresh", last: "Rao", dept: "Engineering", designation: "Plant Engineering Head", location: "Pune", ctc: 2400000, gender: "Male", manager: "CEO", pan: "XYZZR1122A", uan: "100712340011", ifsc: "HDFC0003311", bank: "HDFC Bank", joined: "2015-03-02", dob: "1980-01-15" },
  { code: "LMX-0002", first: "Pooja", last: "Mehta", dept: "Finance", designation: "Finance Controller", location: "Pune", ctc: 1800000, gender: "Female", manager: "CFO", pan: "ABCPM3344B", uan: "100723450022", ifsc: "ICIC0004412", bank: "ICICI Bank", joined: "2016-07-11", dob: "1985-06-20" },
  { code: "LMX-0003", first: "Ravi", last: "Shinde", dept: "Operations", designation: "Production Supervisor", location: "Pune", ctc: 780000, gender: "Male", manager: "Suresh Rao", pan: "DEFRS5566C", uan: "101234560033", esic: "3200112233", ifsc: "SBIN0008811", bank: "State Bank of India", joined: "2019-05-06", dob: "1990-11-30" },
  { code: "LMX-0004", first: "Nikhil", last: "Chavan", dept: "Sales", designation: "Sales Manager", location: "Mumbai", ctc: 1320000, gender: "Male", manager: "VP Sales", pan: "GHINC7788D", uan: "101245670044", ifsc: "AXIS0009911", bank: "Axis Bank", joined: "2018-02-19", dob: "1992-04-11" },
];

async function clearData() {
  await prisma.auditLog.deleteMany();
  await prisma.attendanceRecord.deleteMany();
  await prisma.leaveRequest.deleteMany();
  await prisma.salary.deleteMany();
  await prisma.salaryComponent.deleteMany();
  await prisma.salaryStructureComponent.deleteMany();
  await prisma.salaryStructure.deleteMany();
  await prisma.holiday.deleteMany();
  await prisma.statutoryFiling.deleteMany();
  await prisma.expense.deleteMany();
  await prisma.payrollRun.deleteMany();
  await prisma.employee.deleteMany();
  await prisma.user.deleteMany();
  await prisma.tenant.deleteMany();
}

async function seedTenant(
  tenant: { name: string; domain: string; plan: string; seats: number; maxSeats: number },
  employees: EmployeeSeed[],
  users: { name: string; email: string; role: string; employeeCode?: string }[]
) {
  const createdTenant = await prisma.tenant.create({ data: tenant });

  // Salary components
  const components = [
    { name: "Basic", type: "earning", calculationType: "percentage-of-ctc", value: 45, taxable: true, statutory: true },
    { name: "House Rent Allowance (HRA)", type: "earning", calculationType: "percentage-of-basic", value: 40, taxable: true, statutory: false },
    { name: "Special Allowance", type: "earning", calculationType: "fixed", value: 0, taxable: true, statutory: false },
    { name: "Conveyance Allowance", type: "earning", calculationType: "fixed", value: 1600, taxable: false, statutory: false },
    { name: "Medical Allowance", type: "earning", calculationType: "fixed", value: 1250, taxable: false, statutory: false },
    { name: "Employer PF (12%)", type: "employer-contribution", calculationType: "percentage-of-basic", value: 12, taxable: false, statutory: true },
    { name: "Employer ESIC (3.25%)", type: "employer-contribution", calculationType: "slab", value: 3.25, taxable: false, statutory: true },
    { name: "Employee PF (12%)", type: "deduction", calculationType: "percentage-of-basic", value: 12, taxable: false, statutory: true },
    { name: "Employee ESIC (0.75%)", type: "deduction", calculationType: "slab", value: 0.75, taxable: false, statutory: true },
    { name: "Professional Tax", type: "deduction", calculationType: "slab", value: 200, taxable: false, statutory: true },
    { name: "TDS", type: "deduction", calculationType: "slab", value: 0, taxable: false, statutory: true },
  ];
  for (const c of components) {
    await prisma.salaryComponent.create({ data: { tenantId: createdTenant.id, ...c } });
  }

  // Default active salary structure with the 9 standard components.
  const defaultComponents = [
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
  await prisma.salaryStructure.create({
    data: {
      tenantId: createdTenant.id,
      name: "Default Structure — 2020Technologies",
      description: "Standard fixed-Basic Indian payroll structure",
      isActive: true,
      components: { create: defaultComponents.map((c, i) => ({ ...c, order: i })) },
    },
  });

  // Employees + salary
  const employeeIdByCode: Record<string, string> = {};
  for (const e of employees) {
    const emp = await prisma.employee.create({
      data: {
        tenantId: createdTenant.id,
        employeeCode: e.code,
        firstName: e.first,
        lastName: e.last,
        email: `${e.first.toLowerCase()}.${e.last.toLowerCase()}@${
          tenant.domain.includes("lumax") ? "lumax.in" : "2020technologies.in"
        }`,
        phone: "+91 90000 00000",
        department: e.dept,
        designation: e.designation,
        manager: e.manager,
        location: e.location,
        employmentType: "Full-time",
        status: "Active",
        dateOfJoining: new Date(e.joined),
        dateOfBirth: new Date(e.dob),
        gender: e.gender,
        address: `${e.location}, India`,
        attendanceRate: 96,
        pan: e.pan,
        uan: e.uan,
        esicNumber: e.esic ?? null,
        pfNumber: `${e.code}-PF`,
        aadhaar: "XXXX-XXXX-0000",
        accountNumber: "XXXXXXX0000",
        ifsc: e.ifsc,
        bankName: e.bank,
        accountHolder: `${e.first} ${e.last}`,
        annualCtc: e.ctc,
      },
    });
    employeeIdByCode[e.code] = emp.id;

    const s = salaryFromCtc(e.ctc);
    await prisma.salary.create({
      data: { employeeId: emp.id, tenantId: createdTenant.id, ...s },
    });
  }

  // Users
  for (const u of users) {
    const created = await prisma.user.create({
      data: {
        tenantId: createdTenant.id,
        email: u.email,
        name: u.name,
        role: u.role,
        passwordHash: hashPassword(DEMO_PASSWORD),
      },
    });
    if (u.employeeCode) {
      const employeeId = employeeIdByCode[u.employeeCode];
      if (employeeId) {
        await prisma.employee.update({
          where: { id: employeeId },
          data: { userId: created.id },
        });
      }
    }
  }

  return createdTenant;
}

async function seedAttendance(tenantId: string, employeeIds: string[]) {
  const statuses = ["Present", "Present", "Present", "Present", "Present", "Present", "Present", "Late", "On Leave", "Absent"];
  const today = new Date("2026-11-21T00:00:00");

  for (let d = 30; d >= 1; d--) {
    const date = new Date(today);
    date.setDate(today.getDate() - d);

    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const dd = String(date.getDate()).padStart(2, "0");
    const dateKey = `${y}-${m}-${dd}`;

    for (let i = 0; i < employeeIds.length; i++) {
      const roll = (i * 7 + d * 13) % 100;
      let status = statuses[roll % statuses.length];
      const isWeekend = date.getDay() === 0 || date.getDay() === 6;
      if (isWeekend) status = "Week Off";

      const overtime = roll % 10 === 0 ? 120 : 0;
      const worked = status === "Present" || status === "Late";
      const workMinutes = worked ? 480 : 0;

      await prisma.attendanceRecord.create({
        data: {
          tenantId,
          employeeId: employeeIds[i],
          date: dateKey,
          clockIn: worked ? new Date(date.getTime() + (9 * 60 + 15) * 60000) : null,
          clockOut: worked ? new Date(date.getTime() + (18 * 60 + 30) * 60000) : null,
          status,
          workMinutes,
          overtimeMinutes: worked ? overtime : 0,
          shiftName: "General",
          source: "bulk_import",
        },
      });
    }
  }
}

async function seedLeaveRequests(tenantId: string, employeeIds: string[]) {
  const [a, b, c, d, e] = employeeIds;
  const pending = [
    { employeeId: a, type: "Earned Leave", from: "2026-11-24", to: "2026-11-26", days: 3, reason: "Family function in Chennai", status: "Pending" },
    { employeeId: b, type: "Sick Leave", from: "2026-11-21", to: "2026-11-21", days: 1, reason: "Fever and cold", status: "Pending" },
    { employeeId: c, type: "Casual Leave", from: "2026-11-25", to: "2026-11-25", days: 1, reason: "Personal work", status: "Pending" },
    { employeeId: d, type: "Earned Leave", from: "2026-12-01", to: "2026-12-03", days: 3, reason: "Wedding", status: "Pending" },
    { employeeId: e, type: "Loss of Pay", from: "2026-11-18", to: "2026-11-18", days: 1, reason: "Exhausted leave balance", status: "Pending" },
  ];
  const approved = [
    { employeeId: c, type: "Casual Leave", from: "2026-11-12", to: "2026-11-12", days: 1, reason: "Bank visit", status: "Approved" },
    { employeeId: b, type: "Earned Leave", from: "2026-10-28", to: "2026-10-29", days: 2, reason: "Travel", status: "Approved" },
  ];
  for (const l of [...pending, ...approved]) {
    await prisma.leaveRequest.create({
      data: {
        tenantId,
        employeeId: l.employeeId,
        type: l.type,
        from: new Date(l.from),
        to: new Date(l.to),
        days: l.days,
        reason: l.reason,
        status: l.status,
      },
    });
  }
}

async function seedPayroll(tenantId: string, employeeCount: number) {
  const runs = [
    { period: "August 2026", month: "2026-08", status: "Paid", gross: 18_42_000, ded: 2_41_000, net: 16_01_000, on: "2026-08-30" },
    { period: "September 2026", month: "2026-09", status: "Paid", gross: 18_40_000, ded: 2_40_500, net: 15_99_500, on: "2026-09-30" },
    { period: "October 2026", month: "2026-10", status: "Paid", gross: 18_45_000, ded: 2_42_000, net: 16_03_000, on: "2026-10-30" },
    { period: "November 2026", month: "2026-11", status: "Draft", gross: 18_47_000, ded: 2_42_800, net: 16_04_200 },
  ];
  for (const r of runs) {
    await prisma.payrollRun.create({
      data: {
        tenantId,
        period: r.period,
        month: r.month,
        status: r.status,
        employees: employeeCount,
        grossPay: r.gross,
        deductions: r.ded,
        netPay: r.net,
        processedOn: r.on ? new Date(r.on) : null,
      },
    });
  }
}

async function seedStatutory(tenantId: string) {
  const filings = [
    { name: "PF (EPF) — ECR Challan", period: "Nov 2026", due: "2026-12-15", amount: 214250, status: "Due" },
    { name: "ESIC Contribution", period: "Nov 2026", due: "2026-12-15", amount: 142500, status: "Due" },
    { name: "Professional Tax (Multi-state)", period: "Nov 2026", due: "2026-11-30", amount: 28400, status: "Due" },
    { name: "TDS Return — Form 24Q", period: "Q3 2026", due: "2027-01-15", amount: 705600, status: "Due" },
  ];
  for (const f of filings) {
    const { due, ...rest } = f;
    await prisma.statutoryFiling.create({
      data: { tenantId, ...rest, dueDate: new Date(due) },
    });
  }
}

async function seedHolidays(tenantId: string) {
  const holidays = [
    { name: "Independence Day", date: "2026-08-15", state: "All India", type: "National" },
    { name: "Gandhi Jayanti", date: "2026-10-02", state: "All India", type: "National" },
    { name: "Diwali (Deepavali)", date: "2026-11-08", state: "All India", type: "National" },
    { name: "Christmas Day", date: "2026-12-25", state: "All India", type: "National" },
    { name: "Republic Day", date: "2027-01-26", state: "All India", type: "National" },
  ];
  for (const h of holidays) {
    await prisma.holiday.create({ data: { tenantId, ...h, date: new Date(h.date) } });
  }
}

async function seedAuditHistory(tenantId: string) {
  const logs = [
    { actorName: "Priyanka Deshmukh", actorRole: "PAYROLL_MANAGER", action: "PAYROLL_DISBURSED", entityType: "PayrollRun", entityId: "oct-2026", before: { status: "Approved" }, after: { status: "Paid" } },
    { actorName: "Rajeev Sharma", actorRole: "HR_ADMIN", action: "LEAVE_APPROVED", entityType: "LeaveRequest", entityId: "leave-001", before: { status: "Pending" }, after: { status: "Approved" } },
    { actorName: "Rajeev Sharma", actorRole: "HR_ADMIN", action: "EMPLOYEE_UPDATED", entityType: "Employee", entityId: "2020-0018", before: { uan: null }, after: { uan: "100782346190" } },
    { actorName: "Rajeev Sharma", actorRole: "HR_ADMIN", action: "AUTH_LOGIN", entityType: "User", entityId: "salaryslips", after: { email: "Salaryslips@2020technologies.in" } },
  ];
  for (const l of logs) {
    await prisma.auditLog.create({
      data: {
        tenantId,
        actorName: l.actorName,
        actorRole: l.actorRole,
        action: l.action,
        entityType: l.entityType,
        entityId: l.entityId,
        beforeState: l.before ? JSON.stringify(l.before) : null,
        afterState: l.after ? JSON.stringify(l.after) : null,
        ipAddress: "127.0.0.1",
        createdAt: new Date("2026-11-20T10:30:00"),
      },
    });
  }
}

async function main() {
  console.log("Clearing existing data…");
  await clearData();

  console.log("Seeding primary tenant: 2020Technologies");
  const primary = await seedTenant(
    { name: "2020Technologies", domain: "2020technologies.in", plan: "Enterprise", seats: 142, maxSeats: 250 },
    PRIMARY_EMPLOYEES,
    [
      { name: "Rajeev Sharma", email: "Salaryslips@2020technologies.in", role: "HR_ADMIN", employeeCode: "2020-0001" },
      { name: "Rajeev Sharma", email: "rajeev@2020technologies.in", role: "HR_ADMIN" },
      { name: "Priyanka Deshmukh", email: "priyanka@2020technologies.in", role: "PAYROLL_MANAGER", employeeCode: "2020-0055" },
      { name: "Ananya Iyer", email: "ananya@2020technologies.in", role: "EMPLOYEE", employeeCode: "2020-0018" },
    ]
  );

  const primaryEmployeeIds = (
    await prisma.employee.findMany({ where: { tenantId: primary.id }, select: { id: true } })
  ).map((e) => e.id);

  await seedAttendance(primary.id, primaryEmployeeIds);
  await seedLeaveRequests(primary.id, primaryEmployeeIds);
  await seedPayroll(primary.id, primaryEmployeeIds.length);
  await seedStatutory(primary.id);
  await seedHolidays(primary.id);
  await seedAuditHistory(primary.id);

  console.log("Seeding secondary tenant: Lumax Auto Components");
  const lumax = await seedTenant(
    { name: "Lumax Auto Components", domain: "lumax.2020technologies.in", plan: "Enterprise", seats: 480, maxSeats: 1000 },
    LUMAX_EMPLOYEES,
    [
      { name: "Suresh Rao", email: "suresh.rao@lumax.in", role: "HR_ADMIN", employeeCode: "LMX-0001" },
    ]
  );
  const lumaxEmployeeIds = (
    await prisma.employee.findMany({ where: { tenantId: lumax.id }, select: { id: true } })
  ).map((e) => e.id);
  await seedAttendance(lumax.id, lumaxEmployeeIds);
  await seedPayroll(lumax.id, lumaxEmployeeIds.length);
  await seedStatutory(lumax.id);
  await seedHolidays(lumax.id);

  console.log("Seed complete:");
  console.log(`  - ${primary.name} (${primary.domain}) — ${primaryEmployeeIds.length} employees`);
  console.log(`  - ${lumax.name} (${lumax.domain}) — ${lumaxEmployeeIds.length} employees`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
