import { jsPDF } from "jspdf";
import { numberToIndianWords } from "./format";
import { LOGO_DATA_URI } from "./payslip-assets";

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

// Locked signatory — every generated offer letter carries this signature.
export const SIGNATORY = { name: "Rahul Nishad", title: "COO" } as const;
export const BRAND_NAME = "2020Technologies";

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
    signatoryName: SIGNATORY.name,
    signatoryTitle: SIGNATORY.title,
    annexure: [],
  };
}

// Build the Annexure-I rows from a Monthly CTC and PF mode, mirroring the
// Salary Slip's fixed-Basic structure so both documents always agree.
//
//   basic       = min(15000, monthlyCtc)
//   employerPf  = 1800 when "With PF", else 0
//   employeePf  = 1800 when "With PF", else 0
//   remaining   = max(0, monthlyCtc - basic - employerPf)
//   hra         = round(remaining * 0.40)
//   special     = max(0, remaining - hra)
//
// Every numeric cell remains user-editable after this seed.
export function computeAnnexure(monthlyCtc: number, pfMode: "with" | "without"): AnnexureRow[] {
  const ctc = Math.max(0, Number(monthlyCtc) || 0);
  const basic = Math.min(15000, ctc);
  const employerPf = pfMode === "with" ? 1800 : 0;
  const employeePf = pfMode === "with" ? 1800 : 0;
  const remaining = Math.max(0, ctc - basic - employerPf);
  const hra = Math.round(remaining * 0.4);
  const special = Math.max(0, remaining - hra);

  return [
    { head: "Basic", monthly: basic, annual: basic * 12, editable: true },
    { head: "HRA", monthly: hra, annual: hra * 12, editable: true },
    { head: "Special Allowance", monthly: special, annual: special * 12, editable: true },
    { head: "Employee Provident Fund", monthly: employeePf, annual: employeePf * 12, editable: true },
    { head: "Employer Provident Fund", monthly: employerPf, annual: employerPf * 12, editable: true },
  ];
}

// Gross Earnings = Basic + HRA + Special Allowance (every row except PF).
export function annexureGross(rows: AnnexureRow[]): number {
  return rows
    .filter((r) => !(PF_HEADS as readonly string[]).includes(r.head))
    .reduce((s, r) => s + (Number(r.monthly) || 0), 0);
}

export function annexureEmployerPf(rows: AnnexureRow[]): number {
  return rows
    .filter((r) => r.head === "Employer Provident Fund")
    .reduce((s, r) => s + (Number(r.monthly) || 0), 0);
}

export function annexureEmployeePf(rows: AnnexureRow[]): number {
  return rows
    .filter((r) => r.head === "Employee Provident Fund")
    .reduce((s, r) => s + (Number(r.monthly) || 0), 0);
}

// Total CTC = Gross Earnings + Employer PF.
export function annexureTotalCtc(rows: AnnexureRow[]): number {
  return annexureGross(rows) + annexureEmployerPf(rows);
}

// Net In-Hand = Gross Earnings - Employee PF.
export function annexureNetInHand(rows: AnnexureRow[]): number {
  return annexureGross(rows) - annexureEmployeePf(rows);
}

// Rows actually shown in Annexure-I: when "Without PF" the PF lines are omitted.
export function visibleAnnexureRows(form: OfferLetterForm): AnnexureRow[] {
  const rows = form.annexure.length ? form.annexure : computeAnnexure(form.monthlyCtc, form.pfMode);
  if (form.pfMode === "without") {
    return rows.filter((r) => !(PF_HEADS as readonly string[]).includes(r.head));
  }
  return rows;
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

// Blank designation defaults to "Executive" so the letter never prints empty
// quotes like `""` / `" "`.
export function designationLabel(designation: string): string {
  return (designation || "").trim() || "Executive";
}

// ---------------------------------------------------------------------------
// Letter copy (single source of truth for the live preview AND the PDF).
// ---------------------------------------------------------------------------

export function offerLetterClauses(form: OfferLetterForm): { title: string; body: string }[] {
  const c = form.clientName || "the Company";
  const d = designationLabel(form.designation);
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
      body: "You will be on probation for a period of 03 (Three) months from the date of joining, which may be extended at the Company's discretion. Confirmation shall be subject to satisfactory performance and conduct.",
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
      body: "Either party may terminate this employment by giving 15 days' notice in writing, or salary in lieu thereof, subject to the Company's policy.",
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
      body: "This offer letter shall be governed by the laws of India, and the courts of Karnataka shall have exclusive jurisdiction over any dispute arising out of it.",
    },
    {
      title: "23. Acceptance",
      body: "Kindly sign and return the enclosed acceptance copy as confirmation of your acceptance of the terms and conditions of this offer letter.",
    },
  ];
}

export interface JoiningDoc {
  title: string;
  detail?: string;
}

export const JOINING_DOCUMENTS: JoiningDoc[] = [
  { title: "Education Certificates" },
  { title: "Experience Related" },
  { title: "Others", detail: "4 passport size photographs" },
];

// ---------------------------------------------------------------------------
// PDF generation (Times New Roman serif, clean 2020Technologies letterhead).
// ---------------------------------------------------------------------------

const PAGE_W = 595.28;
const PAGE_H = 841.89;
const MARGIN = 56;
const CONTENT_W = PAGE_W - MARGIN * 2;

const INK: [number, number, number] = [15, 23, 42];
const SLATE: [number, number, number] = [51, 65, 85];
const MUTED: [number, number, number] = [100, 116, 139];
const BRAND_BLUE: [number, number, number] = [30, 58, 138];
const BORDER: [number, number, number] = [203, 213, 225];
const HEADER_BG: [number, number, number] = [248, 250, 252];

// Official 2020Technologies logo (frontend/public/2020-logo.png), natural
// aspect ratio 358:155. Rendered ~38mm wide with proportional height.
const LOGO_ASPECT = 358 / 155;
const LOGO_WIDTH = 108; // pt (~38mm)
const LOGO_HEIGHT = LOGO_WIDTH / LOGO_ASPECT;

function setFont(doc: jsPDF, style: "normal" | "bold" | "italic") {
  doc.setFont("times", style);
}

// Clean letterhead: logo top-left + right-aligned "Private & Confidential" +
// bottom border rule. Returns content start Y so nothing ever overlaps.
function drawBrandHeader(doc: jsPDF): number {
  doc.addImage(LOGO_DATA_URI, "PNG", MARGIN, MARGIN + 2, LOGO_WIDTH, LOGO_HEIGHT);

  setFont(doc, "normal");
  doc.setFontSize(8);
  doc.setTextColor(MUTED[0], MUTED[1], MUTED[2]);
  doc.text("Private & Confidential", PAGE_W - MARGIN, MARGIN + 14, { align: "right" });

  const ruleY = MARGIN + 2 + LOGO_HEIGHT + 8;
  doc.setDrawColor(BRAND_BLUE[0], BRAND_BLUE[1], BRAND_BLUE[2]);
  doc.setLineWidth(1.2);
  doc.line(MARGIN, ruleY, PAGE_W - MARGIN, ruleY);

  return ruleY + 16;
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

function writeClauses(doc: jsPDF, form: OfferLetterForm, startY: number): number {
  let y = startY;
  for (const clause of offerLetterClauses(form)) {
    if (y > PAGE_H - MARGIN - 36) {
      doc.addPage();
      y = drawBrandHeader(doc);
    }
    setFont(doc, "bold");
    doc.setFontSize(10.5);
    doc.setTextColor(INK[0], INK[1], INK[2]);
    doc.text(clause.title, MARGIN, y);
    y += 13;
    y = writeParagraph(doc, clause.body, MARGIN, y, CONTENT_W, 10, 13);
    y += 7;
  }
  return y;
}

// Cursive signature PNG (canvas) for embedding in jsPDF.
export function generateSignatureDataUri(): string | null {
  if (typeof document === "undefined") return null;
  try {
    const canvas = document.createElement("canvas");
    canvas.width = 260;
    canvas.height = 90;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.clearRect(0, 0, 260, 90);
    ctx.font = 'italic 600 40px "Segoe Script", "Brush Script MT", "Snell Roundhand", cursive';
    ctx.fillStyle = "#1e3a8a";
    ctx.textBaseline = "alphabetic";
    ctx.fillText("Rahul", 10, 56);
    ctx.strokeStyle = "#1e3a8a";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(12, 66);
    ctx.bezierCurveTo(70, 76, 150, 62, 235, 72);
    ctx.stroke();
    return canvas.toDataURL("image/png");
  } catch {
    return null;
  }
}

function underlineText(doc: jsPDF, text: string, x: number, y: number) {
  doc.text(text, x, y, { align: "center" });
  const w = doc.getTextWidth(text);
  doc.setDrawColor(INK[0], INK[1], INK[2]);
  doc.setLineWidth(0.8);
  doc.line(x - w / 2, y + 3, x + w / 2, y + 3);
}

export async function generateOfferLetterPdf(
  form: OfferLetterForm,
): Promise<{ fileName: string; base64: string }> {
  const doc = new jsPDF({ unit: "pt", format: "a4", compress: true });

  // ===== Page 1: letterhead + top block =====
  let y = drawBrandHeader(doc);

  // Date (right) + Sub line
  setFont(doc, "normal");
  doc.setFontSize(10);
  doc.setTextColor(SLATE[0], SLATE[1], SLATE[2]);
  doc.text(form.offerDate || "", PAGE_W - MARGIN, y, { align: "right" });
  y += 18;
  setFont(doc, "bold");
  doc.setFontSize(11);
  doc.setTextColor(INK[0], INK[1], INK[2]);
  doc.text("Sub: Offer Letter", MARGIN, y);
  y += 26;

  // Centered bold underlined title
  setFont(doc, "bold");
  doc.setFontSize(18);
  doc.setTextColor(INK[0], INK[1], INK[2]);
  underlineText(doc, "OFFER LETTER", PAGE_W / 2, y);
  y += 16;
  setFont(doc, "normal");
  doc.setFontSize(10);
  doc.setTextColor(MUTED[0], MUTED[1], MUTED[2]);
  doc.text(`Employee Code - ${form.employeeCode || "—"}`, PAGE_W / 2, y, { align: "center" });
  y += 28;

  // Addressee block
  setFont(doc, "normal");
  doc.setFontSize(11);
  doc.setTextColor(INK[0], INK[1], INK[2]);
  doc.text(`${form.employeeName || "Candidate"},`, MARGIN, y);
  y += 14;
  doc.text(form.location, MARGIN, y);
  y += 22;
  doc.text(`Dear ${form.salutation || firstNameOf(form.employeeName)},`, MARGIN, y);
  y += 22;

  // Intro paragraphs
  y = writeParagraph(
    doc,
    `We are pleased to offer you the position of "${designationLabel(form.designation)}" in Grade '${form.grade || "—"}' with ${form.clientName || "the Company"}, effective from ${form.doj || "the date communicated separately"}.`,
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
  y += 14;

  y = writeClauses(doc, form, y);

  // ===== Acceptance page =====
  doc.addPage();
  y = drawBrandHeader(doc) + 14;
  setFont(doc, "bold");
  doc.setFontSize(15);
  doc.setTextColor(INK[0], INK[1], INK[2]);
  doc.text("ACCEPTANCE", PAGE_W / 2, y, { align: "center" });
  y += 26;

  y = writeParagraph(
    doc,
    `I, ${form.employeeName || "________________"}, have read, understood and accept the terms and conditions set out in this offer letter and Annexure-I. I confirm my acceptance of the offer of employment with ${form.clientName || "the Company"} as "${designationLabel(form.designation)}" in Grade '${form.grade || "—"}' effective from ${form.doj || "—"}.`,
    MARGIN,
    y,
    CONTENT_W,
    10.5,
    16,
  );
  y += 44;

  setFont(doc, "normal");
  doc.setFontSize(10.5);
  doc.setTextColor(INK[0], INK[1], INK[2]);
  doc.text(`Employee Name : ${form.employeeName || ""}`, MARGIN, y);
  y += 22;
  doc.text(`Employee Code : ${form.employeeCode || ""}`, MARGIN, y);
  y += 22;
  doc.text("Signature : ______________________", MARGIN, y);
  y += 22;
  doc.text("Date : ______________________", MARGIN, y);
  y += 60;

  // Signatory block with signature graphic
  setFont(doc, "bold");
  doc.setFontSize(11);
  doc.setTextColor(INK[0], INK[1], INK[2]);
  doc.text(`For ${BRAND_NAME},`, MARGIN, y);
  y += 16;

  const sigDataUri = generateSignatureDataUri();
  if (sigDataUri) {
    doc.addImage(sigDataUri, "PNG", MARGIN, y, 130, 45);
    y += 48;
  } else {
    y += 12;
  }
  setFont(doc, "bold");
  doc.setFontSize(10.5);
  doc.setTextColor(INK[0], INK[1], INK[2]);
  doc.text(SIGNATORY.name, MARGIN, y);
  y += 13;
  setFont(doc, "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(SLATE[0], SLATE[1], SLATE[2]);
  doc.text(SIGNATORY.title, MARGIN, y);

  // ===== Annexure-I =====
  doc.addPage();
  y = drawBrandHeader(doc) + 8;
  setFont(doc, "bold");
  doc.setFontSize(14);
  doc.setTextColor(INK[0], INK[1], INK[2]);
  doc.text("Annexure -I : Compensation Break-up", PAGE_W / 2, y, { align: "center" });
  y += 24;

  const metaLines: [string, string][] = [
    ["Employee Name", form.employeeName || "—"],
    ["Grade", form.grade || "—"],
    ["Designation", designationLabel(form.designation)],
  ];
  setFont(doc, "normal");
  doc.setFontSize(10);
  for (const [label, value] of metaLines) {
    doc.setTextColor(INK[0], INK[1], INK[2]);
    doc.text(`${label} : `, MARGIN, y);
    doc.setTextColor(SLATE[0], SLATE[1], SLATE[2]);
    doc.text(value, MARGIN + 110, y);
    y += 16;
  }
  y += 12;

  // Table
  const tableX = MARGIN;
  const tableW = CONTENT_W;
  const colHeadW = tableW * 0.5;
  const colNumW = tableW * 0.25;
  const headerH = 24;
  const rowH = 24;
  const rows = visibleAnnexureRows(form);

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
    doc.text(r.head, tableX + 10, ty + 16);
    doc.setTextColor(INK[0], INK[1], INK[2]);
    doc.text((Number(r.monthly) || 0).toLocaleString("en-IN"), tableX + colHeadW + colNumW - 10, ty + 16, { align: "right" });
    doc.text((Number(r.annual) || 0).toLocaleString("en-IN"), tableX + tableW - 10, ty + 16, { align: "right" });
    ty += rowH;
  }

  // Summary rows: Gross Earnings, Total CTC, Net In-Hand.
  const summaryRows: [string, number][] = [
    ["Gross Earnings", annexureGross(rows)],
    ["Total CTC", annexureTotalCtc(rows)],
    ["Net In-Hand", annexureNetInHand(rows)],
  ];
  for (const [label, value] of summaryRows) {
    doc.setFillColor(HEADER_BG[0], HEADER_BG[1], HEADER_BG[2]);
    doc.rect(tableX, ty, tableW, rowH, "F");
    doc.setDrawColor(BORDER[0], BORDER[1], BORDER[2]);
    doc.setLineWidth(0.6);
    doc.rect(tableX, ty, tableW, rowH);
    doc.line(tableX + colHeadW, ty, tableX + colHeadW, ty + rowH);
    doc.line(tableX + colHeadW + colNumW, ty, tableX + colHeadW + colNumW, ty + rowH);
    setFont(doc, "bold");
    doc.setFontSize(9.5);
    doc.setTextColor(INK[0], INK[1], INK[2]);
    doc.text(label, tableX + 10, ty + 16);
    doc.text(value.toLocaleString("en-IN"), tableX + colHeadW + colNumW - 10, ty + 16, { align: "right" });
    doc.text((value * 12).toLocaleString("en-IN"), tableX + tableW - 10, ty + 16, { align: "right" });
    ty += rowH;
  }
  ty += 30;

  // Documents to be submitted
  setFont(doc, "bold");
  doc.setFontSize(11);
  doc.setTextColor(INK[0], INK[1], INK[2]);
  doc.text("Documents to be submitted at the time of joining:", MARGIN, ty);
  ty += 20;

  setFont(doc, "normal");
  doc.setFontSize(10);
  JOINING_DOCUMENTS.forEach((d, i) => {
    doc.setTextColor(INK[0], INK[1], INK[2]);
    doc.text(`${i + 1}. ${d.title}`, MARGIN + 10, ty);
    ty += 16;
    if (d.detail) {
      doc.setTextColor(SLATE[0], SLATE[1], SLATE[2]);
      doc.text(`   ${d.detail}`, MARGIN + 24, ty);
      ty += 16;
    }
  });

  const dataUri = doc.output("datauristring") as unknown as string;
  const base64 = dataUri.split(",")[1] ?? "";
  const fileName = `OFFER LETTER-${firstNameOf(form.employeeName) || "Candidate"}.pdf`;
  return { fileName, base64 };
}

export async function downloadOfferLetterPdf(form: OfferLetterForm): Promise<void> {
  const { fileName, base64 } = await generateOfferLetterPdf(form);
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
