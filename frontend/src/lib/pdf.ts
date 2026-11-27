import { jsPDF } from "jspdf";
import type { Payslip } from "./types";
import { numberToIndianWords, formatDate } from "./format";
import { LOGO_DATA_URI, registerPayslipFonts } from "./payslip-assets";

const COMPANY = {
  name: "2020 Technologies Pvt. Ltd.",
  cin: "U72900HR2018PTC074521",
  pfCode: "HR/DL/2020",
  esicCode: "31-00-2020",
  address: "Unit 402, Tower B, Cyber Park, Sector 39, Gurugram, Haryana 122001",
};

const PAGE_W = 595.28;
const MARGIN = 34; // ~12mm (@page margin)
const CONTENT_W = PAGE_W - MARGIN * 2;

const NAVY: [number, number, number] = [15, 76, 129]; // #0F4C81
const INK: [number, number, number] = [15, 23, 42]; // #0F172A
const SLATE: [number, number, number] = [71, 85, 105]; // #475569
const MUTED: [number, number, number] = [100, 116, 139]; // #64748B
const BORDER: [number, number, number] = [226, 232, 240]; // #E2E8F0
const CARD_BG: [number, number, number] = [248, 250, 252]; // #F8FAFC
const HEADER_BG: [number, number, number] = [241, 245, 249]; // #F1F5F9
const NET_BG: [number, number, number] = [239, 246, 255]; // #EFF6FF
const NET_BORDER: [number, number, number] = [191, 219, 254]; // #BFDBFE
const ACCENT_BG: [number, number, number] = [240, 247, 255]; // #F0F7FF

function inr(n: number): string {
  const v = Math.round(Number(n) || 0);
  return `\u20B9${v.toLocaleString("en-IN")}`;
}

function maskAccount(acc: string): string {
  const clean = (acc || "").replace(/[^0-9A-Za-z]/g, "");
  if (!clean) return "—";
  if (clean.length <= 4) return clean;
  return `${"X".repeat(Math.min(clean.length - 4, 8))} ${clean.slice(-4)}`;
}

function setFont(doc: jsPDF, style: "normal" | "bold") {
  doc.setFont("DejaVuSans", style);
}

function text(doc: jsPDF, str: string, x: number, y: number, opts?: { align?: "left" | "right" | "center" }) {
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

export function renderPayslip(doc: jsPDF, p: Payslip, period: string) {
  registerPayslipFonts(doc);
  const e = p.earnings;
  const d = p.deductions;

  // ---- Header: logo + company details + summary card ----
  const logoSize = 33; // 44px
  doc.addImage(LOGO_DATA_URI, "PNG", MARGIN, MARGIN, logoSize, logoSize);

  const detailX = MARGIN + logoSize + 12;
  setFont(doc, "bold");
  doc.setFontSize(14);
  doc.setTextColor(NAVY[0], NAVY[1], NAVY[2]);
  text(doc, COMPANY.name, detailX, MARGIN + 15);
  setFont(doc, "normal");
  doc.setFontSize(8);
  doc.setTextColor(SLATE[0], SLATE[1], SLATE[2]);
  text(doc, COMPANY.address, detailX, MARGIN + 29);
  doc.setFontSize(7.5);
  doc.setTextColor(MUTED[0], MUTED[1], MUTED[2]);
  text(doc, `CIN: ${COMPANY.cin} | PF: ${COMPANY.pfCode} | ESIC: ${COMPANY.esicCode}`, detailX, MARGIN + 40);

  const cardW = 210;
  const cardX = PAGE_W - MARGIN - cardW;
  const cardY = MARGIN;
  const cardH = 62;
  roundedBox(doc, cardX, cardY, cardW, cardH, 6, ACCENT_BG, NAVY, 1);
  const pad = 12;
  setFont(doc, "bold");
  doc.setFontSize(10);
  doc.setTextColor(NAVY[0], NAVY[1], NAVY[2]);
  text(doc, `PAYSLIP — ${period.toUpperCase()}`, cardX + pad, cardY + 16);
  doc.setFontSize(14.5);
  text(doc, `NET PAYABLE: ${inr(p.netPay)}`, cardX + pad, cardY + 37);
  setFont(doc, "normal");
  doc.setFontSize(8);
  doc.setTextColor(SLATE[0], SLATE[1], SLATE[2]);
  text(doc, `Paid Days: ${p.paidDays} | LOP: ${p.lopDays}`, cardX + pad, cardY + 52);

  doc.setDrawColor(BORDER[0], BORDER[1], BORDER[2]);
  doc.setLineWidth(0.8);
  doc.line(MARGIN, MARGIN + 76, PAGE_W - MARGIN, MARGIN + 76);

  let y = MARGIN + 96;

  // ---- Employee & statutory summary card ----
  const empPadTop = 18;
  const empRowH = 27;
  const empRows = 6;
  const empCardH = empPadTop + empRows * empRowH + 16;
  roundedBox(doc, MARGIN, y, CONTENT_W, empCardH, 8, CARD_BG, BORDER, 1);

  const col1X = MARGIN + 18;
  const col2X = MARGIN + CONTENT_W / 2 + 18;

  const left: [string, string][] = [
    ["Employee Name", p.name],
    ["Employee ID", p.employeeCode],
    ["Designation", p.designation],
    ["Department", p.department],
    ["Date of Joining", p.dateOfJoining ? formatDate(p.dateOfJoining) : "—"],
  ];
  const right: [string, string][] = [
    ["PAN", p.pan || "—"],
    ["UAN (PF)", p.uan || "—"],
    ["ESIC No.", p.esicNumber || "—"],
    ["Bank Name", p.bankName || "—"],
    ["Bank Account No.", maskAccount(p.bankAccount)],
    ["IFSC Code", p.ifsc || "—"],
  ];

  const renderField = (label: string, value: string, x: number, i: number) => {
    const fy = y + empPadTop + i * empRowH;
    setFont(doc, "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(MUTED[0], MUTED[1], MUTED[2]);
    text(doc, label.toUpperCase(), x, fy + 5);
    doc.setFontSize(9.5);
    doc.setTextColor(INK[0], INK[1], INK[2]);
    text(doc, value || "—", x, fy + 18);
  };
  left.forEach(([l, v], i) => renderField(l, v, col1X, i));
  right.forEach(([l, v], i) => renderField(l, v, col2X, i));

  y += empCardH + 20;

  // ---- Earnings & deductions (side-by-side) ----
  const earnings: [string, number][] = [
    ["Basic Salary", e.basic],
    ["HRA", e.hra],
    ["Special Allowance", e.specialAllowance],
    ["Conveyance Allowance", e.conveyance],
    ["Medical Allowance", e.medicalAllowance],
  ];
  if (e.otherAllowance > 0) earnings.push(["Other Allowance", e.otherAllowance]);

  const deductions: [string, number][] = [
    ["Employee EPF (12%)", d.epf],
    ["ESIC (0.75%)", d.esic],
    ["Professional Tax", d.pt],
    ["Income Tax (TDS)", d.tds],
  ];
  if (d.lop > 0) deductions.push(["LOP Deduction", d.lop]);

  const gap = 14;
  const colW = (CONTENT_W - gap) / 2;
  const leftX = MARGIN;
  const rightX = MARGIN + colW + gap;

  const tableHeaderH = 26;
  const tableRowH = 18;
  const maxRows = Math.max(earnings.length, deductions.length);
  const tableH = tableHeaderH + maxRows * tableRowH + 30;

  const renderTable = (
    x: number,
    title: string,
    rows: [string, number][],
    totalLabel: string,
    total: number,
  ) => {
    roundedBox(doc, x, y, colW, tableH, 6, undefined, BORDER, 1);

    doc.setFillColor(HEADER_BG[0], HEADER_BG[1], HEADER_BG[2]);
    doc.roundedRect(x, y, colW, tableHeaderH + 6, 6, 6, "F");
    doc.rect(x, y + tableHeaderH, colW, 6, "F");

    setFont(doc, "bold");
    doc.setFontSize(9.5);
    doc.setTextColor(INK[0], INK[1], INK[2]);
    text(doc, title, x + 10, y + 18);
    doc.setFontSize(8);
    doc.setTextColor(MUTED[0], MUTED[1], MUTED[2]);
    text(doc, "AMOUNT (\u20B9)", x + colW - 10, y + 18, { align: "right" });

    rows.forEach(([label, value], i) => {
      const ry = y + tableHeaderH + i * tableRowH + 12;
      setFont(doc, "normal");
      doc.setFontSize(9);
      doc.setTextColor(SLATE[0], SLATE[1], SLATE[2]);
      text(doc, label, x + 10, ry);
      doc.setTextColor(INK[0], INK[1], INK[2]);
      text(doc, inr(value), x + colW - 10, ry, { align: "right" });
    });

    const totalY = y + tableHeaderH + maxRows * tableRowH + 20;
    doc.setDrawColor(BORDER[0], BORDER[1], BORDER[2]);
    doc.setLineWidth(0.8);
    doc.line(x + 8, totalY - 6, x + colW - 8, totalY - 6);
    setFont(doc, "bold");
    doc.setFontSize(9.5);
    doc.setTextColor(NAVY[0], NAVY[1], NAVY[2]);
    text(doc, totalLabel, x + 10, totalY);
    text(doc, inr(total), x + colW - 10, totalY, { align: "right" });
  };

  renderTable(leftX, "EARNINGS", earnings, "Gross Earnings", e.grossEarnings);
  renderTable(rightX, "DEDUCTIONS", deductions, "Total Deductions", d.totalDeductions);

  y += tableH + 20;

  // ---- Net take-home banner ----
  const netH = 72;
  roundedBox(doc, MARGIN, y, CONTENT_W, netH, 6, NET_BG, NET_BORDER, 1);
  const nx = MARGIN + 16;
  setFont(doc, "bold");
  doc.setFontSize(8);
  doc.setTextColor(SLATE[0], SLATE[1], SLATE[2]);
  text(doc, "NET TAKE-HOME PAY", nx, y + 22);
  doc.setFontSize(18);
  doc.setTextColor(NAVY[0], NAVY[1], NAVY[2]);
  text(doc, inr(p.netPay), PAGE_W - MARGIN - 16, y + 22, { align: "right" });
  setFont(doc, "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(INK[0], INK[1], INK[2]);
  text(doc, numberToIndianWords(p.netPay), nx, y + 44);

  y += netH + 20;

  // ---- Footer ----
  setFont(doc, "normal");
  doc.setFontSize(8);
  doc.setTextColor(MUTED[0], MUTED[1], MUTED[2]);
  text(doc, "This is a computer-generated payslip and does not require a physical signature.", PAGE_W / 2, y, { align: "center" });
}

export function downloadPayslipPdf(payslip: Payslip, period: string) {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  renderPayslip(doc, payslip, period);
  doc.save(`Payslip_${payslip.employeeCode}_${period.replace(/\s+/g, "_")}.pdf`);
}

export function downloadAllPayslipsPdf(payslips: Payslip[], period: string) {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  payslips.forEach((p, i) => {
    if (i > 0) doc.addPage();
    renderPayslip(doc, p, period);
  });
  doc.save(`Payslips_${period.replace(/\s+/g, "_")}.pdf`);
}

export function printPayslip() {
  window.print();
}
