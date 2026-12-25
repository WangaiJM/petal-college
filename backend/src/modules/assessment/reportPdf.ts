// Progress reports as a PDF (A4, each trainee starting on a new page), drawn with pdfkit. They hold
// released results only, whoever asks for them.
import PDFDocument from "pdfkit";
import { emailLogo } from "../../services/emailTemplate.js";
import type { TraineeReport } from "./report.js";

const PAGE = { width: 595.28, height: 841.89 }; // A4 in points
const MARGIN = 40;
const WIDTH = PAGE.width - 2 * MARGIN;
const BOTTOM = PAGE.height - 50; // room for the line at the foot
const GREY = "#555555";
const LINE = "#bbbbbb";
const GREEN = "#1b6b34";

// The built-in PDF fonts only have Western European letters. One character outside them garbles the
// whole line, so others lose their accent or are dropped.
const EXTRA_CHARS = "€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ";
const drawable = (ch: string) => {
  const code = ch.codePointAt(0) ?? 0;
  return ch === "\n" || (code >= 0x20 && code <= 0x7e) || (code >= 0xa0 && code <= 0xff) || EXTRA_CHARS.includes(ch);
};
const pdfText = (text: string) =>
  [...text].flatMap((ch) => (drawable(ch) ? ch : [...ch.normalize("NFKD")].filter(drawable))).join("");

const today = () => new Date().toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Nairobi" });

function drawHeading(doc: PDFKit.PDFDocument, report: TraineeReport) {
  const logo = emailLogo();
  if (logo) doc.image(logo, MARGIN, 30, { fit: [54, 54] });
  doc.font("Helvetica-Bold").fontSize(18).fillColor(GREEN).text("Petal Ladies VTC", MARGIN + 66, 36, { width: WIDTH - 66 });
  doc.font("Helvetica").fontSize(9).fillColor(GREY).text("P.O. Box 659 - 20117 Naivasha · Tel: +254 768 455 739", { width: WIDTH - 66 });
  doc.moveTo(MARGIN, 92).lineTo(PAGE.width - MARGIN, 92).lineWidth(1.5).strokeColor(GREEN).stroke();
  doc.font("Helvetica-Bold").fontSize(14).fillColor("black").text("PROGRESS REPORT", MARGIN, 104, { align: "center", width: WIDTH });

  const rows = [
    ["Trainee", report.name],
    ["Admission no.", report.admissionNo],
    ["Programme", report.programmeName ?? "Not placed yet"],
    ["Cohort", report.cohortName ?? "Not placed yet"],
  ];
  if (report.cdaccRegNo) rows.push(["CDACC reg. no.", report.cdaccRegNo]);
  if (report.units.length > 0) rows.push(["Competent in", `${report.competentCount} of ${report.units.length} units`]);
  let y = 130;
  for (const [label, value] of rows) {
    doc.font("Helvetica-Bold").fontSize(10).fillColor(GREY).text(label, MARGIN, y, { width: 95 });
    doc.font("Helvetica").fillColor("black").text(pdfText(value), MARGIN + 100, y, { width: WIDTH - 100 });
    y = doc.y + 3;
  }
  doc.y = y + 8;
}

const COLUMNS = [
  { title: "Unit", x: 0, width: 185 },
  { title: "Attempt", x: 185, width: 45 },
  { title: "Marks", x: 230, width: 150 },
  { title: "Overall", x: 380, width: 45 },
  { title: "Result", x: 425, width: WIDTH - 425 },
];
const PAD = 4;

type Cells = { text: string; small?: string; bold?: boolean }[];

function rowHeight(doc: PDFKit.PDFDocument, cells: Cells) {
  const heights = cells.map((cell, i) => {
    const width = COLUMNS[i].width - 2 * PAD;
    let height = doc.font(cell.bold ? "Helvetica-Bold" : "Helvetica").fontSize(9).heightOfString(cell.text || " ", { width });
    if (cell.small) height += doc.font("Helvetica").fontSize(7.5).heightOfString(cell.small, { width }) + 1;
    return height;
  });
  return Math.max(...heights) + 2 * PAD;
}

function drawRow(doc: PDFKit.PDFDocument, cells: Cells, fill?: string) {
  const y = doc.y;
  const height = rowHeight(doc, cells);
  if (fill) doc.rect(MARGIN, y, WIDTH, height).fillColor(fill).fill();
  cells.forEach((cell, i) => {
    const width = COLUMNS[i].width - 2 * PAD;
    const x = MARGIN + COLUMNS[i].x + PAD;
    doc.font(cell.bold ? "Helvetica-Bold" : "Helvetica").fontSize(9).fillColor("black").text(cell.text, x, y + PAD, { width });
    if (cell.small) doc.font("Helvetica").fontSize(7.5).fillColor(GREY).text(cell.small, x, doc.y + 1, { width });
  });
  doc.moveTo(MARGIN, y + height).lineTo(PAGE.width - MARGIN, y + height).lineWidth(0.5).strokeColor(LINE).stroke();
  doc.y = y + height;
}

function drawTable(doc: PDFKit.PDFDocument, title: string, units: TraineeReport["units"]) {
  if (units.length === 0) return;
  const header = () => drawRow(doc, COLUMNS.map((c) => ({ text: c.title, bold: true })), "#e8f1eb");
  // The title, the header and one row stay together.
  if (doc.y + 80 > BOTTOM) {
    doc.addPage();
    doc.y = MARGIN;
  }
  doc.font("Helvetica-Bold").fontSize(11).fillColor(GREEN).text(pdfText(title), MARGIN, doc.y, { width: WIDTH });
  doc.y += 4;
  header();
  for (const { unit, attempts } of units) {
    const unitCell = { text: pdfText(unit.name), small: pdfText(unit.code) };
    const rows: Cells[] =
      attempts.length === 0
        ? [[unitCell, { text: "–" }, { text: "No result yet" }, { text: "–" }, { text: "–" }]]
        : attempts.map(({ number, result, comment }) => [
            unitCell,
            { text: String(number) },
            { text: pdfText(result.items.map((i) => `${i.name}: ${i.absent ? "absent" : `${i.score}/${i.outOf}`}`).join("\n")), small: comment && pdfText(comment) },
            { text: `${result.overall}%` },
            { text: result.outcome === "competent" ? "Competent" : "Not Yet Competent", small: result.grade && pdfText(result.grade), bold: true },
          ]);
    for (const cells of rows) {
      if (doc.y + rowHeight(doc, cells) > BOTTOM) {
        doc.addPage();
        doc.y = MARGIN;
        header();
      }
      drawRow(doc, cells);
    }
  }
  doc.y += 14;
}

function drawEnd(doc: PDFKit.PDFDocument) {
  if (doc.y + 80 > BOTTOM) {
    doc.addPage();
    doc.y = MARGIN;
  }
  doc.font("Helvetica").fontSize(8.5).fillColor(GREY)
    .text("These are the college's own results. This report is not a TVET CDACC result slip or certificate.", MARGIN, doc.y, { width: WIDTH });
  const y = doc.y + 45;
  doc.lineWidth(0.5).strokeColor("black");
  doc.moveTo(MARGIN, y).lineTo(MARGIN + 230, y).stroke();
  doc.moveTo(MARGIN + 260, y).lineTo(MARGIN + 380, y).stroke();
  doc.fontSize(9).fillColor("black");
  doc.text("Signature and college stamp", MARGIN, y + 4, { lineBreak: false });
  doc.text("Date", MARGIN + 260, y + 4, { lineBreak: false });
}

export async function progressReportsPdf(reports: TraineeReport[]): Promise<Buffer> {
  const title = reports.length === 1 ? `Progress report: ${pdfText(reports[0].name)}` : "Progress reports";
  const doc = new PDFDocument({ size: "A4", margin: MARGIN, bufferPages: true, info: { Title: title, Author: "Petal Ladies VTC" } });
  const chunks: Buffer[] = [];
  doc.on("data", (chunk: Buffer) => chunks.push(chunk));
  const done = new Promise<Buffer>((resolve, reject) => {
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
  });

  const footers: string[] = [];
  reports.forEach((report, index) => {
    if (index > 0) doc.addPage();
    const firstPage = doc.bufferedPageRange().count - 1;
    drawHeading(doc, report);
    report.modules.forEach((name, i) => {
      drawTable(doc, name ? `Module ${i + 1}: ${name}` : `Module ${i + 1}`, report.units.filter((u) => u.unit.moduleNumber === i + 1));
    });
    drawTable(doc, "Units from an earlier programme", report.otherUnits);
    drawEnd(doc);
    const count = doc.bufferedPageRange().count - firstPage;
    for (let i = 1; i <= count; i++) {
      footers.push(pdfText(`${report.name} (${report.admissionNo}) · page ${i} of ${count} · printed ${today()}`));
    }
  });

  footers.forEach((footer, i) => {
    doc.switchToPage(i);
    doc.page.margins.bottom = 0; // writing below the margin would start a new page
    doc.font("Helvetica").fontSize(7.5).fillColor(GREY).text(footer, MARGIN, PAGE.height - 32, { width: WIDTH, align: "center", lineBreak: false });
  });
  doc.end();
  return done;
}
