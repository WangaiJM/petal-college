// Transcripts as a PDF: one line for each unit with the college's result, and CDACC's own beside it.
import { PDF_WIDTH, drawEnd, drawHeading, drawTable, makePdf, pdfDate, pdfText, type PdfCells } from "../../services/pdf.js";
import type { TraineeReport } from "../assessment/report.js";
import type { Outcome } from "../attachments/placement.js";
import type { officialRecords } from "../cdacc/officialRecord.js";

type Official = ReturnType<Awaited<ReturnType<typeof officialRecords>>>["entries"];

export type Transcript = {
  report: TraineeReport;
  isCdacc: boolean; // short courses have no CDACC results
  official: Official;
  admissionDate?: string;
  status: string;
  completedOn?: string;
  attachments: { hostName: string; town: string; startDate: string; endDate: string; percent?: number; outcome?: Outcome }[]; // with a released result
};

const UNIT = { title: "Unit", x: 0 };
const cdaccColumns = [
  { ...UNIT, width: 215 },
  { title: "Hours", x: 215, width: 40 },
  { title: "College result", x: 255, width: 130 },
  { title: "TVET CDACC", x: 385, width: PDF_WIDTH - 385 },
];
const shortColumns = [
  { ...UNIT, width: 300 },
  { title: "Hours", x: 300, width: 50 },
  { title: "Result", x: 350, width: PDF_WIDTH - 350 },
];

const attachmentColumns = [
  { title: "Host organisation", x: 0, width: 215 },
  { title: "Dates", x: 215, width: 170 },
  { title: "College result", x: 385, width: PDF_WIDTH - 385 },
];

const officialNames = { competent: "Competent", "not-yet-competent": "Not Yet Competent", absent: "Absent" };

// CDACC's latest result in a unit. A Competent one stands, whatever came after it.
function officialCell(unitId: string, official: Official): PdfCells[number] {
  const results = official.filter((e) => e.unit.id === unitId && e.outcome);
  const best = results.find((e) => e.outcome === "competent") ?? results.sort((a, b) => (a.resultOn ?? "").localeCompare(b.resultOn ?? "")).at(-1);
  if (!best?.outcome) return { text: "–" };
  return { text: officialNames[best.outcome], small: pdfText([best.grade, best.seriesName].filter(Boolean).join(" · ")), bold: true };
}

function rowsOf(units: TraineeReport["units"], t: Transcript): PdfCells[] {
  return units.map(({ unit, attempts }) => {
    const last = attempts.at(-1);
    const cells: PdfCells = [
      { text: pdfText(unit.name), small: pdfText(unit.code) },
      { text: unit.hours ? String(unit.hours) : "–" },
      last
        ? {
            text: last.result.outcome === "competent" ? "Competent" : "Not Yet Competent",
            small: pdfText([`${last.result.overall}%`, last.result.grade, last.releasedAt && pdfDate(last.releasedAt)].filter(Boolean).join(" · ")),
            bold: true,
          }
        : { text: "No result yet" },
    ];
    if (t.isCdacc) cells.push(officialCell(unit.id, t.official));
    return cells;
  });
}

function drawTranscript(doc: PDFKit.PDFDocument, t: Transcript) {
  const { report } = t;
  const left = report.units.length - report.competentCount;
  const details: [string, string][] = [
    ["Trainee", report.name],
    ["Admission no.", report.admissionNo],
    ["Programme", report.programmeName ?? "Not placed yet"],
    ["Cohort", report.cohortName ?? "Not placed yet"],
  ];
  if (report.cdaccRegNo) details.push(["CDACC reg. no.", report.cdaccRegNo]);
  if (t.admissionDate) details.push(["Admitted", pdfDate(t.admissionDate)]);
  if (t.status === "completed") details.push(["Completed", t.completedOn ? pdfDate(t.completedOn) : "Yes"]);
  else details.push(["Status", t.status === "withdrawn" ? "Left before completing" : left > 0 ? `Not completed: ${left} of ${report.units.length} units outstanding` : "In progress"]);
  details.push(["Competent in", `${report.competentCount} of ${report.units.length} units`]);
  drawHeading(doc, "INTERNAL TRANSCRIPT", details);

  const columns = t.isCdacc ? cdaccColumns : shortColumns;
  report.modules.forEach((name, i) => {
    const units = report.units.filter((u) => u.unit.moduleNumber === i + 1);
    drawTable(doc, name ? `Module ${i + 1}: ${name}` : `Module ${i + 1}`, columns, rowsOf(units, t));
  });
  drawTable(doc, "Units from an earlier programme", columns, rowsOf(report.otherUnits, t));
  drawTable(
    doc,
    "Industrial attachment",
    attachmentColumns,
    t.attachments.map((a) => [
      { text: pdfText(a.hostName), small: pdfText(a.town) },
      { text: `${pdfDate(a.startDate)} to ${pdfDate(a.endDate)}` },
      { text: a.outcome === "competent" ? "Competent" : "Not Yet Competent", small: `${a.percent}%`, bold: true },
    ]),
  );
  drawEnd(
    doc,
    t.isCdacc
      ? "Internal college document. It is not a TVET CDACC certificate or result slip. The TVET CDACC column repeats what the college was told; only CDACC's own documents prove it."
      : "Internal college document, showing the college's own results.",
  );
}

export function transcriptsPdf(transcripts: Transcript[]) {
  const title = transcripts.length === 1 ? `Transcript: ${transcripts[0].report.name}` : "Transcripts";
  return makePdf(title, transcripts.map((t) => ({ footer: `${t.report.name} (${t.report.admissionNo}) · internal transcript`, draw: (doc) => drawTranscript(doc, t) })));
}
