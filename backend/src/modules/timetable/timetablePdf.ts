// Timetables as a PDF, one to a page: a row for each period and a column for each day.
import { PDF_WIDTH, drawHeading, drawTable, makePdf, pdfText, type PdfCells } from "../../services/pdf.js";
import { DAYS, DAY_NAMES } from "./lesson.model.js";
import type { LessonView } from "./lessons.js";
import type { Period } from "./timetableSettings.model.js";

// ownLessons: a trainer's own timetable, which names the cohorts instead of the trainer.
export type TimetableSheet = { title: string; ownLessons: boolean; lessons: LessonView[] };

const TIME_WIDTH = 70;
const DAY_WIDTH = (PDF_WIDTH - TIME_WIDTH) / DAYS.length;
const columns = [
  { title: "Time", x: 0, width: TIME_WIDTH },
  ...DAYS.map((day, i) => ({ title: DAY_NAMES[day], x: TIME_WIDTH + i * DAY_WIDTH, width: DAY_WIDTH })),
];

function rowOf(period: Period, sheet: TimetableSheet): PdfCells {
  const time = { text: pdfText(period.name), small: `${period.start} - ${period.end}`, bold: true };
  if (period.isBreak) return [time, ...DAYS.map(() => ({ text: "" }))];
  return [
    time,
    ...DAYS.map((day) => {
      const here = sheet.lessons.filter((l) => l.day === day && l.periodId === period.id);
      if (here.length === 0) return { text: "–" };
      const small = here.map((l) => [sheet.ownLessons ? l.cohortName : l.trainerName, l.roomName].filter(Boolean).join(" · ")).filter(Boolean);
      return { text: pdfText([...new Set(here.map((l) => l.unitName))].join(" / ")), small: pdfText(small.join("\n")) || undefined };
    }),
  ];
}

export function timetablePdf(sheets: TimetableSheet[], periods: Period[]) {
  return makePdf(
    "Timetable",
    sheets.map((sheet) => ({
      footer: `Timetable · ${sheet.title}`,
      draw: (doc) => {
        drawHeading(doc, "TIMETABLE", [["For", sheet.title]]);
        drawTable(doc, "Week", columns, periods.map((p) => rowOf(p, sheet)));
      },
    })),
  );
}
