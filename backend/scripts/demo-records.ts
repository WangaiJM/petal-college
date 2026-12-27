// Fills every section of the portal with made-up records for the demo people: marks, evidence, CDACC,
// fees, registers, attachments, applications, announcements and so on.
//
//   npm run sample-data (or -- --fill)    first: courses, units and cohorts
//   npm run demo-logins                   then: the demo people
//   npm run demo-records                  then this
//
// To take it all away: npm run demo-logins -- --remove, then npm run sample-data -- --remove.
//
// Everything goes through the portal's own API, on a port of its own, so the usual rules apply.
// Refuses to run on the live server, where email is set up, or when there are real trainees.
import { readFileSync } from "node:fs";
import type { AddressInfo } from "node:net";
import mongoose from "mongoose";
import app from "../src/app.js";
import { connectDatabase } from "../src/config/db.js";
import { isProduction } from "../src/config/env.js";
import { AUTH_COOKIE, createToken } from "../src/middleware/auth.js";
import { Application } from "../src/modules/applications/application.model.js";
import { ApplicationSettings } from "../src/modules/applications/settings.model.js";
import { loadRules } from "../src/modules/assessment/rules.model.js";
import { LogEntry } from "../src/modules/attachments/attachment.model.js";
import { loadAttachmentSettings } from "../src/modules/attachments/attachmentSettings.model.js";
import { Host } from "../src/modules/attachments/host.model.js";
import { addDays, weeksOf } from "../src/modules/attachments/placement.js";
import { Entry } from "../src/modules/cdacc/entry.model.js";
import { Series } from "../src/modules/cdacc/series.model.js";
import { Cohort } from "../src/modules/cohorts/cohort.model.js";
import { UnitTrainer } from "../src/modules/cohorts/unitTrainer.model.js";
import { ContactMessage } from "../src/modules/contact/contactMessage.model.js";
import { Invoice } from "../src/modules/fees/invoice.model.js";
import { Payment } from "../src/modules/fees/payment.model.js";
import { Evidence } from "../src/modules/portfolio/evidence.model.js";
import { loadSettings as loadPortfolioSettings } from "../src/modules/portfolio/settings.model.js";
import { Verification } from "../src/modules/portfolio/verification.model.js";
import { Programme } from "../src/modules/programmes/programme.model.js";
import { checklistOf, itemsOf, unitsOf } from "../src/modules/programmes/unit.model.js";
import { TimetableSettings, loadTimetableSettings } from "../src/modules/timetable/timetableSettings.model.js";
import { Trainee } from "../src/modules/trainees/trainee.model.js";
import { User } from "../src/modules/users/user.model.js";
import { makePdf } from "../src/services/pdf.js";
import { smtpConfigured } from "../src/services/mailQueue.js";
import { today } from "../src/utils/date.js";

const GROUP = "SAMPLE"; // the same as in sample-data.ts, whose --remove finds the cohorts by it

async function stop(message: string, code = 1): Promise<never> {
  print(message);
  await mongoose.disconnect();
  process.exit(code);
}
// Each request and email would otherwise be printed: hundreds of lines.
const write = process.stdout.write.bind(process.stdout);
const print = (text: string) => write(`${text}\n`);

if (isProduction || smtpConfigured) {
  print("Demo records are only for a developer's computer where email is not set up.");
  process.exit(1);
}
await connectDatabase();
process.stdout.write = () => true;

// ---------- What must be there first ----------

const [admin, trainer, principal, bursar, liaison, traineeUser] = await Promise.all(
  ["admin", "trainer", "principal", "bursar", "liaison", "trainee"].map((name) => User.findOne({ email: `demo-${name}@example.com` })),
);
if (!admin || !trainer || !principal || !bursar || !liaison || !traineeUser) await stop("Add the demo people first: npm run demo-logins");
if (await Trainee.exists({ admissionNo: { $not: /^DEMO\// } })) await stop("There are real trainees here, so no demo records were added.");
const [hair, computing] = await Promise.all(["HB5", "CP"].map((code) => Programme.findOne({ code })));
const hairUnits = hair ? await unitsOf(hair._id) : [];
const computingUnits = computing ? await unitsOf(computing._id) : [];
if (!hair || !computing || hairUnits.length < 7 || computingUnits.length < 3) await stop("Add the sample courses first: npm run sample-data -- --fill");
const year = Number(today().slice(0, 4));
if (await Cohort.exists({ group: GROUP, intakeYear: year })) await stop("The demo records are there already. Remove them first: npm run demo-logins -- --remove, then npm run sample-data -- --remove");

// ---------- Calling the API ----------

const server = app.listen(0, "127.0.0.1");
await new Promise((resolve) => server.once("listening", resolve));
const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`;

type Person = { id: string } | null;
type File = { type: string; data: Buffer };

async function send<T>(method: string, path: string, headers: Record<string, string>, body?: unknown, file?: File): Promise<T> {
  const response = await fetch(base + path, {
    method,
    headers: { ...headers, "Content-Type": file?.type ?? "application/json" },
    body: file ? new Uint8Array(file.data) : body === undefined ? undefined : JSON.stringify(body),
  });
  const answer = (await response.json()) as T & { error?: string };
  if (!response.ok) throw new Error(`${method} ${path}: ${answer.error}`);
  return answer;
}
const as = <T = { id: string }>(who: Person, method: string, path: string, body?: unknown, file?: File) =>
  send<T>(method, path, { Cookie: `${AUTH_COOKIE}=${createToken(who!.id)}` }, body, file);

const day = (offset: number) => addDays(today(), offset);
const photo: File = { type: "image/jpeg", data: readFileSync(new URL("../../frontend/src/assets/images/hair_dressing.jpg", import.meta.url)) };
const pdfFile = async (title: string): Promise<File> => ({ type: "application/pdf", data: await makePdf(title, [{ footer: "Demo", draw: (doc) => void doc.fontSize(16).text(`${title} (demo)`) }]) });

// ---------- Cohorts and trainees ----------

async function addCohort(programmeId: string, coordinatorId: string) {
  await as(admin, "POST", "/cohorts", { programmeId, intakeMonth: 1, intakeYear: year, group: GROUP, currentModule: 1, yearOfStudy: 1, coordinatorId, verifierId: principal!.id, isActive: true });
  const cohort = await Cohort.findOne({ programme: programmeId, intakeYear: year, group: GROUP } as Record<string, unknown>);
  return cohort!.id as string;
}

async function addTrainee(number: number, name: string, cohortId: string) {
  const admissionNo = `DEMO/0${number}`;
  await as(admin, "POST", "/trainees", {
    ...{ admissionNo, firstName: "Demo", middleName: "", lastName: name, dateOfBirth: `2005-0${(number % 9) + 1}-20`, idType: "national-id", idNumber: `000000${number}` },
    ...{ kcseGrade: "D+", phone: `0700 000 0${number}`, email: "", cohortId, admissionDate: `${year}-01-12`, cdaccRegNo: `SAMPLE/REG/${number}`, status: "active", statusNote: "" },
    ...{ contactName: "Demo Parent", contactPhone: "0700 000 000", sponsor: "" },
  });
}

async function setTrainers(cohortId: string, units: { _id: unknown }[]) {
  for (const unit of units) await as(admin, "PUT", `/cohorts/${cohortId}/trainers`, { unitId: String(unit._id), trainerId: trainer!.id });
}

// Everyone's percentage in a unit, by admission number. Unfinished: the last assessment has no mark yet.
type Unit = Awaited<ReturnType<typeof unitsOf>>[number];
async function enterMarks(cohortId: string, unit: Unit, percents: Record<string, number>, unfinished = false) {
  const items = itemsOf(unit);
  const trainees = await Trainee.find({ admissionNo: { $in: Object.keys(percents) } });
  const rows = trainees.map((t) => ({
    traineeId: t.id as string,
    marks: Object.fromEntries(items.map((item, i) => [item.id, { score: unfinished && i === items.length - 1 ? null : Math.round((item.outOf * percents[t.admissionNo]) / 100), absent: false }])),
    comment: percents[t.admissionNo] >= 80 ? "Very good work" : "",
  }));
  await as(trainer, "PUT", `/assessment/cohorts/${cohortId}/units/${unit._id}/marks`, { rows });
}
const releaseMarks = (cohortId: string, unit: Unit) => as(admin, "POST", `/assessment/cohorts/${cohortId}/units/${unit._id}/release`);

async function main() {
  // ---------- Announcements, messages and calendar ----------

  const announce = (who: Person, title: string, body: string, audience: string[], more = {}) => as(who, "POST", "/announcements", { title, body, audience, ...more });
  await announce(principal, "Fees for next term", "Dear parent or guardian, please clear the balance before the term opens. Statements are in the portal.", ["guardian"], { emailAudience: true });
  await announce(admin, "Welcome to the college portal", "## Welcome\nHere you can see your **results**, timetable, attendance and fees.", ["trainee", "guardian"], { pinned: true });
  await announce(trainer, "Practical lesson on Friday", "Please bring your own apron, combs and towels.", ["trainee"]);
  await announce(admin, "Marks are due", "Trainers, please enter all marks before the end of the week.", ["staff"]);
  await announce(principal, "January intake is on", "Applications for the January intake are welcome. Call or visit the college to learn more.", ["public"]);

  const event = (who: Person, title: string, category: string, startDate: string, audience: string[], more = {}) =>
    as(who, "POST", "/events", { ...{ title, category, startDate, audience, description: "", endDate: "", startTime: "", endTime: "", location: "", repeat: "none", repeatUntil: "" }, ...more });
  const everyone = ["public", "staff", "trainee", "guardian"];
  await event(admin, "Term 1 opens", "term", `${year + 1}-01-11`, everyone);
  await event(admin, "Term 1 closes", "term", `${year + 1}-04-09`, everyone);
  await event(admin, "New Year's Day", "holiday", `${year + 1}-01-01`, everyone);
  await event(admin, "Trainers' meeting", "meeting", day(5), ["staff"], { startTime: "14:00", endTime: "15:30", location: "Staff room", repeat: "weekly", repeatUntil: day(90) });
  await event(principal, "Guardians' day", "meeting", day(30), ["staff", "trainee", "guardian"], { startTime: "10:00", endTime: "13:00", description: "Meet the trainers and see the trainees' work." });
  await event(trainer, "Visit to a salon in Nakuru", "activity", day(18), ["staff", "trainee"], { startTime: "08:00", endTime: "17:00" });

  const visitors = [
    ["Mary", "Hostel", "Good morning. Do you have a hostel for trainees who come from far?"],
    ["Ann", "Evening classes", "Hello, is Computer Packages also taught in the evening?"],
    ["Joy", "Visiting the college", "May I visit the college on Saturday to see the workshops?"],
  ];
  for (const [i, [name, subject, message]] of visitors.entries()) {
    await send("POST", "/contact", {}, { name: `Demo ${name}`, phone: "0700 000 000", email: `demo-visitor${i + 1}@example.com`, subject, message });
  }
  const read = await ContactMessage.findOne({ email: "demo-visitor1@example.com" });
  await as(admin, "PATCH", `/contact/${read!.id}`, { isRead: true });

  // ---------- Two cohorts of this year ----------

  const hairId = await addCohort(hair!.id, trainer!.id);
  const computingId = await addCohort(computing!.id, trainer!.id);
  for (const [i, name] of ["Wairimu", "Atieno", "Nekesa", "Jepkosgei", "Muthoni", "Akinyi"].entries()) await addTrainee(11 + i, name, hairId);
  for (const [i, name] of ["Nyambura", "Zawadi", "Cherono"].entries()) await addTrainee(21 + i, name, computingId);
  // The demo trainee and her classmate join the running cohort, which has the most to see.
  for (const n of [1, 2]) await Trainee.updateOne({ admissionNo: `DEMO/00${n}` }, { cohort: hairId, admissionDate: `${year}-01-12`, idType: "national-id", idNumber: `0000000${n}`, phone: "0700 000 000", cdaccRegNo: `SAMPLE/REG/0${n}` } as Record<string, unknown>);
  // The coming cohorts have no trainer yet; otherwise the demo trainer would be in two places at once.
  await UnitTrainer.deleteMany({ trainer: trainer!.id });
  await setTrainers(hairId, hairUnits);
  await setTrainers(computingId, computingUnits);

  const hairTrainees = await Trainee.find({ cohort: hairId } as Record<string, unknown>).sort({ admissionNo: 1 });
  const computingTrainees = await Trainee.find({ cohort: computingId } as Record<string, unknown>).sort({ admissionNo: 1 });
  const idOf = (number: string) => hairTrainees.concat(computingTrainees).find((t) => t.admissionNo === `DEMO/${number}`)!.id as string;

  // ---------- Marks, results, completion ----------

  await as(admin, "PUT", "/assessment/rules", (await loadRules()).rules);
  const [communication, numeracy, , styling, treating, facial] = hairUnits;
  const good = { "DEMO/001": 74, "DEMO/002": 82, "DEMO/011": 66, "DEMO/012": 71, "DEMO/013": 58, "DEMO/014": 38, "DEMO/015": 88, "DEMO/016": 63 };
  await enterMarks(hairId, communication, good);
  await enterMarks(hairId, numeracy, { ...good, "DEMO/014": 61 });
  await enterMarks(hairId, styling, good);
  for (const unit of [communication, numeracy, styling]) await releaseMarks(hairId, unit);
  // One reassessment that is finished, and one that has only been started.
  for (const unit of [communication, styling]) await as(trainer, "POST", `/assessment/cohorts/${hairId}/units/${unit._id}/reassess`, { traineeId: idOf("014") });
  await enterMarks(hairId, communication, { "DEMO/014": 64 });
  await releaseMarks(hairId, communication);
  await enterMarks(hairId, treating, good); // waiting to be released
  await enterMarks(hairId, facial, good, true); // the practical is still to come

  for (const unit of computingUnits) {
    await enterMarks(computingId, unit, { "DEMO/021": 77, "DEMO/022": 69, "DEMO/023": 85 });
    await releaseMarks(computingId, unit);
  }

  // ---------- Fees ----------

  const items = [{ name: "Tuition (sample)", amount: 5000 }, { name: "Lunch", amount: 3000 }];
  for (const programme of [hair, computing]) await as(bursar, "PUT", "/fees/structures", { programmeId: programme!.id, year, yearOfStudy: 1, terms: [1, 2, 3], items });
  await as(bursar, "PUT", `/fees/trainees/${idOf("012")}/aid`, { aidPercent: 50, aidName: "County bursary" });
  const bill = (cohortId: string, forYear: number, term: number, email = false) => as(bursar, "POST", "/fees/invoices/bill", { year: forYear, term, cohortId, email, dryRun: false });
  for (const term of [1, 2, 3]) await bill(hairId, year, term, term === 3);
  await bill(computingId, year, 1);
  // Dated at the start of each term, so that statements read in the right order.
  for (const [i, start] of [`${year}-01-12`, `${year}-05-04`, `${year}-09-01`].entries()) {
    if (start < today()) await Invoice.collection.updateMany({ year, term: i + 1 }, { $set: { createdAt: new Date(`${start}T09:00:00+03:00`) } });
  }
  for (const cohort of await Cohort.find({ group: GROUP, isActive: true, _id: { $ne: computingId } } as Record<string, unknown>)) await bill(cohort.id, year + 1, 1);

  const payments: [string, number, string, string, number, string][] = [
    ["001", 8000, "bank", "SLIP-1001", -200, ""],
    ["001", 8000, "cash", "", -100, ""],
    ["001", 5000, "bank", "SLIP-1044", -6, ""],
    ["002", 34000, "bank", "SLIP-1002", -150, "Demo Sponsor"], // more than she owes: credit
    ["011", 24000, "cheque", "000123", -90, ""],
    ["012", 6000, "cash", "", -60, ""],
    ["014", 3000, "cash", "", -12, ""],
    ["014", 3000, "cash", "", -12, ""], // typed twice, cancelled below
    ["015", 10000, "bank", "SLIP-1090", -3, ""],
    ["016", 8000, "cash", "", 0, ""],
    ["021", 8000, "cash", "", -120, ""],
    ["022", 8000, "bank", "SLIP-1012", -118, ""],
    ["023", 5000, "cash", "", -110, ""],
  ];
  for (const [number, amount, method, reference, offset, payer] of payments) {
    await as(bursar, "POST", "/fees/payments", { traineeId: idOf(number), amount, method, reference, date: day(offset), payer, note: "", email: number === "001" });
  }
  const twice = await Payment.findOne({ trainee: idOf("014") } as Record<string, unknown>).sort({ receiptNo: -1 });
  await as(bursar, "POST", `/fees/payments/${twice!.id}/cancel`, { reason: "Typed twice" });
  await as(bursar, "POST", "/fees/reminders", { minBalance: 1000 });

  await as(admin, "POST", `/progression/cohorts/${computingId}/complete`, { traineeIds: computingTrainees.map((t) => t.id as string), completedOn: day(-10), finishCohort: true });
  const graduate = (n: number, body: object) => as(liaison, "POST", `/graduates/${computingTrainees[n].id}/follow-ups`, { date: day(-1), place: "", work: "", related: "", note: "", ...body });
  await graduate(0, { situation: "employed", place: "Sample Cyber Cafe", work: "Attendant", related: "yes" });
  await graduate(1, { situation: "not-reached", note: "Phone switched off" });
  // Their certificates: one collected, one waiting, and the rest not issued yet.
  const { ids } = await as<{ ids: string[] }>(admin, "POST", "/certificates", { traineeIds: computingTrainees.slice(0, 2).map((t) => t.id as string), issuedOn: day(-5) });
  await as(admin, "PUT", `/certificates/${ids[0]}/collected`, { collectedOn: day(-2), collectedBy: "" });

  // ---------- Portfolio of evidence ----------

  await as(admin, "PUT", "/portfolio/settings", { ...(await loadPortfolioSettings()), traineeUploads: true });
  const checklistPdf = await pdfFile("Signed observation checklist");
  const upload = (who: Person, traineeId: string, unit: Unit, item: number, file: File, name: string) =>
    as(who, "POST", `/portfolio/trainees/${traineeId}/units/${unit._id}/items/${checklistOf(unit)[item].id}/files?name=${encodeURIComponent(name)}`, undefined, file);
  for (const t of hairTrainees) {
    await upload(trainer, t.id, styling, 0, photo, "finished-style.jpg");
    await upload(trainer, t.id, styling, 1, checklistPdf, "checklist.pdf");
  }
  await as(principal, "POST", `/portfolio/cohorts/${hairId}/units/${styling._id}/sample`);
  const [first, ...others] = await Verification.find({ cohort: hairId } as Record<string, unknown>);
  const verify = (traineeId: unknown, agreed: boolean, comment: string) => as(principal, "PUT", `/portfolio/trainees/${traineeId}/units/${styling._id}/verification`, { agreed, comment });
  await verify(first.trainee, true, "");
  if (others[0]) await verify(others[0].trainee, false, "The checklist has no date.");
  // The demo trainee's own uploads: one accepted, one to put right, one waiting.
  const mine = idOf("001");
  for (const [i, name] of ["treatment.jpg", "checklist.pdf", "at-work.jpg"].entries()) await upload(traineeUser, mine, treating, i, i === 1 ? checklistPdf : photo, name);
  const decideOn = async (name: string, accept: boolean, comment: string) => {
    const file = await Evidence.findOne({ trainee: mine, unit: treating._id, name } as Record<string, unknown>);
    await as(trainer, "POST", `/portfolio/files/${file!.id}/decision`, { accept, comment });
  };
  await decideOn("treatment.jpg", true, "Clear photo.");
  await decideOn("checklist.pdf", false, "Your trainer's signature is missing.");

  // ---------- CDACC ----------

  const pastSeries = { name: `Sample series ${year}`, opens: day(-90), closes: today(), starts: "", ends: "", note: "Made-up dates" };
  await as(admin, "POST", "/cdacc/series", pastSeries);
  const past = await Series.findOne({ name: pastSeries.name });
  const coming = await Series.findOne({ name: `Sample series ${year + 1}` });
  const enter = async (seriesId: string, unit: Unit, numbers: string[], registeredOn: string, toRegister: number) => {
    await as(admin, "POST", `/cdacc/series/${seriesId}/entries`, { cohortId: hairId, picks: numbers.map((n) => ({ traineeId: idOf(n), unitId: String(unit._id) })), allowNotReady: true });
    const entries = await Entry.find({ series: seriesId } as Record<string, unknown>).sort({ _id: 1 });
    if (toRegister > 0) await as(admin, "POST", `/cdacc/series/${seriesId}/register`, { ids: entries.slice(0, toRegister).map((e) => e.id as string), registeredOn });
    return entries;
  };
  const sat = await enter(past!.id, communication, ["001", "002", "011", "012", "013", "015"], day(-45), 6);
  const outcomes = ["competent", "competent", "competent", "not-yet-competent", "absent", "competent"];
  await as(admin, "PUT", `/cdacc/series/${past!.id}/results`, { resultOn: day(-2), rows: sat.map((e, i) => ({ id: e.id as string, before: "", outcome: outcomes[i], grade: "" })) });
  // It could only be filled in while open; now it gets its real dates.
  await as(admin, "PUT", `/cdacc/series/${past!.id}`, { ...pastSeries, closes: day(-40), starts: day(-30), ends: day(-25) });
  if (coming && coming.closes >= today()) await enter(coming.id, styling, ["001", "002", "011", "015", "016"], day(-1), 2);
  const certificate = { kind: "partial", course: hair!.name, note: "", receivedOn: day(-1) };
  await as(admin, "POST", `/cdacc/trainees/${idOf("002")}/certificates`, { ...certificate, number: "SAMPLE-0001", collectedOn: today(), collectedBy: "Herself" });
  await as(admin, "POST", `/cdacc/trainees/${idOf("001")}/certificates`, { ...certificate, number: "SAMPLE-0002", collectedOn: "", collectedBy: "" });

  // ---------- Industrial attachment ----------

  const { settings } = await loadAttachmentSettings();
  await as(admin, "PUT", "/attachments/settings", settings);
  const hosts = await Host.find({ name: /^Sample / }).sort({ name: 1 });
  const hostId = (word: string) => (hosts.find((h) => h.name.includes(word)) ?? hosts[0]).id as string;
  const place = async (number: string, from: number, to: number, host: string, assessorId = trainer!.id) => {
    const placed = await as(liaison, "POST", "/attachments", { traineeId: idOf(number), hostId: hostId(host), startDate: day(from), endDate: day(to), work: "Hair styling and treatment", supervisorName: "Demo Supervisor", supervisorPhone: "0700 000 000", assessorId });
    return placed.id;
  };
  const visit = (id: string, offset: number, kind: string, report: string) => as(trainer, "POST", `/attachments/${id}/visits`, { date: day(offset), kind, report });
  const week = (who: Person, id: string, start: string, work: string) => as(who, "PUT", `/attachments/${id}/weeks/${start}`, { days: 5, work, learned: "To plan the work before starting." });
  const check = async (id: string, start: string, accept: boolean, comment: string) => {
    const entry = await LogEntry.findOne({ attachment: id, week: start } as Record<string, unknown>);
    await as(trainer, "POST", `/attachments/${id}/weeks/${start}/check`, { accept, comment, updatedAt: entry!.updatedAt });
  };
  const works = ["Washed and dried clients' hair.", "Plaited hair and helped at the reception.", "Mixed colour under supervision.", "Did a full treatment for two clients."];

  // The demo trainee: one finished with a result, and one she is on now.
  const finished = await place("001", -120, -60, "Salon");
  for (const [i, start] of weeksOf(day(-120), day(-60)).entries()) {
    await week(traineeUser, finished, start, works[i % works.length]);
    await check(finished, start, true, "");
  }
  await visit(finished, -100, "visit", "Settling in well. The supervisor is pleased.");
  await visit(finished, -70, "visit", "Works alone on simple styles now.");
  await as(trainer, "PUT", `/attachments/${finished}/marks`, { marks: settings.criteria.map((c) => ({ criterionId: c.id, mark: Math.round(c.outOf * 0.8) })), comment: "A good attachment. Keep practising colour." });
  await as(admin, "POST", `/attachments/${finished}/release`);
  const now = await place("001", -18, 60, "Lakeside");
  const [one, two, three] = weeksOf(day(-18), today());
  for (const [i, start] of [one, two, three].entries()) await week(traineeUser, now, start, works[i]);
  await check(now, one, true, "Well described.");
  await check(now, two, false, "How many clients did you serve?");
  await visit(now, -8, "call", "Spoke to the supervisor. No problems.");
  await visit(now, 10, "visit", "");
  // Her classmates: over without a result, coming, ended early, and one with no assessor yet.
  const over = await place("002", -110, -50, "Salon");
  await week(liaison, over, weeksOf(day(-110), day(-50))[0], works[0]);
  await place("011", 20, 100, "Salon");
  const ended = await place("013", -60, 20, "Lakeside");
  await as(liaison, "POST", `/attachments/${ended}/stop`, { stoppedOn: day(-50), reason: "The hotel closed for repairs" });
  await place("015", -20, 60, "Salon", "");

  // ---------- Timetable and attendance ----------

  await TimetableSettings.updateOne({ key: "main" }, { $push: { rooms: { name: "Sample room Salon 2" } } });
  const { periods, rooms } = await loadTimetableSettings();
  const roomId = rooms.find((r) => r.name === "Sample room Salon 2")!.id;
  const sessions = periods.filter((p) => !p.isBreak);
  const unitAt = (weekday: number, session: number) => String(hairUnits[((weekday - 1) * sessions.length + session) % hairUnits.length]._id);
  for (const weekday of [1, 2, 3, 4, 5]) {
    for (const [i, period] of sessions.entries()) await as(admin, "PUT", `/timetable/cohorts/${hairId}/lessons`, { day: weekday, periodId: period.id, unitId: unitAt(weekday, i), roomId });
  }
  for (let offset = -45; offset <= -4; offset++) {
    const date = day(offset);
    const weekday = new Date(`${date}T12:00:00Z`).getUTCDay();
    if (weekday === 0 || weekday === 6 || date < `${year}-01-12`) continue;
    for (const [i, period] of sessions.slice(0, 2).entries()) {
      const session = { cohortId: hairId, unitId: unitAt(weekday, i), date, start: period.start };
      const { trainees } = await as<{ trainees: { id: string; admissionNo: string; onAttachment: boolean }[] }>(trainer, "GET", `/attendance/register?${new URLSearchParams(session)}`);
      const records = trainees.filter((t) => !t.onAttachment).map((t, n) => {
        const luck = (n * 7 + offset * 3 + i * 5 + 1000) % 13;
        const status = t.admissionNo === "DEMO/013" && luck < 6 ? "absent" : ["absent", "late", "excused"][luck] ?? "present";
        return { traineeId: t.id, status, note: status === "excused" ? "Clinic" : "" };
      });
      if (records.length > 0) await as(trainer, "PUT", "/attendance/register", { ...session, end: period.end, records });
    }
  }

  // ---------- Tools and materials ----------

  const addItem = async (item: object, count: number, cost: number) => {
    const { id } = await as(admin, "POST", "/store/items", { place: "Sample shelf", minimum: 0, note: "", isActive: true, ...item });
    await as(admin, "POST", `/store/items/${id}/moves`, { kind: "received", quantity: count, date: day(-30), supplier: "Sample Supplies", cost, reference: "SAMPLE-INV", note: "" });
    return id;
  };
  const giveOut = (id: string, quantity: number, date: string, dueOn: string) =>
    as(admin, "POST", `/store/items/${id}/moves`, { kind: "issued", quantity, date, person: "Demo Trainer", cohortId: hairId, dueOn, note: "" });
  const dryer = await addItem({ name: "Sample hair dryer", kind: "tool", unit: "pieces" }, 8, 24000);
  await giveOut(dryer, 3, day(-10), day(-3));
  await giveOut(dryer, 2, day(-1), day(6));
  await addItem({ name: "Sample roller set", kind: "tool", unit: "sets" }, 12, 6000);
  const shampoo = await addItem({ name: "Sample shampoo", kind: "material", unit: "litres", minimum: 5 }, 10, 4500);
  await giveOut(shampoo, 6.5, day(-8), "");

  // ---------- Applications ----------

  // The form must be open to apply; afterwards it is as the college left it.
  const before = await ApplicationSettings.findOne().lean();
  await ApplicationSettings.updateOne({}, { open: true }, { upsert: true });
  try {
    const { intakes } = await send<{ intakes: { month: number; year: number }[] }>("GET", "/applications/form", {});
    const applicants = ["Njeri", "Adhiambo", "Kwamboka", "Cheptoo", "Wambui"];
    const applications: { id: string; key: string }[] = [];
    for (const [i, name] of applicants.entries()) {
      const { key } = await send<{ key: string }>("POST", "/applications", {}, {
        ...{ programmeId: i % 2 === 0 ? hair!.id : computing!.id, intake: { month: intakes[0].month, year: intakes[0].year }, firstName: "Demo", middleName: "", lastName: name },
        ...{ dateOfBirth: "2007-03-10", idType: "birth-certificate", idNumber: `000001${i}`, phone: `0700 000 10${i}`, email: `demo-applicant${i + 1}@example.com`, kcseGrade: "C-", otherQualification: "" },
        ...{ contactName: "Demo Parent", contactPhone: "0700 000 000", sponsor: "", comment: i === 0 ? "Is there a hostel?" : "", consent: true },
      });
      applications.push({ id: (await Application.findOne({ key }))!.id, key });
    }
    for (const { key } of applications.slice(0, 3)) await send("POST", "/applications/mine/documents?kind=results&name=results.pdf", { "x-application-key": key }, undefined, await pdfFile("KCSE result slip"));
    await as(bursar, "POST", `/applications/${applications[1].id}/fee`, { amount: 500, method: "cash", reference: "", date: today() });
    await as(bursar, "POST", `/applications/${applications[2].id}/fee`, { amount: 500, method: "bank", reference: "SLIP-2001", date: day(-1) });
    await as(admin, "POST", `/applications/${applications[3].id}/ask`, { message: "Please send a copy of your birth certificate." });
    await as(admin, "POST", `/applications/${applications[4].id}/decline`, { message: "The course is full for this intake. Please apply again for the next one." });
    const next = await Cohort.findOne({ programme: hair!._id, intakeYear: year + 1 });
    await as(admin, "POST", `/applications/${applications[2].id}/admit`, { admissionNo: "DEMO/031", cohortId: next?.id ?? "", reportOn: `${year + 1}-01-11`, createLogin: false });
  } finally {
    if (before) await ApplicationSettings.updateOne({}, { open: before.open });
    else await ApplicationSettings.deleteMany({});
  }
}

try {
  await main();
} catch (error) {
  await stop(`Stopped part of the way: ${error instanceof Error ? error.message : error}\nTake away what was added: npm run demo-logins -- --remove, then npm run sample-data -- --remove`);
}
await stop("Added demo records in every section. Log in with the demo people to see them.", 0);
