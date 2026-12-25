// The admission letter. It is made afresh each time from the trainee's record.
import { drawEnd, drawHeading, drawTable, drawText, makePdf, pdfDate, pdfText } from "../../services/pdf.js";
import { sumItems, type FeeItem } from "../fees/money.js";

type Letter = {
  number: string;
  name: string;
  admissionNo: string;
  programme: string;
  intake: string;
  cohort?: string;
  reportOn?: string;
  text: string; // from the settings
  term: string;
  fees: FeeItem[]; // hers for the first term; none if they are not set yet
};

export function letterPdf(l: Letter) {
  const rows: [string, string][] = [
    ["Name", l.name],
    ["Admission no.", l.admissionNo],
    ["Course", l.programme],
    ["Intake", l.intake],
  ];
  if (l.cohort) rows.push(["Cohort", l.cohort]);
  if (l.reportOn) rows.push(["Report on", pdfDate(l.reportOn)]);
  const columns = [
    { title: "Item", x: 0, width: 360 },
    { title: "Amount (KES)", x: 360, width: 155 },
  ];
  return makePdf(`Admission letter: ${l.name}`, [
    {
      footer: `Admission letter · application ${l.number}`,
      draw: (doc) => {
        drawHeading(doc, "ADMISSION LETTER", rows);
        drawText(doc, `Dear ${l.name},`);
        drawText(doc, `We are pleased to offer you a place at Petal Ladies Vocational Training Center in the ${l.intake} intake, for the course: ${l.programme}.${l.reportOn ? ` Please report to the college on ${pdfDate(l.reportOn)}.` : ""}`);
        if (l.text) drawText(doc, l.text);
        if (l.fees.length > 0) {
          drawTable(doc, `Fees for ${l.term}`, columns, [
            ...l.fees.map((f) => [{ text: pdfText(f.name) }, { text: f.amount.toLocaleString("en-KE") }]),
            [{ text: "Total", bold: true }, { text: sumItems(l.fees).toLocaleString("en-KE"), bold: true }],
          ]);
        }
        drawText(doc, "Please use your admission number whenever you write to us or pay fees. We look forward to welcoming you.");
        drawEnd(doc, "For Petal Ladies VTC");
      },
    },
  ]);
}
