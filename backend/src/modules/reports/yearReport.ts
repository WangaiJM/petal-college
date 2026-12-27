// The tables of a year: enrolment, results, attendance, attachment and fees, by programme; and those
// of the government's annual return. Numbers only: no table names a trainee.
import { Attempt } from "../assessment/attempt.model.js";
import { personName } from "../assessment/markSheet.js";
import { Attachment } from "../attachments/attachment.model.js";
import { Register } from "../attendance/register.model.js";
import { Entry } from "../cdacc/entry.model.js";
import { Cohort } from "../cohorts/cohort.model.js";
import { UnitTrainer } from "../cohorts/unitTrainer.model.js";
import { Invoice } from "../fees/invoice.model.js";
import { Payment } from "../fees/payment.model.js";
import { findFollowUps } from "../graduates/followUp.model.js";
import { latestKnown } from "../graduates/situation.js";
import { Programme } from "../programmes/programme.model.js";
import { Trainee } from "../trainees/trainee.model.js";
import { User } from "../users/user.model.js";
import { AGE_BANDS, ageBand, cameIn, endedIn, isDated, lastDayOf, share, stayOf, totalOf, wasEnrolled, wasHereOn, type ReportRow, type ReportTable } from "./figures.js";
import { QUALIFICATIONS, StaffDetail, qualificationNames } from "./staffDetail.model.js";

type TraineeLike = { _id: unknown; firstName: string; middleName?: string; lastName: string; admissionNo: string; dateOfBirth?: string; admissionDate?: string; completedOn?: string; leftOn?: string; status: string; disability?: string; cohort?: unknown };

const NO_COHORT = { id: "", name: "Not in a cohort", small: "" };

async function loadProgrammes() {
  const [programmes, cohorts] = await Promise.all([
    Programme.find().populate("department", "name").sort({ name: 1 }).lean() as unknown as Promise<{ _id: unknown; name: string; type: string; level?: number; department: { name: string } | null }[]>,
    Cohort.find().select("programme intakeMonth intakeYear").lean(),
  ]);
  const list = programmes.map((p) => ({
    id: String(p._id),
    name: p.name,
    small: [p.type === "short" ? "Short course" : p.level ? `CDACC level ${p.level}` : "CDACC", p.department?.name].filter(Boolean).join(" · "),
  }));
  const cohortById = new Map(cohorts.map((c) => [String(c._id), c]));
  return { list, cohortById, programmeOf: (cohort: unknown) => String(cohortById.get(String(cohort))?.programme ?? "") };
}
type Programmes = Awaited<ReturnType<typeof loadProgrammes>>;

async function loadTrainees({ cohortById, programmeOf }: Programmes) {
  const trainees = (await Trainee.find()
    .select("firstName middleName lastName admissionNo dateOfBirth admissionDate completedOn leftOn status disability cohort")
    .sort({ firstName: 1, lastName: 1 })
    .lean()) as unknown as TraineeLike[];
  return trainees.map((t) => ({ ...t, programme: programmeOf(t.cohort), stay: stayOf(t, cohortById.get(String(t.cohort))) }));
}
type YearTrainee = Awaited<ReturnType<typeof loadTrainees>>[number];

// One row for each programme that has anything to show.
function byProgramme({ list }: Programmes, cellsOf: (programmeId: string) => number[]): ReportRow[] {
  return [...list, NO_COHORT].map((p) => ({ label: p.name, small: p.small, cells: cellsOf(p.id) })).filter((row) => row.cells.some((n) => n !== 0));
}

function enrolment(programmes: Programmes, trainees: YearTrainee[], year: number, asOf: string): ReportTable {
  const rows = byProgramme(programmes, (id) => {
    const own = trainees.filter((t) => t.programme === id);
    const enrolled = own.filter((t) => wasEnrolled(t.stay, year, asOf));
    const count = (test: (t: YearTrainee) => boolean) => enrolled.filter(test).length;
    return [
      count((t) => cameIn(t.stay, year, asOf)),
      enrolled.length,
      count((t) => t.status === "completed" && endedIn(t.stay, year, asOf)),
      count((t) => t.status === "withdrawn" && endedIn(t.stay, year, asOf)),
      count((t) => wasHereOn(t.stay, asOf)),
      count((t) => t.disability === "yes"),
    ];
  });
  return {
    id: "enrolment",
    title: "Enrolment, completion and leaving",
    note: "Enrolled: everyone who was a trainee on any day of the year, with those who are deferred. Each is counted under the programme she is in now.",
    first: "Programme",
    columns: ["New", "Enrolled", "Completed", "Left", "Here at the end", "With a disability"],
    rows,
    total: totalOf(rows),
  };
}

// Several counts for each cohort, added up by programme.
function addUp<T extends { _id: { cohort: unknown; key?: string }; count: number }>(found: T[], { programmeOf }: Programmes) {
  return (programmeId: string, key?: string) => found.filter((f) => programmeOf(f._id.cohort) === programmeId && (key === undefined || f._id.key === key)).reduce((sum, f) => sum + f.count, 0);
}

type Counted = { _id: { cohort: unknown; key?: string }; count: number };
const withShare = (rows: ReportRow[], part: (cells: number[]) => [number, number]) => {
  const total = totalOf(rows) as number[];
  const add = (cells: (string | number)[]) => [...cells, share(...part(cells as number[]))];
  return { rows: rows.map((row) => ({ ...row, cells: add(row.cells) })), total: rows.length > 0 ? add(total) : undefined };
};

async function yearActivity(programmes: Programmes, year: number, asOf: string): Promise<ReportTable[]> {
  const days = { $gte: `${year}-01-01`, $lte: asOf };
  const moments = { $gte: new Date(`${year}-01-01T00:00:00+03:00`), $lt: new Date(`${year + 1}-01-01T00:00:00+03:00`) }; // Kenyan time
  const [released, official, registers, placed] = await Promise.all([
    Attempt.aggregate<Counted>([{ $match: { releasedAt: moments } }, { $group: { _id: { cohort: "$cohort", key: "$result.outcome" }, count: { $sum: 1 } } }]),
    Entry.aggregate<Counted>([{ $match: { resultOn: days, outcome: { $ne: null } } }, { $group: { _id: { cohort: "$cohort", key: "$outcome" }, count: { $sum: 1 } } }]),
    Register.aggregate<Counted>([{ $match: { date: days } }, { $unwind: "$records" }, { $group: { _id: { cohort: "$cohort", key: "$records.status" }, count: { $sum: 1 } } }]),
    Attachment.aggregate<Counted>([{ $match: { startDate: days } }, { $group: { _id: { cohort: "$cohort", key: { $ifNull: ["$result.outcome", "none"] } }, count: { $sum: 1 } } }]),
  ]);
  const [results, cdacc, attendance, attachment] = [released, official, registers, placed].map((found) => addUp(found, programmes));
  return [
    {
      id: "results",
      title: "The college's own results",
      note: "Results released in the year, one for each unit a trainee was assessed in. A reassessment counts again.",
      first: "Programme",
      columns: ["Results", "Competent", "Not Yet Competent", "Share competent"],
      ...withShare(byProgramme(programmes, (id) => [results(id), results(id, "competent"), results(id, "not-yet-competent")]), ([all, competent]) => [competent, all]),
    },
    {
      id: "cdacc",
      title: "TVET CDACC results",
      note: "Official results dated in the year, one for each unit. Those who were absent are left out of the share.",
      first: "Programme",
      columns: ["Results", "Competent", "Not Yet Competent", "Absent", "Share competent"],
      ...withShare(byProgramme(programmes, (id) => [cdacc(id), cdacc(id, "competent"), cdacc(id, "not-yet-competent"), cdacc(id, "absent")]), ([all, competent, , absent]) => [competent, all - absent]),
    },
    {
      id: "attendance",
      title: "Attendance",
      note: "From the registers taken: one entry for each trainee in each session. Late counts as attended.",
      first: "Programme",
      columns: ["Entries", "Attended", "Absent", "Excused", "Attendance"],
      ...withShare(
        byProgramme(programmes, (id) => [attendance(id), attendance(id, "present") + attendance(id, "late"), attendance(id, "absent"), attendance(id, "excused")]),
        ([all, attended]) => [attended, all],
      ),
    },
    attachmentTable(byProgramme(programmes, (id) => [attachment(id), attachment(id, "competent"), attachment(id, "not-yet-competent")])),
  ];
}

const attachmentTable = (rows: ReportRow[]): ReportTable => ({
  id: "attachment",
  title: "Industrial attachment",
  note: "Attachments that started in the year, and those of them with a released result.",
  first: "Programme",
  columns: ["Started", "Competent", "Not Yet Competent"],
  rows,
  total: totalOf(rows),
});

// What became of those who completed in the year, as far as the college knows today.
async function yearGraduates(programmes: Programmes, trainees: YearTrainee[], year: number, asOf: string): Promise<ReportTable> {
  const graduates = trainees.filter((t) => t.status === "completed" && endedIn(t.stay, year, asOf));
  const entries = await findFollowUps({ trainee: { $in: graduates.map((t) => t._id) } });
  const situationOf = new Map(graduates.map((t) => [String(t._id), latestKnown(entries.filter((e) => String(e.trainee) === String(t._id)))?.situation]));
  const cells = (id: string) => {
    const own = graduates.filter((t) => t.programme === id).map((t) => situationOf.get(String(t._id)));
    const count = (...wanted: string[]) => own.filter((s) => s && wanted.includes(s)).length;
    return [own.length, own.filter(Boolean).length, count("employed"), count("self-employed"), count("studying"), count("looking", "not-looking")];
  };
  return {
    id: "graduates",
    title: "What graduates do now",
    note: "Those who completed in the year, by what they last told the college. The share is of those who were reached.",
    first: "Programme",
    columns: ["Completed", "Reached", "Employed", "Own business", "Studying", "None of these", "Working or studying"],
    ...withShare(byProgramme(programmes, cells), ([, reached, employed, own, studying]) => [employed + own + studying, reached]),
  };
}

// Application fees are not part of anyone's fees, so they are left out.
async function yearFees(programmes: Programmes, trainees: YearTrainee[], year: number): Promise<ReportTable> {
  const [invoices, payments] = await Promise.all([
    Invoice.aggregate<{ _id: unknown; billed: number; aid: number }>([{ $match: { year } }, { $group: { _id: "$cohort", billed: { $sum: "$total" }, aid: { $sum: "$aidAmount" } } }]),
    Payment.aggregate<{ _id: unknown; amount: number }>([
      { $match: { trainee: { $ne: null }, cancelledAt: null, date: { $gte: `${year}-01-01`, $lte: `${year}-12-31` } } },
      { $group: { _id: "$trainee", amount: { $sum: "$amount" } } },
    ]),
  ]);
  const programmeOfTrainee = new Map(trainees.map((t) => [String(t._id), t.programme]));
  const rows = byProgramme(programmes, (id) => {
    const own = invoices.filter((i) => programmes.programmeOf(i._id) === id);
    return [
      own.reduce((sum, i) => sum + i.billed + i.aid, 0),
      own.reduce((sum, i) => sum + i.aid, 0),
      own.reduce((sum, i) => sum + i.billed, 0),
      payments.filter((p) => (programmeOfTrainee.get(String(p._id)) ?? "") === id).reduce((sum, p) => sum + p.amount, 0),
    ];
  });
  return {
    id: "fees",
    title: "Fees (KES)",
    note: "Charged for the year's terms, and money received in the year, which may be for another year's terms. Application fees are not included.",
    first: "Programme",
    columns: ["Charged", "Bursaries and sponsors", "Left to pay", "Received"],
    rows,
    total: totalOf(rows),
  };
}

export async function yearReport(year: number, today: string, sees: { training: boolean; fees: boolean }) {
  const asOf = lastDayOf(year, today);
  const programmes = await loadProgrammes();
  const trainees = await loadTrainees(programmes);
  const [activity, graduates, fees] = await Promise.all([
    sees.training ? yearActivity(programmes, year, asOf) : [],
    sees.training ? yearGraduates(programmes, trainees, year, asOf) : [],
    sees.fees ? yearFees(programmes, trainees, year) : [],
  ]);
  return { year, asOf, tables: (sees.training ? [enrolment(programmes, trainees, year, asOf)] : []).concat(activity, graduates, fees) };
}

// The years that can be picked: from the first trainee or cohort to this one.
export async function reportYears(today: string) {
  const [trainee, cohort] = await Promise.all([
    Trainee.findOne({ admissionDate: { $gt: "" } }).sort({ admissionDate: 1 }).select("admissionDate").lean(),
    Cohort.findOne().sort({ intakeYear: 1 }).select("intakeYear").lean(),
  ]);
  const now = Number(today.slice(0, 4));
  const first = Math.max(Math.min(now, Number(trainee?.admissionDate?.slice(0, 4) ?? now), cohort?.intakeYear ?? now), now - 30);
  return Array.from({ length: now - first + 1 }, (_, i) => now - i);
}

// ---------- The annual return ----------

// Everyone with a staff or admin account that is on, except the super admin, who runs the system.
export async function loadStaff() {
  const people = await User.find({ role: { $in: ["staff", "admin"] }, isActive: true, isSuperAdmin: { $ne: true } }).select("firstName lastName position role").sort({ firstName: 1, lastName: 1 }).lean();
  const ids = people.map((p) => p._id);
  const [details, trainers] = await Promise.all([StaffDetail.find({ user: { $in: ids } }).lean(), UnitTrainer.find({ trainer: { $in: ids } }).distinct("trainer")]);
  const detailOf = new Map(details.map((d) => [String(d.user), d]));
  const training = new Set(trainers.map(String));
  return people.map((p) => {
    const own = detailOf.get(String(p._id));
    return {
      id: String(p._id),
      name: `${p.firstName} ${p.lastName}`,
      position: p.position ?? (p.role === "admin" ? "Administrator" : ""),
      trains: training.has(String(p._id)),
      gender: own?.gender ?? "",
      qualification: own?.qualification ?? "",
      disability: own?.disability ?? "",
    };
  });
}
export type StaffRow = Awaited<ReturnType<typeof loadStaff>>[number];

function staffTable(staff: StaffRow[]): ReportTable {
  const levels = [...QUALIFICATIONS.map((q) => ({ value: q as string, label: qualificationNames[q] })), { value: "", label: "Not known" }];
  const rows = levels
    .map(({ value, label }) => {
      const own = staff.filter((s) => s.qualification === value);
      const count = (trains: boolean, gender: string) => own.filter((s) => s.trains === trains && s.gender === gender).length;
      return { label, cells: [count(true, "female"), count(true, "male"), count(false, "female"), count(false, "male"), own.filter((s) => !s.gender).length, own.filter((s) => s.disability === "yes").length] };
    })
    .filter((row) => row.cells.some((n) => n > 0));
  return {
    id: "staff",
    title: "Staff by highest qualification",
    note: "Staff with a portal login that is on today. Trainers are those who have a unit to train.",
    first: "Qualification",
    columns: ["Trainers, women", "Trainers, men", "Others, women", "Others, men", "Gender not known", "With a disability"],
    rows,
    total: totalOf(rows),
  };
}

export async function annualReturn(year: number, today: string) {
  const asOf = lastDayOf(year, today);
  const programmes = await loadProgrammes();
  const [trainees, staff] = await Promise.all([loadTrainees(programmes), loadStaff()]);
  const enrolled = trainees.filter((t) => wasEnrolled(t.stay, year, asOf));
  const ages: ReportRow[] = AGE_BANDS.map((band) => {
    const own = enrolled.filter((t) => ageBand(t.dateOfBirth, asOf) === band);
    return { label: band, cells: [own.length, own.filter((t) => t.disability === "yes").length] };
  });

  // What would make the return wrong or incomplete, and whose record to put right.
  const people = (list: YearTrainee[]) => list.map((t) => ({ id: String(t._id), name: `${personName(t)} (${t.admissionNo})` }));
  const gaps = [
    { text: "Not counted: no admission date and no cohort, so the year she came is not known", people: people(trainees.filter((t) => !t.stay.from)) },
    { text: "Not counted: completed or withdrawn, without the date", people: people(trainees.filter((t) => t.stay.from && !isDated(t.stay))) },
    { text: "No date of birth", people: people(enrolled.filter((t) => !t.dateOfBirth)) },
    { text: "Not known whether she has a disability", people: people(enrolled.filter((t) => !t.disability)) },
  ].filter((gap) => gap.people.length > 0);
  const staffGaps = staff.filter((s) => !s.gender || !s.qualification || !s.disability).length;

  const tables: ReportTable[] = [
    enrolment(programmes, trainees, year, asOf),
    { id: "ages", title: "Enrolled trainees by age", note: `Age on ${asOf === today ? "today's date" : "31 December"}.`, first: "Age", columns: ["Trainees", "With a disability"], rows: ages, total: totalOf(ages) },
    staffTable(staff),
  ];
  return { year, asOf, tables, gaps, staffGaps };
}
