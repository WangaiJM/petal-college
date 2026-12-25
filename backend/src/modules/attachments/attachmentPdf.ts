// The letter a trainee takes to her host organisation, and her logbook to be signed there.
import { PDF_WIDTH, drawEnd, drawHeading, drawTable, drawText, makePdf, pdfDate, pdfText } from "../../services/pdf.js";
import { addDays, lastDay } from "./placement.js";
import type { LogRecord } from "./attachment.model.js";
import { personName } from "../assessment/markSheet.js";
import type { AttachmentRecord } from "./attachmentViews.js";

const datesOf = (a: AttachmentRecord) => `${pdfDate(a.startDate)} to ${pdfDate(lastDay(a))}`;
const nameOf = (a: AttachmentRecord) => (a.trainee ? personName(a.trainee) : "");

export function letterPdf(a: AttachmentRecord, assessorName?: string) {
  const name = nameOf(a);
  const rows: [string, string][] = [
    ["Date", pdfDate(new Date())],
    ["To", [a.host?.contactName, a.host?.name, a.host?.town].filter(Boolean).join(", ")],
    ["Trainee", `${name} (${a.trainee?.admissionNo})`],
    ["Course", a.cohort?.programme?.name ?? ""],
    ["Dates", datesOf(a)],
  ];
  return makePdf(`Attachment letter: ${name}`, [
    {
      footer: `Attachment letter · ${name} (${a.trainee?.admissionNo})`,
      draw: (doc) => {
        drawHeading(doc, "INDUSTRIAL ATTACHMENT", rows);
        drawText(doc, "Dear Sir or Madam,");
        drawText(doc, `This is to introduce ${name}, a trainee at Petal Ladies Vocational Training Center taking the course: ${a.cohort?.programme?.name ?? ""}. Industrial attachment is part of her training. Thank you for accepting her from ${datesOf(a)}${a.work ? `, to work in: ${a.work}` : ""}.`);
        drawText(doc, "Please give her work that belongs to her course, have someone guide her, and read and sign her logbook each week. At the end we shall ask you for your view of her attendance, conduct and work.");
        drawText(doc, `${assessorName ? `${assessorName} of the college will follow her progress` : "The college will follow her progress"}, and will arrange with you to visit her. Please call us if she is absent or if anything worries you.`);
        drawText(doc, "Yours faithfully,");
        drawEnd(doc, "For Petal Ladies VTC");
      },
    },
  ]);
}

const columns = [
  { title: "Week", x: 0, width: 85 },
  { title: "Days", x: 85, width: 35 },
  { title: "Work done", x: 120, width: 205 },
  { title: "What she learned", x: 325, width: PDF_WIDTH - 325 },
];

export function logbookPdf(a: AttachmentRecord, log: LogRecord[]) {
  const name = nameOf(a);
  return makePdf(`Logbook: ${name}`, [
    {
      footer: `Logbook · ${name} (${a.trainee?.admissionNo})`,
      draw: (doc) => {
        drawHeading(doc, "ATTACHMENT LOGBOOK", [
          ["Trainee", `${name} (${a.trainee?.admissionNo})`],
          ["Course", a.cohort?.programme?.name ?? ""],
          ["Host", [a.host?.name, a.host?.town].filter(Boolean).join(", ")],
          ["Supervisor", a.supervisorName ?? "–"],
          ["Dates", datesOf(a)],
        ]);
        if (log.length === 0) drawText(doc, "Nothing has been written yet.");
        drawTable(
          doc,
          "Weeks",
          columns,
          log.map((e) => [
            { text: pdfDate(e.week), small: `to ${pdfDate(addDays(e.week, 6))}` },
            { text: String(e.days) },
            { text: pdfText(e.work) },
            { text: pdfText(e.learned || "–") },
          ]),
        );
        drawEnd(doc, "To be signed and stamped by the supervisor at the host organisation", "Signature and stamp");
      },
    },
  ]);
}
