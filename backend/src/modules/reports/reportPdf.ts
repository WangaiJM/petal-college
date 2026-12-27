// A report's tables as a PDF.
import { PDF_WIDTH, drawEnd, drawHeading, drawTable, drawText, makePdf, pdfDate, pdfText, type PdfCells } from "../../services/pdf.js";
import type { ReportTable } from "./figures.js";

const FIRST = 155;
const show = (value: string | number) => (typeof value === "number" ? value.toLocaleString("en-KE") : pdfText(value));

function draw(doc: PDFKit.PDFDocument, table: ReportTable) {
  const width = (PDF_WIDTH - FIRST) / table.columns.length;
  const columns = [{ title: table.first, x: 0, width: FIRST }, ...table.columns.map((title, i) => ({ title, x: FIRST + i * width, width }))];
  const rows: PdfCells[] = table.rows.map((row) => [{ text: pdfText(row.label), small: row.small && pdfText(row.small) }, ...row.cells.map((cell) => ({ text: show(cell) }))]);
  if (rows.length === 0) return drawText(doc, `${table.title}: nothing recorded for this year.`);
  if (table.total) rows.push([{ text: "Total", bold: true }, ...table.total.map((cell) => ({ text: show(cell), bold: true }))]);
  drawTable(doc, table.title, columns, rows);
}

export function reportPdf(title: string, report: { year: number; asOf: string; tables: ReportTable[] }, note: string) {
  const drawAll = (doc: PDFKit.PDFDocument) => {
    drawHeading(doc, title.toUpperCase(), [["Year", String(report.year)], ["Up to", pdfDate(report.asOf)]]);
    for (const table of report.tables) draw(doc, table);
    drawEnd(doc, note);
  };
  return makePdf(`${title} ${report.year}`, [{ footer: `${title} ${report.year}`, draw: drawAll }]);
}
