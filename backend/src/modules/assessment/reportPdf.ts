// Progress reports as a PDF, each trainee starting on a new page. They hold released results only,
// whoever asks for them.
import { PDF_WIDTH, drawEnd, drawHeading, drawTable, makePdf, pdfText, type PdfCells } from "../../services/pdf.js";
import type { TraineeReport } from "./report.js";

const COLUMNS = [
  { title: "Unit", x: 0, width: 185 },
  { title: "Attempt", x: 185, width: 45 },
  { title: "Marks", x: 230, width: 150 },
  { title: "Overall", x: 380, width: 45 },
  { title: "Result", x: 425, width: PDF_WIDTH - 425 },
];

function rowsOf(units: TraineeReport["units"]): PdfCells[] {
  return units.flatMap(({ unit, attempts }): PdfCells[] => {
    const unitCell = { text: pdfText(unit.name), small: pdfText(unit.code) };
    if (attempts.length === 0) return [[unitCell, { text: "–" }, { text: "No result yet" }, { text: "–" }, { text: "–" }]];
    return attempts.map(({ number, result, comment }) => [
      unitCell,
      { text: String(number) },
      { text: pdfText(result.items.map((i) => `${i.name}: ${i.absent ? "absent" : `${i.score}/${i.outOf}`}`).join("\n")), small: comment && pdfText(comment) },
      { text: `${result.overall}%` },
      { text: result.outcome === "competent" ? "Competent" : "Not Yet Competent", small: result.grade && pdfText(result.grade), bold: true },
    ]);
  });
}

function drawReport(doc: PDFKit.PDFDocument, report: TraineeReport) {
  const details: [string, string][] = [
    ["Trainee", report.name],
    ["Admission no.", report.admissionNo],
    ["Programme", report.programmeName ?? "Not placed yet"],
    ["Cohort", report.cohortName ?? "Not placed yet"],
  ];
  if (report.cdaccRegNo) details.push(["CDACC reg. no.", report.cdaccRegNo]);
  if (report.units.length > 0) details.push(["Competent in", `${report.competentCount} of ${report.units.length} units`]);
  drawHeading(doc, "PROGRESS REPORT", details);

  report.modules.forEach((name, i) => {
    const units = report.units.filter((u) => u.unit.moduleNumber === i + 1);
    drawTable(doc, name ? `Module ${i + 1}: ${name}` : `Module ${i + 1}`, COLUMNS, rowsOf(units));
  });
  drawTable(doc, "Units from an earlier programme", COLUMNS, rowsOf(report.otherUnits));
  drawEnd(doc, "These are the college's own results. This report is not a TVET CDACC result slip or certificate.");
}

export function progressReportsPdf(reports: TraineeReport[]) {
  const title = reports.length === 1 ? `Progress report: ${reports[0].name}` : "Progress reports";
  return makePdf(title, reports.map((report) => ({ footer: `${report.name} (${report.admissionNo})`, draw: (doc) => drawReport(doc, report) })));
}
