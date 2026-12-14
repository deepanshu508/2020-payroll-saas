import { jsPDF } from "jspdf";
import type { Payslip } from "./types";
import { numberToIndianWords, formatDate } from "./format";
import { LOGO_DATA_URI } from "./payslip-assets";
import { getCompanyProfile, fullCompanyAddress } from "./company";

const PAGE_W = 595.28;
const MARGIN = 34; // ~12mm (@page margin)
const CONTENT_W = PAGE_W - MARGIN * 2;

const INK: [number, number, number] = [15, 23, 42]; // #0F172A
const SLATE: [number, number, number] = [71, 85, 105]; // #475569
const MUTED: [number, number, number] = [100, 116, 139]; // #64748B
const BORDER: [number, number, number] = [226, 232, 240]; // #E2E8F0
const HEADER_BG: [number, number, number] = [248, 250, 252]; // #F8FAFC
const GREEN_BORDER: [number, number, number] = [209, 250, 229]; // #D1FAE5
const GREEN_FILL: [number, number, number] = [240, 253, 244]; // #F0FDF4
const GREEN_ACCENT: [number, number, number] = [16, 185, 129]; // #10B981

function inr(n: number): string {
  const v = Number(n) || 0;
  return `Rs. ${v.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function maskAccount(acc: string): string {
  const clean = (acc || "").replace(/[^0-9A-Za-z]/g, "");
  if (!clean) return "—";
  if (clean.length <= 4) return clean;
  return `${"X".repeat(Math.min(clean.length - 4, 8))} ${clean.slice(-4)}`;
}

function amountInWords(n: number): string {
  const core = numberToIndianWords(n)
    .replace(/^Rupees\s+/, "")
    .replace(/\s+Only$/, "");
  return `Indian Rupee ${core} Only`;
}

function setFont(doc: jsPDF, style: "normal" | "bold") {
  doc.setFont("helvetica", style);
}

function text(
  doc: jsPDF,
  str: string,
  x: number,
  y: number,
  opts?: { align?: "left" | "right" | "center" },
) {
  doc.text(str, x, y, { align: opts?.align ?? "left" });
}

function roundedBox(
  doc: jsPDF,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fill?: [number, number, number],
  stroke?: [number, number, number],
  lineWidth = 1,
) {
  if (fill) {
    doc.setFillColor(fill[0], fill[1], fill[2]);
    doc.roundedRect(x, y, w, h, r, r, "F");
  }
  if (stroke) {
    doc.setDrawColor(stroke[0], stroke[1], stroke[2]);
    doc.setLineWidth(lineWidth);
    doc.roundedRect(x, y, w, h, r, r, "S");
  }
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

export function renderPayslip(doc: jsPDF, p: Payslip, period: string, logoAspectRatio: number) {
  const company = getCompanyProfile();
  const e = p.earnings;
  const d = p.deductions;
  const employerPf =
    d.employerPf ??
    (d.epf > 0 ? Math.round(Math.min(e.basic, 15000) * 0.12) : 0);

  // ===== Header: logo + company details (left), month (right) =====
  const logoH = 36;
  const logoW = logoH * logoAspectRatio;
  doc.addImage(LOGO_DATA_URI, "PNG", MARGIN, MARGIN, logoW, logoH);

  const detailTop = MARGIN + logoH + 8;
  setFont(doc, "bold");
  doc.setFontSize(11);
  doc.setTextColor(INK[0], INK[1], INK[2]);
  text(doc, company.companyName, MARGIN, detailTop + 11);
  setFont(doc, "normal");
  doc.setFontSize(8);
  doc.setTextColor(SLATE[0], SLATE[1], SLATE[2]);
  text(doc, fullCompanyAddress(company), MARGIN, detailTop + 22);
  doc.setFontSize(7.5);
  doc.setTextColor(MUTED[0], MUTED[1], MUTED[2]);
  text(doc, `CIN: ${company.cin} | PF: ${company.pfCode} | ESIC: ${company.esicCode}`, MARGIN, detailTop + 33);

  setFont(doc, "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(MUTED[0], MUTED[1], MUTED[2]);
  text(doc, "Payslip For the Month", PAGE_W - MARGIN, MARGIN + 24, { align: "right" });
  setFont(doc, "bold");
  doc.setFontSize(16);
  doc.setTextColor(INK[0], INK[1], INK[2]);
  text(doc, period, PAGE_W - MARGIN, MARGIN + 46, { align: "right" });

  let y = detailTop + 33 + 16;
  doc.setDrawColor(BORDER[0], BORDER[1], BORDER[2]);
  doc.setLineWidth(0.8);
  doc.line(MARGIN, y, PAGE_W - MARGIN, y);

  // ===== Employee summary (2-zone split) =====
  y += 18;
  setFont(doc, "bold");
  doc.setFontSize(8);
  doc.setTextColor(MUTED[0], MUTED[1], MUTED[2]);
  text(doc, "EMPLOYEE SUMMARY", MARGIN, y);
  y += 16;

  const zoneTop = y;
  const leftW = CONTENT_W * 0.62;
  const rightW = CONTENT_W * 0.35;
  const leftX = MARGIN;
  const rightX = PAGE_W - MARGIN - rightW;

  const rows: [string, string][] = [
    ["Employee Name", p.name],
    ["Employee ID", p.employeeCode],
    ["Designation", p.designation],
    ["Department", p.department],
    ["Date of Joining", p.dateOfJoining ? formatDate(p.dateOfJoining) : "—"],
    ["PAN / UAN", `${p.pan || "—"} / ${p.uan || "—"}`],
    [
      "ESIC / Bank",
      `${p.esicNumber || "—"} | ${p.bankName || "—"} (${maskAccount(p.bankAccount)} - ${p.ifsc || "—"})`,
    ],
  ];

  const labelW = 92;
  const rowH = 22;
  rows.forEach(([label, value], i) => {
    const ry = zoneTop + i * rowH + 13;
    setFont(doc, "bold");
    doc.setFontSize(8.5);
    doc.setTextColor(INK[0], INK[1], INK[2]);
    text(doc, label, leftX, ry);
    setFont(doc, "normal");
    doc.setFontSize(8);
    doc.setTextColor(SLATE[0], SLATE[1], SLATE[2]);
    text(doc, ":", leftX + labelW, ry);
    doc.setTextColor(INK[0], INK[1], INK[2]);
    text(doc, value, leftX + labelW + 10, ry);
  });

  // Right net-pay card
  const cardH = 96;
  roundedBox(doc, rightX, zoneTop, rightW, cardH, 6, GREEN_FILL, GREEN_BORDER, 1);
  doc.setFillColor(GREEN_ACCENT[0], GREEN_ACCENT[1], GREEN_ACCENT[2]);
  doc.roundedRect(rightX, zoneTop, 5, cardH, 3, 3, "F");

  const cx = rightX + 16;
  setFont(doc, "bold");
  doc.setFontSize(15);
  doc.setTextColor(INK[0], INK[1], INK[2]);
  text(doc, inr(p.netPay), cx, zoneTop + 32);
  setFont(doc, "normal");
  doc.setFontSize(8);
  doc.setTextColor(MUTED[0], MUTED[1], MUTED[2]);
  text(doc, "Total Net Pay", cx, zoneTop + 46);

  doc.setDrawColor(GREEN_BORDER[0], GREEN_BORDER[1], GREEN_BORDER[2]);
  doc.setLineWidth(0.8);
  doc.setLineDashPattern([3, 3], 0);
  doc.line(cx, zoneTop + 56, rightX + rightW - 14, zoneTop + 56);
  doc.setLineDashPattern([], 0);

  setFont(doc, "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(INK[0], INK[1], INK[2]);
  text(doc, `Paid Days : ${p.paidDays}`, cx, zoneTop + 74);
  text(doc, `LOP Days : ${p.lopDays}`, cx, zoneTop + 88);

  y = zoneTop + Math.max(rows.length * rowH, cardH) + 20;

  // ===== Unified 4-column earnings & deductions table =====
  const earnings: [string, number][] = [
    ["Basic Salary", e.basic],
    ["HRA", e.hra],
    ["Special Allowance", e.specialAllowance],
  ];
  if (e.bonus) earnings.push(["Bonus / Incentive", e.bonus]);

  const allDeductions: [string, number][] = [
    ["Employee EPF (12%)", d.epf],
    [`LOP Deduction (${p.lopDays} days)`, d.lop],
    ["Employer PF (12%)", employerPf],
    ["ESIC (0.75%)", d.esic],
    ["Professional Tax", d.pt],
    ["Income Tax (TDS)", d.tds],
  ];
  if (d.other) allDeductions.push(["Other Deductions", d.other]);
  const deductions = allDeductions.filter(([, v]) => v > 0);

  const maxRows = Math.max(earnings.length, deductions.length);
  const tableX = MARGIN;
  const tableW = CONTENT_W;
  const headerH = 26;
  const tableRowH = 17;
  const summaryH = 28;
  const tableH = headerH + maxRows * tableRowH + summaryH;

  roundedBox(doc, tableX, y, tableW, tableH, 6, undefined, BORDER, 1);

  const halfX = tableX + tableW / 2;
  const padL = tableX + 12;
  const padR = tableX + tableW - 12;

  doc.setFillColor(HEADER_BG[0], HEADER_BG[1], HEADER_BG[2]);
  doc.roundedRect(tableX, y, tableW, headerH + 6, 6, 6, "F");
  doc.rect(tableX, y + headerH, tableW, 6, "F");

  setFont(doc, "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(INK[0], INK[1], INK[2]);
  text(doc, "EARNINGS", padL, y + 17);
  text(doc, "AMOUNT", halfX - 12, y + 17, { align: "right" });
  text(doc, "DEDUCTIONS", halfX + 12, y + 17);
  text(doc, "AMOUNT", padR, y + 17, { align: "right" });

  for (let i = 0; i < maxRows; i++) {
    const ry = y + headerH + i * tableRowH + 12;
    const er = earnings[i];
    const dr = deductions[i];
    if (er) {
      setFont(doc, "normal");
      doc.setFontSize(8.5);
      doc.setTextColor(SLATE[0], SLATE[1], SLATE[2]);
      text(doc, er[0], padL, ry);
      doc.setTextColor(INK[0], INK[1], INK[2]);
      text(doc, inr(er[1]), halfX - 12, ry, { align: "right" });
    }
    if (dr) {
      setFont(doc, "normal");
      doc.setFontSize(8.5);
      doc.setTextColor(SLATE[0], SLATE[1], SLATE[2]);
      text(doc, dr[0], halfX + 12, ry);
      doc.setTextColor(INK[0], INK[1], INK[2]);
      text(doc, inr(dr[1]), padR, ry, { align: "right" });
    }
  }

  const sumTop = y + tableH - summaryH;
  doc.setFillColor(HEADER_BG[0], HEADER_BG[1], HEADER_BG[2]);
  doc.roundedRect(tableX, sumTop, tableW, summaryH, 6, 6, "F");
  doc.rect(tableX, sumTop, tableW, 6, "F");
  doc.setDrawColor(BORDER[0], BORDER[1], BORDER[2]);
  doc.setLineWidth(0.8);
  doc.line(tableX, sumTop, tableX + tableW, sumTop);

  setFont(doc, "bold");
  doc.setFontSize(9.5);
  doc.setTextColor(INK[0], INK[1], INK[2]);
  text(doc, "Gross Earnings", padL, sumTop + 19);
  text(doc, inr(e.grossEarnings), halfX - 12, sumTop + 19, { align: "right" });
  text(doc, "Total Deductions", halfX + 12, sumTop + 19);
  text(doc, inr(d.totalDeductions), padR, sumTop + 19, { align: "right" });

  // Middle divider (drawn on top so it spans header, rows and summary)
  doc.setDrawColor(BORDER[0], BORDER[1], BORDER[2]);
  doc.setLineWidth(0.8);
  doc.line(halfX, y, halfX, y + tableH);

  y += tableH + 18;

  setFont(doc, "normal");
  doc.setFontSize(7);
  doc.setTextColor(MUTED[0], MUTED[1], MUTED[2]);
  if (employerPf > 0) {
    text(
      doc,
      "Note: Employer PF (12%) is an employer contribution shown for statutory transparency and is not deducted from net pay.",
      MARGIN,
      y,
    );
    y += 16;
  } else {
    y += 4;
  }

  // ===== Total net payable bar =====
  const barH = 46;
  const amountW = 170;
  const gx = MARGIN + CONTENT_W - amountW;
  doc.setFillColor(GREEN_FILL[0], GREEN_FILL[1], GREEN_FILL[2]);
  doc.rect(gx, y, amountW, barH, "F");
  roundedBox(doc, MARGIN, y, CONTENT_W, barH, 6, undefined, BORDER, 1);
  doc.setDrawColor(BORDER[0], BORDER[1], BORDER[2]);
  doc.setLineWidth(0.8);
  doc.line(gx, y, gx, y + barH);

  setFont(doc, "bold");
  doc.setFontSize(11);
  doc.setTextColor(INK[0], INK[1], INK[2]);
  text(doc, "TOTAL NET PAYABLE", MARGIN + 14, y + 20);
  setFont(doc, "normal");
  doc.setFontSize(8);
  doc.setTextColor(MUTED[0], MUTED[1], MUTED[2]);
  text(doc, "Gross Earnings - Total Deductions", MARGIN + 14, y + 34);
  setFont(doc, "bold");
  doc.setFontSize(16);
  doc.setTextColor(INK[0], INK[1], INK[2]);
  text(doc, inr(p.netPay), PAGE_W - MARGIN - 14, y + 31, { align: "right" });

  y += barH + 12;

  setFont(doc, "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(SLATE[0], SLATE[1], SLATE[2]);
  text(doc, `Amount In Words : ${amountInWords(p.netPay)}`, PAGE_W - MARGIN, y, { align: "right" });

  y += 20;
  doc.setDrawColor(BORDER[0], BORDER[1], BORDER[2]);
  doc.setLineWidth(0.8);
  doc.line(MARGIN, y, PAGE_W - MARGIN, y);
  y += 14;
  setFont(doc, "normal");
  doc.setFontSize(8);
  doc.setTextColor(MUTED[0], MUTED[1], MUTED[2]);
  text(
    doc,
    "-- This is a system-generated payslip and does not require a physical signature. --",
    PAGE_W / 2,
    y,
    { align: "center" },
  );
}

export async function downloadPayslipPdf(payslip: Payslip, period: string) {
  const aspect = await loadLogoAspect();
  const doc = new jsPDF({ unit: "pt", format: "a4", compress: true });
  renderPayslip(doc, payslip, period, aspect);
  doc.save(`Payslip_${payslip.employeeCode}_${period.replace(/\s+/g, "_")}.pdf`);
}

export async function downloadAllPayslipsPdf(payslips: Payslip[], period: string) {
  const aspect = await loadLogoAspect();
  const doc = new jsPDF({ unit: "pt", format: "a4", compress: true });
  payslips.forEach((p, i) => {
    if (i > 0) doc.addPage();
    renderPayslip(doc, p, period, aspect);
  });
  doc.save(`Payslips_${period.replace(/\s+/g, "_")}.pdf`);
}

export async function payslipToPdfBase64(
  payslip: Payslip,
  period: string
): Promise<{ fileName: string; base64: string }> {
  const aspect = await loadLogoAspect();
  const doc = new jsPDF({ unit: "pt", format: "a4", compress: true });
  renderPayslip(doc, payslip, period, aspect);
  const dataUri = doc.output("datauristring") as unknown as string;
  const base64 = dataUri.split(",")[1] ?? "";
  const fileName = `Payslip_${payslip.employeeCode}_${period.replace(/\s+/g, "_")}.pdf`;
  return { fileName, base64 };
}

export function printPayslip() {
  window.print();
}
