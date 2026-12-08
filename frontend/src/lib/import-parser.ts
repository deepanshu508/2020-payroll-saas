import * as XLSX from "xlsx";

// Shared CSV / Excel import parsing for the People "Import CSV" modal. Mirrors
// the backend `employees.ts` normalization so previews and payloads agree.

const INVISIBLE_RE = /[\u200B-\u200F\u202A-\u202E\u2060-\u2064\uFEFF]/g;

function str(v: unknown): string {
  if (v === null || v === undefined) return "";
  return String(v).trim();
}

function normalizeKey(k: unknown): string {
  return str(k)
    .replace(INVISIBLE_RE, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

function cleanNumberText(v: unknown): string {
  return str(v)
    .replace(INVISIBLE_RE, "")
    .replace(/[\u20B9\u20A8\u09F3]/g, "")
    .replace(/INR/gi, "")
    .replace(/,/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function text(v: unknown): string {
  return str(v).replace(INVISIBLE_RE, "").replace(/\s+/g, " ").trim();
}

function toNumber(v: unknown): number {
  if (v === null || v === undefined) return 0;
  if (typeof v === "number") return isFinite(v) ? v : 0;
  const s = cleanNumberText(v);
  if (!s) return 0;
  const lpa = s.match(/([\d.]+)\s*(lpa|lakh|lac|cr|crore)/i);
  if (lpa) {
    const n = parseFloat(lpa[1]);
    if (!isFinite(n)) return 0;
    return /cr|crore/i.test(lpa[2])
      ? Math.round(n * 10000000)
      : Math.round(n * 100000);
  }
  const cleaned = s.replace(/[^0-9.]/g, "");
  if (!cleaned) return 0;
  const n = parseFloat(cleaned);
  return isFinite(n) ? n : 0;
}

function toDigits(v: unknown): string {
  if (v === null || v === undefined) return "";
  if (typeof v === "number") {
    if (!isFinite(v)) return "";
    return String(Math.round(v));
  }
  const s = cleanNumberText(v).replace(/[^0-9eE.+-]/g, "");
  if (!s) return "";
  if (/[eE]/.test(s)) {
    const n = Number(s);
    if (isFinite(n)) return String(Math.round(n));
  }
  return s.replace(/[^0-9]/g, "");
}

// Parse a PF-applicability cell ("With PF" / "Without PF" / "Yes" / "No" / …).
// Defaults to `true` (With PF) when blank or unrecognised.
function parsePfEnabled(v: unknown): boolean {
  const s = normalizeKey(v);
  if (!s) return true;
  if (["no", "n", "false", "0", "without", "withoutpf", "nopf", "off"].includes(s)) {
    return false;
  }
  return true;
}

function resolveCtc(
  value: unknown,
  header: string
): { monthlyCtc: number; annualCtc: number } {
  const num = toNumber(value);
  if (!num || num <= 0) return { monthlyCtc: 0, annualCtc: 0 };
  const h = header.toLowerCase();
  const monthlyHint = h.includes("month");
  const annualHint =
    h.includes("annual") ||
    h.includes("year") ||
    h.includes("annum") ||
    h.includes("p.a.") ||
    h.includes("lpa") ||
    h.includes("lakh") ||
    h.includes("lac");
  if (monthlyHint && !annualHint) {
    return { monthlyCtc: Math.round(num), annualCtc: Math.round(num * 12) };
  }
  if (annualHint) {
    return { monthlyCtc: Math.round(num / 12), annualCtc: Math.round(num) };
  }
  if (num >= 100000) {
    return { monthlyCtc: Math.round(num / 12), annualCtc: Math.round(num) };
  }
  return { monthlyCtc: Math.round(num), annualCtc: Math.round(num * 12) };
}

function toDateString(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${dd}`;
}

function normalizeDate(v: unknown): string {
  if (v instanceof Date) return toDateString(v);
  if (typeof v === "number" && isFinite(v)) {
    if (v > 20000 && v < 60000) {
      const d = new Date(Math.round((v - 25569) * 86400 * 1000));
      return isNaN(d.getTime()) ? "" : d.toISOString().slice(0, 10);
    }
    return "";
  }
  const s = text(v);
  if (!s) return "";
  // Human-readable dates like "16 June 2025".
  const direct = new Date(s);
  if (!isNaN(direct.getTime())) return toDateString(direct);
  const m = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})$/);
  if (m) {
    const dd = Number(m[1]);
    const mm = Number(m[2]);
    let yy = Number(m[3]);
    if (yy < 100) yy = 2000 + yy;
    return `${String(yy).padStart(4, "0")}-${String(mm).padStart(2, "0")}-${String(
      dd
    ).padStart(2, "0")}`;
  }
  return "";
}

const CANONICAL: Record<string, string[]> = {
  fullName: ["full name", "name", "employee name", "employee"],
  firstName: ["first name"],
  lastName: ["last name"],
  email: ["email", "work email", "mail", "e-mail", "email id"],
  phone: ["phone", "mobile", "contact", "phone number", "mobile number"],
  department: ["department", "dept", "team"],
  designation: ["designation", "title", "role", "position", "designation/role"],
  ctc: [
    "final ctc", "annual ctc", "monthly ctc", "gross ctc", "ctc",
    "annual salary", "monthly salary", "gross salary", "salary",
    "cost to company",
  ],
  joiningDate: ["joining date", "date of joining", "doj", "joining", "date of join"],
  pan: ["pan", "pan number", "pan no"],
  uan: ["uan", "uan number", "uan no"],
  esicNumber: ["esic number", "esic", "esic no"],
  pfNumber: ["pf number", "pf", "pf no"],
  aadhaar: ["aadhaar", "aadhaar number", "aadhar"],
  bankAccount: ["bank account", "account number", "bank account number", "account no", "account"],
  ifsc: ["ifsc", "ifsc code", "bank ifsc"],
  bankName: ["bank name", "bank"],
  gender: ["gender"],
  pf: ["pf", "pf enabled", "pf applicable", "pf applicability", "with pf", "without pf", "pf mode", "pf status"],
  employeeCode: ["employee code", "emp code", "employee id", "code", "emp id"],
  location: ["location", "city"],
};

const NORMALIZED_CANONICAL: Record<string, string[]> = Object.fromEntries(
  Object.entries(CANONICAL).map(([field, aliases]) => [
    field,
    aliases.map(normalizeKey),
  ])
);

function buildHeaderMap(headers: string[]): {
  headerFor: Record<string, string>;
  ctcHeader: string;
} {
  const headerFor: Record<string, string> = {};
  let ctcHeader = "";

  for (const h of headers) {
    const key = normalizeKey(h);
    if (!key) continue;
    for (const [field, aliases] of Object.entries(NORMALIZED_CANONICAL)) {
      if (!headerFor[field] && aliases.includes(key)) {
        headerFor[field] = h;
        if (field === "ctc") ctcHeader = h;
      }
    }
  }

  // Fallback: any header mentioning "ctc" / "salary" / "compensation".
  if (!headerFor["ctc"]) {
    for (const h of headers) {
      const key = normalizeKey(h);
      if (
        key &&
        (key.includes("ctc") || key.includes("salary") || key.includes("compensation"))
      ) {
        headerFor["ctc"] = h;
        ctcHeader = h;
        break;
      }
    }
  }

  return { headerFor, ctcHeader };
}

export interface ImportMappedRow {
  fullName: string;
  email: string;
  phone: string;
  department: string;
  designation: string;
  monthlyCtc: number;
  annualCtc: number;
  joiningDate: string;
  location: string;
  pan: string;
  uan: string;
  esicNumber: string;
  pfNumber: string;
  aadhaar: string;
  bankAccount: string;
  ifsc: string;
  bankName: string;
  gender: string;
  pfEnabled: boolean;
  employeeCode: string;
}

export interface ImportResult {
  fileName: string;
  headers: string[];
  rows: ImportMappedRow[];
}

function mapRow(
  raw: Record<string, unknown>,
  headerFor: Record<string, string>,
  ctcHeader: string
): ImportMappedRow {
  const rawOf = (field: string): unknown => {
    const h = headerFor[field];
    return h ? raw[h] : undefined;
  };
  const strOf = (field: string): string => text(rawOf(field));

  const firstName = strOf("firstName");
  const lastName = strOf("lastName");
  const fullName =
    strOf("fullName") || [firstName, lastName].filter(Boolean).join(" ").trim();

  const ctcRaw = ctcHeader ? raw[ctcHeader] : undefined;
  const { monthlyCtc, annualCtc } = resolveCtc(ctcRaw, ctcHeader);

  return {
    fullName,
    email: strOf("email"),
    phone: strOf("phone"),
    department: strOf("department"),
    designation: strOf("designation"),
    monthlyCtc,
    annualCtc,
    joiningDate: normalizeDate(rawOf("joiningDate")),
    location: strOf("location"),
    pan: strOf("pan"),
    uan: toDigits(rawOf("uan")),
    esicNumber: strOf("esicNumber"),
    pfNumber: strOf("pfNumber"),
    aadhaar: strOf("aadhaar"),
    bankAccount: toDigits(rawOf("bankAccount")),
    ifsc: strOf("ifsc"),
    bankName: strOf("bankName"),
    gender: strOf("gender"),
    pfEnabled: parsePfEnabled(rawOf("pf")),
    employeeCode: strOf("employeeCode"),
  };
}

// Canonical camelCase payload recognised by the backend `/api/employees/bulk`.
// Both `monthlyCtc` and `annualCtc` are sent so the backend can re-derive the
// real CTC even when one of the two is missing or zero.
export function toPayload(row: ImportMappedRow) {
  return {
    fullName: row.fullName,
    email: row.email,
    phone: row.phone,
    department: row.department,
    designation: row.designation,
    monthlyCtc: row.monthlyCtc,
    annualCtc: row.annualCtc,
    joiningDate: row.joiningDate,
    location: row.location,
    pan: row.pan,
    uan: row.uan,
    esicNumber: row.esicNumber,
    pfNumber: row.pfNumber,
    aadhaar: row.aadhaar,
    bankAccount: row.bankAccount,
    ifsc: row.ifsc,
    bankName: row.bankName,
    gender: row.gender,
    pfEnabled: row.pfEnabled,
    employeeCode: row.employeeCode,
  };
}

export async function parseImportFile(file: File): Promise<ImportResult> {
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: "array", cellDates: true });
  if (!wb.SheetNames.length) throw new Error("No sheets found in file");

  // Pick the sheet whose header row matches the most known employee fields, so
  // workbooks with a cover/title sheet (or the real data living on "Sheet2")
  // parse the correct sheet instead of blindly reading the first one.
  let bestRows: Record<string, unknown>[] = [];
  let bestScore = -1;

  for (const name of wb.SheetNames) {
    const json = XLSX.utils.sheet_to_json<Record<string, unknown>>(
      wb.Sheets[name],
      { defval: "" }
    );
    if (!json.length) continue;
    const { headerFor } = buildHeaderMap(Object.keys(json[0] ?? {}));
    const score = Object.keys(headerFor).length;
    if (score > bestScore) {
      bestScore = score;
      bestRows = json;
    }
  }

  const json = bestRows;
  if (!json.length) throw new Error("No rows found in file");

  const headers = Object.keys(json[0] ?? {});
  const { headerFor, ctcHeader } = buildHeaderMap(headers);
  const rows = json
    .map((r) => mapRow(r, headerFor, ctcHeader))
    .filter((r) => r.fullName);

  return { fileName: file.name, headers, rows };
}
