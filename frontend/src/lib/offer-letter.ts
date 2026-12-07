import { jsPDF } from "jspdf";
import { numberToIndianWords } from "./format";
import { LOGO_DATA_URI } from "./payslip-assets";
import { getCompanyProfile, fullCompanyAddress } from "./company";

export interface AnnexureRow {
  head: string;
  monthly: number;
  annual: number;
  editable?: boolean;
}

export interface OfferLetterForm {
  employeeId: string | null;
  employeeCode: string;
  employeeName: string;
  salutation: string;
  location: string;
  offerDate: string; // DD.MM.YYYY
  doj: string; // DD.MM.YYYY
  clientName: string;
  designation: string;
  grade: string;
  monthlyCtc: number;
  pfMode: "with" | "without";
  signatoryName: string;
  signatoryTitle: string;
  annexure: AnnexureRow[];
}

export const PF_HEADS = ["Employee Provident Fund", "Employer Provident Fund"] as const;

export function defaultForm(): OfferLetterForm {
  return {
    employeeId: null,
    employeeCode: "",
    employeeName: "",
    salutation: "",
    location: "Delhi NCR.",
    offerDate: "",
    doj: "",
    clientName: "Eresolution Consultancy Services Pvt Ltd",
    designation: "",
    grade: "S1",
    monthlyCtc: 0,
    pfMode: "with",
    signatoryName: "Rahul Nishad",
    signatoryTitle: "COO",
    annexure: [],
  };
}

// Build the Annexure-I rows from a Monthly CTC and PF mode. Every numeric cell
// remains user-editable after this seed.
export function computeAnnexure(monthlyCtc: number, pfMode: "with" | "without"): AnnexureRow[] {
  const ctc = Math.max(0, Number(monthlyCtc) || 0);
  const basic = Math.round(ctc * 0.5);
  const hra = Math.round(basic * 0.5);
  const bonus = Math.min(3000, Math.max(0, ctc - basic - hra));
  const special = Math.max(0, ctc - basic - hra - bonus);
  const epf = pfMode === "with" ? 1875 : 0;
  const employerPf = pfMode === "with" ? 1875 : 0;

  const rows: AnnexureRow[] = [
    { head: "Basic", monthly: basic, annual: basic * 12, editable: true },
    { head: "HRA", monthly: hra, annual: hra * 12, editable: true },
    { head: "Statutory Bonus", monthly: bonus, annual: bonus * 12, editable: true },
    { head: "Special Allowance", monthly: special, annual: special * 12, editable: true },
    { head: "Employee Provident Fund", monthly: epf, annual: epf * 12, editable: true },
    { head: "Employer Provident Fund", monthly: employerPf, annual: employerPf * 12, editable: true },
  ];
  return rows;
}

export function annexureGross(rows: AnnexureRow[]): number {
  return rows.reduce((s, r) => s + (Number(r.monthly) || 0), 0);
}

export function ctcInWords(monthlyCtc: number): string {
  return numberToIndianWords(Number(monthlyCtc) || 0);
}

export function formatMonthlyCtc(monthlyCtc: number): string {
  return (Number(monthlyCtc) || 0).toLocaleString("en-IN");
}

export function firstNameOf(name: string): string {
  return (name || "").trim().split(/\s+/)[0] || "Employee";
}

// ---------------------------------------------------------------------------
// Letter copy (single source of truth for the live preview AND the PDF).
// ---------------------------------------------------------------------------

export function offerLetterClauses(form: OfferLetterForm): { title: string; body: string }[] {
  const c = form.clientName || "the Company";
  const d = form.designation || "the designated role";
  const g = form.grade || "the applicable grade";
  const doj = form.doj || "the date of joining communicated separately";
  const loc = form.location || "the location communicated separately";
  const ctc = formatMonthlyCtc(form.monthlyCtc);

  return [
    {
      title: "1. Appointment",
      body: `We are pleased to offer you employment with ${c} in the capacity of "${d}" in Grade '${g}'. This offer is subject to the terms and conditions set out in this letter.`,
    },
    {
      title: "2. Date of Joining & Effective Date",
      body: `Your employment shall be deemed effective from ${doj}. You are required to report for duty on this date, failing which this offer shall stand withdrawn unless extended in writing.`,
    },
    {
      title: "3. Place of Posting",
      body: `Your initial posting will be at ${loc}. However, the Company reserves the right to transfer you to any other location, department or associate concern, in India or abroad, at its sole discretion.`,
    },
    {
      title: "4. Probation & Confirmation",
      body: "You will be on probation for a period of six (6) months from the date of joining, which may be extended at the Company's discretion. Confirmation shall be subject to satisfactory performance and conduct.",
    },
    {
      title: "5. Remuneration",
      body: `Your Monthly CTC is INR. ${ctc}/- (${ctcInWords(form.monthlyCtc)}). The detailed compensation break-up is set out in Annexure-I to this letter, which forms an integral part of this offer.`,
    },
    {
      title: "6. Salary Structure",
      body: "Your compensation shall be structured as per the Annexure-I attached herewith. Statutory components shall be computed and remitted in accordance with applicable law.",
    },
    {
      title: "7. Statutory Deductions",
      body: "Provident Fund (PF), Employee State Insurance (ESIC), Professional Tax (PT) and Income Tax (TDS) shall be deducted from your salary as applicable under law.",
    },
    {
      title: "8. Performance Review & Increments",
      body: "Your performance will be reviewed periodically. Salary increments, promotions and variable pay, if any, are discretionary and shall be based on performance and business results.",
    },
    {
      title: "9. Working Hours & Attendance",
      body: "You are required to adhere to the working hours, attendance and time-management policies of the Company as communicated from time to time.",
    },
    {
      title: "10. Leave & Holidays",
      body: "You shall be entitled to leave and public holidays in accordance with the Company's leave policy and applicable law, as amended from time to time.",
    },
    {
      title: "11. Confidentiality",
      body: "You shall maintain strict confidentiality of all proprietary, technical and business information of the Company and its clients, both during and after your employment.",
    },
    {
      title: "12. Intellectual Property",
      body: "All inventions, designs, works and intellectual property created by you in the course of employment shall vest solely in the Company.",
    },
    {
      title: "13. Non-Solicitation & Non-Compete",
      body: "During employment and for a reasonable period thereafter, you shall not solicit the Company's employees, clients or business partners, nor engage in competing activities.",
    },
    {
      title: "14. Code of Conduct",
      body: "You are expected to comply with the Company's Code of Conduct, policies and applicable laws at all times and to act with honesty and integrity.",
    },
    {
      title: "15. Background Verification",
      body: "This offer is subject to satisfactory completion of background verification, including references, qualifications and prior employment history.",
    },
    {
      title: "16. Company Property",
      body: "All Company property, including documents, laptops, access cards and data, must be returned in good condition upon separation or on demand.",
    },
    {
      title: "17. Termination / Notice Period",
      body: "Either party may terminate employment by providing the notice period specified in the appointment letter, or payment in lieu thereof, subject to Company policy.",
    },
    {
      title: "18. Resignation",
      body: "Upon resignation, you shall serve the applicable notice period and complete all handover formalities to the satisfaction of the Company.",
    },
    {
      title: "19. Retirement",
      body: "Employment shall stand automatically terminated upon you attaining the age of superannuation as per the Company's policy and applicable law.",
    },
    {
      title: "20. Data Protection & Privacy",
      body: "You shall comply with all applicable data protection and privacy laws and the Company's information-security policies while handling personal and business data.",
    },
    {
      title: "21. Medical Fitness",
      body: "This offer is contingent upon you being medically fit for the duties of the role, as certified where required by the Company.",
    },
    {
      title: "22. Governing Law & Jurisdiction",
      body: "This offer letter shall be governed by the laws of India, and the courts of Delhi shall have exclusive jurisdiction over any dispute arising out of it.",
    },
    {
      title: "23. Acceptance",
      body: "Kindly sign and return the enclosed acceptance copy as confirmation of your acceptance of the terms and conditions of this offer letter.",
    },
  ];
}

export const JOINING_DOCUMENTS: string[] = [
  "Passport-size photographs (4 copies)",
  "Educational qualification certificates (originals for verification)",
  "Experience & relieving letters from previous employers",
  "PAN Card (copy)",
  "Aadhaar Card (copy)",
  "Proof of current address (Aadhaar / Utility Bill)",
  "Bank account details (cancelled cheque / passbook copy)",
  "Form 16 / last salary slip (if applicable)",
];

// ---------------------------------------------------------------------------
// PDF generation (Times New Roman serif, matching the payslip letterhead).
// ---------------------------------------------------------------------------

const PAGE_W = 595.28;
const PAGE_H = 841.89;
const MARGIN = 54;
const CONTENT_W = PAGE_W - MARGIN * 2;

const INK: [number, number, number] = [15, 23, 42];
const SLATE: [number, number, number] = [51, 65, 85];
const MUTED: [number, number, number] = [100, 116, 139];
const BORDER: [number, number, number] = [226, 232, 240];
const HEADER_BG: [number, number, number] = [248, 250, 252];

function setFont(doc: jsPDF, style: "normal" | "bold" | "italic") {
  doc.setFont("times", style);
}

let logoAspect: number | null = null;
function loadLogoAspect(): Promise<number> {
  if (logoAspect !== null) return Promise.resolve(logoAspect);
  return new Promise((resolve) => {
    if (typeof window === "undefined" || typeof Image === "undefined") {
      logoAspect = 1;
      resolve(1);
      return;
    }
    const img = new Image();
    img.onload = () => {
      const w = img.naturalWidth || img.width || 0;
      const h = img.naturalHeight || img.height || 0;
      logoAspect = w && h ? w / h : 1;
      resolve(logoAspect);
    };
    img.onerror = () => {
      logoAspect = 1;
      resolve(1);
    };
    img.src = LOGO_DATA_URI;
  });
}

function writeParagraph(
  doc: jsPDF,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  size: number,
  lineHeight: number,
  color: [number, number, number] = SLATE,
): number {
  setFont(doc, "normal");
  doc.setFontSize(size);
  doc.setTextColor(color[0], color[1], color[2]);
  const lines = doc.splitTextToSize(text, maxWidth) as string[];
  doc.text(lines, x, y);
  return y + lines.length * lineHeight;
}

function writeClauses(
  doc: jsPDF,
  form: OfferLetterForm,
  startY: number,
): { y: number; needsNewPage: boolean } {
  let y = startY;
  const clauses = offerLetterClauses(form);
  for (const clause of clauses) {
    if (y > PAGE_H - MARGIN - 28) {
      doc.addPage();
      y = MARGIN;
    }
    setFont(doc, "bold");
    doc.setFontSize(10.5);
    doc.setTextColor(INK[0], INK[1], INK[2]);
    doc.text(clause.title, MARGIN, y);
    y += 13;
    y = writeParagraph(doc, clause.body, MARGIN, y, CONTENT_W, 10, 13);
    y += 7;
  }
  return { y, needsNewPage: y > PAGE_H - MARGIN - 40 };
}

export async function generateOfferLetterPdf(
  form: OfferLetterForm,
): Promise<{ fileName: string; base64: string }> {
  const aspect = await loadLogoAspect();
  const company = getCompanyProfile();
  const doc = new jsPDF({ unit: "pt", format: "a4", compress: true });

  // ===== Header letterhead =====
  const logoH = 34;
  const logoW = logoH * aspect;
  doc.addImage(LOGO_DATA_URI, "PNG", MARGIN, MARGIN, logoW, logoH);

  const companyName = company.companyName || "2020Technologies";
  setFont(doc, "bold");
  doc.setFontSize(15);
  doc.setTextColor(INK[0], INK[1], INK[2]);
  doc.text(companyName, MARGIN, MARGIN + 22);
  setFont(doc, "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(SLATE[0], SLATE[1], SLATE[2]);
  doc.text(fullCompanyAddress(company), MARGIN, MARGIN + 32);
  doc.setFontSize(8);
  doc.setTextColor(MUTED[0], MUTED[1], MUTED[2]);
  doc.text(
    [company.cin && `CIN: ${company.cin}`, company.pan && `PAN: ${company.pan}`]
      .filter(Boolean)
      .join("  |  "),
    MARGIN,
    MARGIN + 42,
  );

  // Title
  let y = MARGIN + 70;
  setFont(doc, "bold");
  doc.setFontSize(17);
  doc.setTextColor(INK[0], INK[1], INK[2]);
  doc.text("OFFER LETTER", PAGE_W / 2, y, { align: "center" });
  y += 14;
  setFont(doc, "normal");
  doc.setFontSize(9);
  doc.setTextColor(MUTED[0], MUTED[1], MUTED[2]);
  doc.text(`Employee Code - ${form.employeeCode || "—"}`, PAGE_W / 2, y, { align: "center" });
  y += 22;

  doc.setDrawColor(BORDER[0], BORDER[1], BORDER[2]);
  doc.setLineWidth(0.8);
  doc.line(MARGIN, y, PAGE_W - MARGIN, y);
  y += 24;

  // Date (right) + salutation
  setFont(doc, "normal");
  doc.setFontSize(10);
  doc.setTextColor(SLATE[0], SLATE[1], SLATE[2]);
  doc.text(`Date: ${form.offerDate || "—"}`, PAGE_W - MARGIN, y, { align: "right" });
  y += 20;

  setFont(doc, "normal");
  doc.setFontSize(11);
  doc.setTextColor(INK[0], INK[1], INK[2]);
  doc.text(form.employeeName || "Candidate", MARGIN, y);
  y += 14;
  doc.text(form.location, MARGIN, y);
  y += 20;

  y = writeParagraph(doc, `Dear ${form.salutation || firstNameOf(form.employeeName)},`, MARGIN, y, CONTENT_W, 11, 15, INK);
  y += 6;

  // Intro paragraph
  y = writeParagraph(
    doc,
    `We are pleased to offer you the position of "${form.designation || "—"}" in Grade '${form.grade || "—"}' with ${form.clientName || "the Company"}, effective from ${form.doj || "the date communicated separately"}.`,
    MARGIN,
    y,
    CONTENT_W,
    10.5,
    15,
  );
  y += 6;
  y = writeParagraph(
    doc,
    `Your Monthly CTC is INR. ${formatMonthlyCtc(form.monthlyCtc)}/- (${ctcInWords(form.monthlyCtc)}). Your initial posting will be at ${form.location}. The detailed compensation break-up is enclosed as Annexure-I.`,
    MARGIN,
    y,
    CONTENT_W,
    10.5,
    15,
  );
  y += 12;

  // Clauses
  const clauseResult = writeClauses(doc, form, y);
  y = clauseResult.y;

  // ===== Acceptance page =====
  doc.addPage();
  y = MARGIN + 20;
  setFont(doc, "bold");
  doc.setFontSize(14);
  doc.setTextColor(INK[0], INK[1], INK[2]);
  doc.text("ACCEPTANCE", PAGE_W / 2, y, { align: "center" });
  y += 24;

  y = writeParagraph(
    doc,
    `I, ${form.employeeName || "________________"}, have read, understood and accept the terms and conditions set out in this offer letter and Annexure-I. I confirm my acceptance of the offer of employment with ${form.clientName || "the Company"} as "${form.designation || "—"}" in Grade '${form.grade || "—"}' effective from ${form.doj || "—"}.`,
    MARGIN,
    y,
    CONTENT_W,
    10.5,
    16,
  );
  y += 40;

  setFont(doc, "normal");
  doc.setFontSize(10);
  doc.setTextColor(INK[0], INK[1], INK[2]);
  doc.text(`Employee Name : ${form.employeeName || ""}`, MARGIN, y);
  y += 20;
  doc.text(`Employee Code : ${form.employeeCode || ""}`, MARGIN, y);
  y += 20;
  doc.text("Signature : ______________________", MARGIN, y);
  y += 20;
  doc.text("Date : ______________________", MARGIN, y);
  y += 48;

  // Signatory block
  setFont(doc, "bold");
  doc.setFontSize(10.5);
  doc.text("For " + companyName, MARGIN, y);
  y += 14;
  setFont(doc, "normal");
  doc.setFontSize(10);
  doc.setTextColor(SLATE[0], SLATE[1], SLATE[2]);
  doc.text(`${form.signatoryName || "Rahul Nishad"}, ${form.signatoryTitle || "COO"}`, MARGIN, y);

  // ===== Annexure-I =====
  doc.addPage();
  y = MARGIN + 16;
  setFont(doc, "bold");
  doc.setFontSize(14);
  doc.setTextColor(INK[0], INK[1], INK[2]);
  doc.text("ANNEXURE-I : COMPENSATION BREAK-UP", PAGE_W / 2, y, { align: "center" });
  y += 24;

  const metaLines: [string, string][] = [
    ["Employee Name", form.employeeName || "—"],
    ["Grade", form.grade || "—"],
    ["Designation", form.designation || "—"],
    ["Monthly CTC", `INR. ${formatMonthlyCtc(form.monthlyCtc)}/-`],
    ["PF Mode", form.pfMode === "with" ? "With PF" : "Without PF"],
  ];
  setFont(doc, "normal");
  doc.setFontSize(10);
  for (const [label, value] of metaLines) {
    doc.setTextColor(INK[0], INK[1], INK[2]);
    doc.text(`${label}: `, MARGIN, y);
    doc.setTextColor(SLATE[0], SLATE[1], SLATE[2]);
    doc.text(value, MARGIN + 110, y);
    y += 16;
  }
  y += 10;

  // Table
  const tableX = MARGIN;
  const tableW = CONTENT_W;
  const colHeadW = tableW * 0.5;
  const colNumW = tableW * 0.25;
  const headerH = 24;
  const rowH = 22;
  const rows = form.annexure.length ? form.annexure : computeAnnexure(form.monthlyCtc, form.pfMode);

  doc.setFillColor(HEADER_BG[0], HEADER_BG[1], HEADER_BG[2]);
  doc.rect(tableX, y, tableW, headerH, "F");
  doc.setDrawColor(BORDER[0], BORDER[1], BORDER[2]);
  doc.setLineWidth(0.6);
  doc.rect(tableX, y, tableW, headerH);

  setFont(doc, "bold");
  doc.setFontSize(9);
  doc.setTextColor(INK[0], INK[1], INK[2]);
  doc.text("Salary Head", tableX + 10, y + 16);
  doc.text("Monthly Salary", tableX + colHeadW + colNumW - 10, y + 16, { align: "right" });
  doc.text("Annual Salary", tableX + tableW - 10, y + 16, { align: "right" });

  let ty = y + headerH;
  for (const r of rows) {
    doc.setDrawColor(BORDER[0], BORDER[1], BORDER[2]);
    doc.setLineWidth(0.6);
    doc.rect(tableX, ty, tableW, rowH);
    doc.line(tableX + colHeadW, ty, tableX + colHeadW, ty + rowH);
    doc.line(tableX + colHeadW + colNumW, ty, tableX + colHeadW + colNumW, ty + rowH);

    setFont(doc, "normal");
    doc.setFontSize(9);
    doc.setTextColor(SLATE[0], SLATE[1], SLATE[2]);
    doc.text(r.head, tableX + 10, ty + 15);
    doc.setTextColor(INK[0], INK[1], INK[2]);
    doc.text((Number(r.monthly) || 0).toLocaleString("en-IN"), tableX + colHeadW + colNumW - 10, ty + 15, { align: "right" });
    doc.text((Number(r.annual) || 0).toLocaleString("en-IN"), tableX + tableW - 10, ty + 15, { align: "right" });
    ty += rowH;
  }

  // Gross row
  const gross = annexureGross(rows);
  doc.setFillColor(HEADER_BG[0], HEADER_BG[1], HEADER_BG[2]);
  doc.rect(tableX, ty, tableW, rowH + 4, "F");
  doc.setDrawColor(BORDER[0], BORDER[1], BORDER[2]);
  doc.rect(tableX, ty, tableW, rowH + 4);
  setFont(doc, "bold");
  doc.setFontSize(9.5);
  doc.setTextColor(INK[0], INK[1], INK[2]);
  doc.text("Gross (In Hand)", tableX + 10, ty + 15);
  doc.text(gross.toLocaleString("en-IN"), tableX + colHeadW + colNumW - 10, ty + 15, { align: "right" });
  doc.text((gross * 12).toLocaleString("en-IN"), tableX + tableW - 10, ty + 15, { align: "right" });

  ty += rowH + 26;
  writeParagraph(
    doc,
    "Note: Statutory deductions (PF, ESIC, PT, TDS) are deducted as applicable under law. Employer PF is an employer contribution shown for statutory transparency.",
    MARGIN,
    ty,
    CONTENT_W,
    8.5,
    11,
    MUTED,
  );

  // ===== Documents to be submitted =====
  doc.addPage();
  y = MARGIN + 16;
  setFont(doc, "bold");
  doc.setFontSize(14);
  doc.setTextColor(INK[0], INK[1], INK[2]);
  doc.text("DOCUMENTS TO BE SUBMITTED AT THE TIME OF JOINING", PAGE_W / 2, y, { align: "center" });
  y += 26;

  setFont(doc, "normal");
  doc.setFontSize(10);
  for (let i = 0; i < JOINING_DOCUMENTS.length; i++) {
    doc.setTextColor(INK[0], INK[1], INK[2]);
    doc.text(`${i + 1}.`, MARGIN, y);
    doc.setTextColor(SLATE[0], SLATE[1], SLATE[2]);
    y = writeParagraph(doc, JOINING_DOCUMENTS[i], MARGIN + 24, y, CONTENT_W - 24, 10, 14);
    y += 4;
  }

  const dataUri = doc.output("datauristring") as unknown as string;
  const base64 = dataUri.split(",")[1] ?? "";
  const fileName = `OFFER LETTER-${firstNameOf(form.employeeName) || "Candidate"}.pdf`;
  return { fileName, base64 };
}

export async function downloadOfferLetterPdf(form: OfferLetterForm): Promise<void> {
  const { fileName, base64 } = await generateOfferLetterPdf(form);
  // base64 → blob → download
  const byteChars = atob(base64);
  const bytes = new Uint8Array(byteChars.length);
  for (let i = 0; i < byteChars.length; i++) bytes[i] = byteChars.charCodeAt(i);
  const blob = new Blob([bytes], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
