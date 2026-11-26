import { jsPDF } from "jspdf";
import type { Payslip } from "./types";
import { numberToIndianWords } from "./format";

const COMPANY = {
  name: "2020 Technologies Pvt. Ltd.",
  domain: "app.2020technologies.in",
  cin: "U72900HR2018PTC074521",
  pfCode: "HR/DL/2020",
  esicCode: "31-00-2020",
  address: "Unit 402, Tower B, Cyber Park, Sector 39, Gurugram, Haryana 122001",
};

function inr(n: number): string {
  const v = Math.round(Number(n) || 0);
  return `Rs. ${v.toLocaleString("en-IN")}`;
}

const PAGE_W = 595.28; // A4 width in pt
const MARGIN = 40;
const CONTENT_W = PAGE_W - MARGIN * 2;

function renderPayslip(doc: jsPDF, p: Payslip, period: string) {
  const e = p.earnings;
  const d = p.deductions;
  let y = 50;

  // Header
  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.text(COMPANY.name, PAGE_W / 2, y, { align: "center" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  y += 12;
  doc.text(COMPANY.address, PAGE_W / 2, y, { align: "center" });
  y += 10;
  doc.text(`CIN: ${COMPANY.cin} · PF: ${COMPANY.pfCode} · ESIC: ${COMPANY.esicCode}`, PAGE_W / 2, y, { align: "center" });
  y += 14;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text(`SALARY SLIP — ${period.toUpperCase()}`, PAGE_W / 2, y, { align: "center" });
  y += 16;
  doc.setDrawColor(15, 23, 42);
  doc.setLineWidth(1.5);
  doc.line(MARGIN, y, PAGE_W - MARGIN, y);
  y += 18;

  // Employee details
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  const detail = (label: string, value: string, col: number) => {
    const x = MARGIN + col * (CONTENT_W / 3);
    doc.setFont("helvetica", "bold");
    doc.text(label, x, y);
    doc.setFont("helvetica", "normal");
    doc.text(value || "—", x, y + 10);
  };
  detail("Employee", p.name, 0);
  detail("Employee ID", p.employeeCode, 1);
  detail("Designation", p.designation, 2);
  y += 18;
  detail("Department", p.department, 0);
  detail("Date of Joining", p.dateOfJoining ? new Date(p.dateOfJoining).toLocaleDateString("en-IN") : "—", 1);
  detail("PAN", p.pan, 2);
  y += 18;
  detail("UAN (PF)", p.uan, 0);
  detail("ESIC No.", p.esicNumber, 1);
  detail("Bank & IFSC", `${p.bankName || ""} ${p.ifsc}`, 2);
  y += 18;
  detail("Bank Account", p.bankAccount, 0);
  detail("Paid Days / LOP", `${p.paidDays} / ${p.lopDays}`, 1);
  y += 26;

  // Earnings & Deductions table
  const colLeft = MARGIN;
  const colRight = PAGE_W / 2;
  const colW = PAGE_W / 2 - MARGIN - 12;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setFillColor(241, 245, 249);
  doc.rect(colLeft, y - 10, colW, 14, "F");
  doc.text("EARNINGS", colLeft + 6, y);
  doc.rect(colRight, y - 10, colW, 14, "F");
  doc.text("DEDUCTIONS", colRight + 6, y);
  y += 10;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);

  const earnings = [
    ["Basic Salary", inr(e.basic)],
    ["HRA", inr(e.hra)],
    ["Special Allowance", inr(e.specialAllowance)],
    ["Conveyance Allowance", inr(e.conveyance)],
    ["Medical Allowance", inr(e.medicalAllowance)],
  ];
  if (e.otherAllowance > 0) earnings.push(["Other Allowance", inr(e.otherAllowance)]);

  const deductions = [
    ["Employee EPF (12%)", inr(d.epf)],
    ["ESIC (0.75%)", inr(d.esic)],
    ["Professional Tax", inr(d.pt)],
    ["Income Tax (TDS)", inr(d.tds)],
  ];
  if (d.lop > 0) deductions.push(["LOP Deduction", inr(d.lop)]);

  const rows = Math.max(earnings.length, deductions.length);
  for (let i = 0; i < rows; i++) {
    if (earnings[i]) {
      doc.text(earnings[i][0], colLeft + 6, y);
      doc.text(earnings[i][1], colLeft + colW - 6, y, { align: "right" });
    }
    if (deductions[i]) {
      doc.text(deductions[i][0], colRight + 6, y);
      doc.text(deductions[i][1], colRight + colW - 6, y, { align: "right" });
    }
    y += 13;
  }

  // Totals row
  y += 1;
  doc.setFillColor(241, 245, 249);
  doc.rect(colLeft, y - 10, colW, 14, "F");
  doc.rect(colRight, y - 10, colW, 14, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.text("Gross Earnings", colLeft + 6, y);
  doc.text(inr(e.grossEarnings), colLeft + colW - 6, y, { align: "right" });
  doc.text("Total Deductions", colRight + 6, y);
  doc.text(inr(d.totalDeductions), colRight + colW - 6, y, { align: "right" });
  y += 24;

  // Net payable banner
  doc.setFillColor(15, 23, 42);
  doc.rect(colLeft, y - 10, PAGE_W - MARGIN * 2, 34, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(8);
  doc.text("NET PAYABLE", colLeft + 6, y);
  doc.setFontSize(7);
  doc.text(numberToIndianWords(p.netPay), colLeft + 6, y + 12);
  doc.setFontSize(14);
  doc.setFont("helvetica", "bold");
  doc.text(inr(p.netPay), PAGE_W - MARGIN - 6, y + 10, { align: "right" });
  doc.setTextColor(0, 0, 0);
  doc.setFont("helvetica", "normal");
  y += 40;

  doc.setFontSize(7);
  doc.setTextColor(100, 116, 139);
  doc.text("This is a computer-generated payslip and does not require a physical signature.", PAGE_W / 2, y, { align: "center" });
  doc.setTextColor(0, 0, 0);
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
