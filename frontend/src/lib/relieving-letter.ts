import { jsPDF } from "jspdf";
import { LOGO_DATA_URI } from "./payslip-assets";
import { SIGNATORY, generateSignatureDataUri } from "./offer-letter";

export interface RelievingLetterForm {
  employeeId: string | null;
  employeeCode: string;
  employeeName: string;
  salutation: string;
  designation: string;
  department: string;
  location: string;
  issueDate: string; // DD.MM.YYYY
  dateOfJoining: string; // DD.MM.YYYY
  resignationDate: string; // DD.MM.YYYY
  lastWorkingDay: string; // DD.MM.YYYY
  includeExperience: boolean;
}

export const BRAND_NAME = "2020Technologies";

export function defaultRelievingForm(): RelievingLetterForm {
  return {
    employeeId: null,
    employeeCode: "",
    employeeName: "",
    salutation: "",
    designation: "",
    department: "",
    location: "",
    issueDate: "",
    dateOfJoining: "",
    resignationDate: "",
    lastWorkingDay: "",
    includeExperience: false,
  };
}

export function relievingLetterTitle(includeExperience: boolean): string {
  return includeExperience ? "RELIEVING CUM EXPERIENCE LETTER" : "RELIEVING LETTER";
}

// Reference number 2020TECH/REL/<Year>/<EmpCode>.
export function relievingRefNo(form: RelievingLetterForm): string {
  const yearMatch = (form.issueDate || "").match(/(\d{4})/);
  const year = yearMatch ? yearMatch[1] : String(new Date().getFullYear());
  const code = (form.employeeCode || "").trim() || "NA";
  return `2020TECH/REL/${year}/${code}`;
}

export function firstNameOf(name: string): string {
  return (name || "").trim().split(/\s+/)[0] || "Employee";
}

// Shared body copy (single source of truth for the live preview AND the PDF).
export function relievingParagraphs(form: RelievingLetterForm): string[] {
  const d = form.designation || "the position held";
  const dept = form.department || "the department";
  const doj = form.dateOfJoining || "the date of joining";
  const lwd = form.lastWorkingDay || "the last working day";
  const resignationRef = form.resignationDate
    ? `This is with reference to your resignation dated ${form.resignationDate}, which has been accepted by the management.`
    : `This is with reference to your resignation, which has been accepted by the management.`;

  const paragraphs: string[] = [
    `${resignationRef} We hereby confirm that you have been relieved from your duties and responsibilities with ${BRAND_NAME} with effect from the closing hours of ${lwd}.`,
    `You were associated with us from ${doj} to ${lwd}, during which period you held the position of "${d}" in the "${dept}" department. During your tenure, you made valuable contributions to the growth of the organization.`,
  ];

  if (form.includeExperience) {
    paragraphs.push(
      `We confirm that your conduct and performance during the period of your employment were found to be satisfactory, and that you have handed over all company property, documents and responsibilities in your possession. Your full and final settlement with the company has been cleared.`
    );
  }

  paragraphs.push(
    `We appreciate your contributions and wish you every success in your future endeavours.`
  );

  return paragraphs;
}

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

const LOGO_ASPECT = 358 / 155;
const LOGO_WIDTH = 108;
const LOGO_HEIGHT = LOGO_WIDTH / LOGO_ASPECT;

function setFont(doc: jsPDF, style: "normal" | "bold" | "italic") {
  doc.setFont("times", style);
}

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
): number {
  setFont(doc, "normal");
  doc.setFontSize(size);
  doc.setTextColor(INK[0], INK[1], INK[2]);
  const lines = doc.splitTextToSize(text, maxWidth) as string[];
  doc.text(lines, x, y);
  return y + lines.length * lineHeight;
}

function underlineText(doc: jsPDF, text: string, x: number, y: number) {
  doc.text(text, x, y, { align: "center" });
  const w = doc.getTextWidth(text);
  doc.setDrawColor(INK[0], INK[1], INK[2]);
  doc.setLineWidth(0.8);
  doc.line(x - w / 2, y + 3, x + w / 2, y + 3);
}

export async function generateRelievingLetterPdf(
  form: RelievingLetterForm,
): Promise<{ fileName: string; base64: string }> {
  const doc = new jsPDF({ unit: "pt", format: "a4", compress: true });

  let y = drawBrandHeader(doc);

  // Reference number (left) + issue date (right).
  setFont(doc, "normal");
  doc.setFontSize(10);
  doc.setTextColor(SLATE[0], SLATE[1], SLATE[2]);
  doc.text(`Ref No: ${relievingRefNo(form)}`, MARGIN, y);
  doc.text(form.issueDate || "", PAGE_W - MARGIN, y, { align: "right" });
  y += 28;

  // Title (centered, bold, underlined).
  setFont(doc, "bold");
  doc.setFontSize(17);
  doc.setTextColor(INK[0], INK[1], INK[2]);
  underlineText(doc, relievingLetterTitle(form.includeExperience), PAGE_W / 2, y);
  y += 30;

  // Addressee + salutation.
  setFont(doc, "normal");
  doc.setFontSize(11);
  doc.setTextColor(INK[0], INK[1], INK[2]);
  doc.text(`${form.employeeName || "Employee"},`, MARGIN, y);
  y += 14;
  doc.text(form.location, MARGIN, y);
  y += 22;
  doc.text(`Dear ${form.salutation || firstNameOf(form.employeeName)},`, MARGIN, y);
  y += 22;

  // Body paragraphs.
  for (const p of relievingParagraphs(form)) {
    y = writeParagraph(doc, p, MARGIN, y, CONTENT_W, 10.5, 15);
    y += 10;
  }

  // Signatory block.
  y += 24;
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

  const dataUri = doc.output("datauristring") as unknown as string;
  const base64 = dataUri.split(",")[1] ?? "";
  const fileName = `Relieving_Letter_${form.employeeCode || "NA"}_${firstNameOf(form.employeeName) || "Employee"}.pdf`;
  return { fileName, base64 };
}

export async function downloadRelievingLetterPdf(form: RelievingLetterForm): Promise<void> {
  const { fileName, base64 } = await generateRelievingLetterPdf(form);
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
