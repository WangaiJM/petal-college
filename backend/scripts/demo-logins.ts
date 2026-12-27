// Demo people to try the portal with: a login for each role, and a few trainees.
//
//   npm run demo-logins                add them (needs a cohort: see npm run sample-data)
//   npm run demo-logins -- --remove    take them away again, with everything
//                                      they did and what npm run demo-records added
//
// All use @example.com addresses and admission numbers starting DEMO/. The password is random and
// printed once. Refuses to run on the live server.
import bcrypt from "bcryptjs";
import { isDeepStrictEqual } from "node:util";
import mongoose from "mongoose";
import { connectDatabase } from "../src/config/db.js";
import { isProduction } from "../src/config/env.js";
import { Announcement } from "../src/modules/announcements/announcement.model.js";
import { Application } from "../src/modules/applications/application.model.js";
import { ApplicationDocument, ApplicationFile } from "../src/modules/applications/document.model.js";
import { Attempt } from "../src/modules/assessment/attempt.model.js";
import { AssessmentRules, PLACEHOLDER as PLACEHOLDER_RULES, loadRules } from "../src/modules/assessment/rules.model.js";
import { AttachmentSettings, PLACEHOLDER as PLACEHOLDER_ATTACHMENT, loadAttachmentSettings } from "../src/modules/attachments/attachmentSettings.model.js";
import { Attachment, LogEntry } from "../src/modules/attachments/attachment.model.js";
import { Register } from "../src/modules/attendance/register.model.js";
import { Certificate } from "../src/modules/cdacc/certificate.model.js";
import { Entry } from "../src/modules/cdacc/entry.model.js";
import { CollegeCertificate } from "../src/modules/certificates/collegeCertificate.model.js";
import { Cohort, cohortName } from "../src/modules/cohorts/cohort.model.js";
import { UnitTrainer, removeFromTeaching } from "../src/modules/cohorts/unitTrainer.model.js";
import { ContactMessage } from "../src/modules/contact/contactMessage.model.js";
import { CalendarEvent } from "../src/modules/events/event.model.js";
import { FeeReminder } from "../src/modules/fees/feeReminder.model.js";
import { Invoice } from "../src/modules/fees/invoice.model.js";
import { Payment } from "../src/modules/fees/payment.model.js";
import { deleteEvidence } from "../src/modules/portfolio/evidence.model.js";
import { PortfolioSettings, loadSettings as loadPortfolioSettings } from "../src/modules/portfolio/settings.model.js";
import { Verification } from "../src/modules/portfolio/verification.model.js";
import { deleteUserPhoto } from "../src/modules/profile/userPhoto.model.js";
import { Programme } from "../src/modules/programmes/programme.model.js";
import { ProgressionRun } from "../src/modules/progression/progressionRun.model.js";
import { unitsOf } from "../src/modules/programmes/unit.model.js";
import { Trainee, removeGuardian } from "../src/modules/trainees/trainee.model.js";
import { TraineePhoto } from "../src/modules/trainees/traineePhoto.model.js";
import { FollowUp } from "../src/modules/graduates/followUp.model.js";
import { StoreItem } from "../src/modules/store/storeItem.model.js";
import { StoreMove } from "../src/modules/store/storeMove.model.js";
import { StaffDetail } from "../src/modules/reports/staffDetail.model.js";
import { User, type Role } from "../src/modules/users/user.model.js";
import { temporaryPassword } from "../src/utils/password.js";

const DEMO_EMAIL = /^demo-[a-z]+@example\.com$/;
const DEMO_NUMBER = /^DEMO\//;

async function stop(message: string, code = 1) {
  console.log(message);
  await mongoose.disconnect();
  process.exit(code);
}

if (isProduction) {
  console.error("This is the live server: demo logins are only for trying the portal out.");
  process.exit(1);
}
await connectDatabase();

const demoUsers = await User.find({ email: DEMO_EMAIL });

if (process.argv.includes("--remove")) {
  const trainees = await Trainee.find({ admissionNo: DEMO_NUMBER });
  await TraineePhoto.deleteMany({ trainee: { $in: trainees.map((t) => t._id) } });
  await Attempt.deleteMany({ trainee: { $in: trainees.map((t) => t._id) } });
  await Entry.deleteMany({ trainee: { $in: trainees.map((t) => t._id) } });
  await Certificate.deleteMany({ trainee: { $in: trainees.map((t) => t._id) } });
  await CollegeCertificate.deleteMany({ trainee: { $in: trainees.map((t) => t._id) } });
  await FollowUp.deleteMany({ trainee: { $in: trainees.map((t) => t._id) } });
  await deleteEvidence({ trainee: { $in: trainees.map((t) => t._id) } });
  await Verification.deleteMany({ trainee: { $in: trainees.map((t) => t._id) } });
  await Invoice.deleteMany({ trainee: { $in: trainees.map((t) => t._id) } });
  await Payment.deleteMany({ trainee: { $in: trainees.map((t) => t._id) } });
  const attachments = await Attachment.find({ trainee: { $in: trainees.map((t) => t._id) } }).distinct("_id");
  await LogEntry.deleteMany({ attachment: { $in: attachments } });
  await Attachment.deleteMany({ _id: { $in: attachments } });
  await Register.updateMany({}, { $pull: { records: { trainee: { $in: trainees.map((t) => t._id) } } } });
  await Register.deleteMany({ records: { $size: 0 } });
  await ProgressionRun.updateMany({}, { $pull: { entries: { trainee: { $in: trainees.map((t) => t._id) } } } });
  await Trainee.deleteMany({ admissionNo: DEMO_NUMBER });

  // What isn't about a trainee
  const people = demoUsers.map((u) => u._id);
  await Announcement.deleteMany({ author: { $in: people } });
  await CalendarEvent.deleteMany({ author: { $in: people } });
  await FeeReminder.deleteMany({ sentBy: { $in: people } });
  await ContactMessage.deleteMany({ email: /^demo-visitor\d+@example\.com$/ });
  const applications = await Application.find({ email: /^demo-applicant\d+@example\.com$/ }).distinct("_id");
  const documents = await ApplicationDocument.find({ application: { $in: applications } }).distinct("_id");
  await ApplicationFile.deleteMany({ _id: { $in: documents } });
  await ApplicationDocument.deleteMany({ _id: { $in: documents } });
  await Payment.deleteMany({ application: { $in: applications } });
  await Application.deleteMany({ _id: { $in: applications } });
  // Settings demo-records saved become unconfirmed again, unless someone has changed them since.
  if (isDeepStrictEqual((await loadRules()).rules, PLACEHOLDER_RULES)) await AssessmentRules.deleteMany({});
  if (isDeepStrictEqual((await loadAttachmentSettings()).settings, PLACEHOLDER_ATTACHMENT)) await AttachmentSettings.deleteMany({});
  const { limitMb, samplePercent } = new PortfolioSettings();
  if (isDeepStrictEqual(await loadPortfolioSettings(), { traineeUploads: true, limitMb, samplePercent })) await PortfolioSettings.deleteMany({});
  // With nothing left that has a number, receipts, applications and certificates start from 1 again.
  if (!(await Payment.exists({})) && !(await Application.exists({})) && !(await CollegeCertificate.exists({}))) await mongoose.connection.collection("counters").deleteMany({});

  const storeItems = await StoreItem.find({ name: /^Sample / }).distinct("_id");
  await StoreMove.deleteMany({ item: { $in: storeItems } });
  await StoreItem.deleteMany({ _id: { $in: storeItems } });
  await StaffDetail.deleteMany({ user: { $in: people } });
  for (const user of demoUsers) {
    await removeFromTeaching(user._id);
    await removeGuardian(user._id);
    await deleteUserPhoto(user._id);
    await user.deleteOne();
  }
  await stop(`Removed ${demoUsers.length} demo logins and ${trainees.length} demo trainees.`, 0);
}

if (demoUsers.length > 0 || (await Trainee.exists({ admissionNo: DEMO_NUMBER }))) {
  await stop("The demo people are there already. Remove them first: npm run demo-logins -- --remove");
}
const cohorts = await Cohort.find({ isActive: true }).sort({ intakeYear: 1, intakeMonth: 1 });
if (cohorts.length === 0) await stop("There are no running cohorts yet. Add one in the portal, or run: npm run sample-data");

const password = temporaryPassword();
const passwordHash = await bcrypt.hash(password, 10);
const addUser = (name: string, role: Role, extra: Record<string, unknown> = {}) =>
  User.create({ firstName: "Demo", lastName: name, email: `demo-${name.toLowerCase()}@example.com`, role, passwordHash, mustChangePassword: false, ...extra });

const [, trainer, , guardian, traineeUser] = await Promise.all([
  addUser("Admin", "admin"),
  addUser("Trainer", "staff", { position: "Trainer" }),
  addUser("Principal", "staff", { position: "Principal" }),
  addUser("Guardian", "guardian"),
  addUser("Trainee", "trainee", { admissionNo: "DEMO/001" }),
  addUser("Bursar", "staff", { position: "Bursar" }),
  addUser("Liaison", "staff", { position: "Industrial Liaison Officer" }),
  addUser("Storekeeper", "staff", { position: "Storekeeper" }),
]);

// The trainer takes the units of the first cohort that nobody trains yet.
const cohort = cohorts[0];
for (const unit of await unitsOf(cohort.programme)) {
  if (await UnitTrainer.exists({ cohort: cohort._id, unit: unit._id })) continue;
  await UnitTrainer.create({ cohort: cohort._id, unit: unit._id, trainer: trainer._id });
}

const names = ["Trainee", "Achieng", "Wanjiku", "Chebet", "Mwende", "Naliaka", "Kemunto", "Halima"];
for (const [index, name] of names.entries()) {
  await Trainee.create({
    admissionNo: `DEMO/${String(index + 1).padStart(3, "0")}`,
    firstName: "Demo",
    lastName: name,
    dateOfBirth: `2006-0${index + 1}-15`,
    kcseGrade: "C-",
    // The first two are together, the rest spread over the other cohorts.
    cohort: index < 2 ? cohort._id : cohorts[index % cohorts.length]._id,
    status: index === 7 ? "deferred" : "active",
    ...(index === 0 ? { user: traineeUser._id, email: traineeUser.email, guardians: [guardian._id] } : {}),
  });
}

const programme = await Programme.findById(cohort.programme);
console.log(`\nDemo logins, all with the password  ${password}\n`);
for (const name of ["admin", "trainer", "principal", "bursar", "liaison", "storekeeper", "trainee", "guardian"]) console.log(`  demo-${name}@example.com`);
console.log(`\nThe trainee can also log in as DEMO/001. The trainer teaches ${cohortName(cohort, programme?.code ?? "")}.`);
await mongoose.disconnect();
