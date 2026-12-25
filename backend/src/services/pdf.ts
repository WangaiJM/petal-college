// What the college's PDFs share: letterhead, tables that run over pages, signature line and page
// numbers. Drawn with pdfkit on A4.
import PDFDocument from "pdfkit";
import { emailLogo } from "./emailTemplate.js";

type Doc = PDFKit.PDFDocument;

const PAGE = { width: 595.28, height: 841.89 }; // A4 in points
const MARGIN = 40;
export const PDF_WIDTH = PAGE.width - 2 * MARGIN;
const BOTTOM = PAGE.height - 50; // room for the line at the foot
const GREY = "#555555";
const LINE = "#bbbbbb";
const GREEN = "#1b6b34";
const PAD = 4;

// The built-in PDF fonts only have Western European letters. One character outside them garbles the
// whole line, so others lose their accent or are dropped.
const EXTRA_CHARS = "€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ";
const drawable = (ch: string) => {
  const code = ch.codePointAt(0) ?? 0;
  return ch === "\n" || (code >= 0x20 && code <= 0x7e) || (code >= 0xa0 && code <= 0xff) || EXTRA_CHARS.includes(ch);
};
export const pdfText = (text: string) =>
  [...text].flatMap((ch) => (drawable(ch) ? ch : [...ch.normalize("NFKD")].filter(drawable))).join("");

// "25 Dec 2026". Takes a moment, or a day kept as YYYY-MM-DD.
export const pdfDate = (date: Date | string) =>
  new Date(date).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Nairobi" });

export function drawHeading(doc: Doc, title: string, rows: [string, string][]) {
  const logo = emailLogo();
  if (logo) doc.image(logo, MARGIN, 30, { fit: [54, 54] });
  doc.font("Helvetica-Bold").fontSize(18).fillColor(GREEN).text("Petal Ladies VTC", MARGIN + 66, 36, { width: PDF_WIDTH - 66 });
  doc.font("Helvetica").fontSize(9).fillColor(GREY).text("P.O. Box 659 - 20117 Naivasha · Tel: +254 768 455 739", { width: PDF_WIDTH - 66 });
  doc.moveTo(MARGIN, 92).lineTo(PAGE.width - MARGIN, 92).lineWidth(1.5).strokeColor(GREEN).stroke();
  doc.font("Helvetica-Bold").fontSize(14).fillColor("black").text(title, MARGIN, 104, { align: "center", width: PDF_WIDTH });

  let y = 130;
  for (const [label, value] of rows) {
    doc.font("Helvetica-Bold").fontSize(10).fillColor(GREY).text(label, MARGIN, y, { width: 95 });
    doc.font("Helvetica").fillColor("black").text(pdfText(value), MARGIN + 100, y, { width: PDF_WIDTH - 100 });
    y = doc.y + 3;
  }
  doc.y = y + 8;
}

export type PdfColumn = { title: string; x: number; width: number };
export type PdfCells = { text: string; small?: string; bold?: boolean }[]; // one for each column

function rowHeight(doc: Doc, columns: PdfColumn[], cells: PdfCells) {
  const heights = cells.map((cell, i) => {
    const width = columns[i].width - 2 * PAD;
    let height = doc.font(cell.bold ? "Helvetica-Bold" : "Helvetica").fontSize(9).heightOfString(cell.text || " ", { width });
    if (cell.small) height += doc.font("Helvetica").fontSize(7.5).heightOfString(cell.small, { width }) + 1;
    return height;
  });
  return Math.max(...heights) + 2 * PAD;
}

function drawRow(doc: Doc, columns: PdfColumn[], cells: PdfCells, fill?: string) {
  const y = doc.y;
  const height = rowHeight(doc, columns, cells);
  if (fill) doc.rect(MARGIN, y, PDF_WIDTH, height).fillColor(fill).fill();
  cells.forEach((cell, i) => {
    const width = columns[i].width - 2 * PAD;
    const x = MARGIN + columns[i].x + PAD;
    doc.font(cell.bold ? "Helvetica-Bold" : "Helvetica").fontSize(9).fillColor("black").text(cell.text, x, y + PAD, { width });
    if (cell.small) doc.font("Helvetica").fontSize(7.5).fillColor(GREY).text(cell.small, x, doc.y + 1, { width });
  });
  doc.moveTo(MARGIN, y + height).lineTo(PAGE.width - MARGIN, y + height).lineWidth(0.5).strokeColor(LINE).stroke();
  doc.y = y + height;
}

function newPage(doc: Doc) {
  doc.addPage();
  doc.y = MARGIN;
}

// The texts in the cells must have been through pdfText().
export function drawTable(doc: Doc, title: string, columns: PdfColumn[], rows: PdfCells[]) {
  if (rows.length === 0) return;
  const header = () => drawRow(doc, columns, columns.map((c) => ({ text: c.title, bold: true })), "#e8f1eb");
  if (doc.y + 80 > BOTTOM) newPage(doc); // the title, the header and one row stay together
  doc.font("Helvetica-Bold").fontSize(11).fillColor(GREEN).text(pdfText(title), MARGIN, doc.y, { width: PDF_WIDTH });
  doc.y += 4;
  header();
  for (const cells of rows) {
    if (doc.y + rowHeight(doc, columns, cells) > BOTTOM) {
      newPage(doc);
      header();
    }
    drawRow(doc, columns, cells);
  }
  doc.y += 14;
}

// A paragraph of a letter.
export function drawText(doc: Doc, text: string) {
  doc.font("Helvetica").fontSize(10.5).fillColor("black");
  if (doc.y + doc.heightOfString(pdfText(text), { width: PDF_WIDTH, lineGap: 2 }) > BOTTOM) newPage(doc);
  doc.font("Helvetica").fontSize(10.5).fillColor("black").text(pdfText(text), MARGIN, doc.y, { width: PDF_WIDTH, lineGap: 2 });
  doc.y += 10;
}

// A note, and the line to sign on.
export function drawEnd(doc: Doc, note: string, signature = "Signature and college stamp") {
  if (doc.y + 80 > BOTTOM) newPage(doc);
  doc.font("Helvetica").fontSize(8.5).fillColor(GREY).text(note, MARGIN, doc.y, { width: PDF_WIDTH });
  const y = doc.y + 45;
  doc.lineWidth(0.5).strokeColor("black");
  doc.moveTo(MARGIN, y).lineTo(MARGIN + 230, y).stroke();
  doc.moveTo(MARGIN + 260, y).lineTo(MARGIN + 380, y).stroke();
  doc.fontSize(9).fillColor("black");
  doc.text(signature, MARGIN, y + 4, { lineBreak: false });
  doc.text("Date", MARGIN + 260, y + 4, { lineBreak: false });
}

// One PDF holding a part for each person, each starting on a new page. `footer` goes at the foot of
// every page of that part, before the page number.
export async function makePdf(title: string, parts: { footer: string; draw: (doc: Doc) => void }[]): Promise<Buffer> {
  const doc = new PDFDocument({ size: "A4", margin: MARGIN, bufferPages: true, info: { Title: pdfText(title), Author: "Petal Ladies VTC" } });
  const chunks: Buffer[] = [];
  doc.on("data", (chunk: Buffer) => chunks.push(chunk));
  const done = new Promise<Buffer>((resolve, reject) => {
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
  });

  const footers: string[] = [];
  parts.forEach(({ footer, draw }, index) => {
    if (index > 0) doc.addPage();
    const firstPage = doc.bufferedPageRange().count - 1;
    draw(doc);
    const count = doc.bufferedPageRange().count - firstPage;
    for (let i = 1; i <= count; i++) footers.push(pdfText(`${footer} · page ${i} of ${count} · printed ${pdfDate(new Date())}`));
  });

  footers.forEach((footer, i) => {
    doc.switchToPage(i);
    doc.page.margins.bottom = 0; // writing below the margin would start a new page
    doc.font("Helvetica").fontSize(7.5).fillColor(GREY).text(footer, MARGIN, PAGE.height - 32, { width: PDF_WIDTH, align: "center", lineBreak: false });
  });
  doc.end();
  return done;
}

// Shows a PDF in the browser, under this file name.
export function sendPdf(res: import("express").Response, pdf: Buffer, name: string) {
  res.set("Cache-Control", "private, no-store");
  res.set("Content-Disposition", `inline; filename="${name.replace(/[^A-Za-z0-9-]+/g, "-")}.pdf"`);
  res.type("application/pdf").send(pdf);
}
