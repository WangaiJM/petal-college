// Fills an empty portal with sample departments, programmes, units and cohorts, to try it out.
//
//   npm run sample-data
//
// The courses are those on the public website. The levels, units, codes, hours,
// assessments, evidence checklists, fees, rooms, timetables and host organisations are made up: replace them with the college's real
// ones. Refuses to run on the live server, or when there are programmes or departments already.
import mongoose from "mongoose";
import { connectDatabase } from "../src/config/db.js";
import { isProduction } from "../src/config/env.js";
import { Host } from "../src/modules/attachments/host.model.js";
import { Series } from "../src/modules/cdacc/series.model.js";
import { ApplicationSettings } from "../src/modules/applications/settings.model.js";
import { FeeStructure } from "../src/modules/fees/feeStructure.model.js";
import { Cohort } from "../src/modules/cohorts/cohort.model.js";
import { Lesson } from "../src/modules/timetable/lesson.model.js";
import { TimetableSettings, loadTimetableSettings } from "../src/modules/timetable/timetableSettings.model.js";
import { Department } from "../src/modules/programmes/department.model.js";
import { Programme } from "../src/modules/programmes/programme.model.js";
import { Unit } from "../src/modules/programmes/unit.model.js";

type Sample = { department: string; name: string; code: string; level?: number; months: number; modules: string[]; core: string[] };

const samples: Sample[] = [
  { department: "Beauty and Fashion", name: "Certificate in Hairdressing and Beauty Therapy", code: "HB5", level: 5, months: 12, modules: ["Hairdressing", "Beauty therapy"], core: ["Style natural hair", "Treat hair and scalp", "Provide facial treatment", "Provide manicure and pedicure"] },
  { department: "Beauty and Fashion", name: "Certificate in Fashion Design", code: "FD5", level: 5, months: 12, modules: ["Garment making", "Design"], core: ["Draft patterns", "Construct garments", "Illustrate fashion designs", "Select textiles"] },
  { department: "Computing", name: "Certificate in Information Communication Technology", code: "ICT5", level: 5, months: 12, modules: ["", ""], core: ["Perform computer repair", "Set up a computer network", "Design a website", "Manage a database"] },
  { department: "Computing", name: "Computer Packages", code: "CP", months: 3, modules: [""], core: ["Word processing", "Spreadsheets", "Presentations and internet"] },
  { department: "Hospitality and Tourism", name: "Certificate in Tourism and Hospitality Management", code: "TH5", level: 5, months: 12, modules: ["", ""], core: ["Serve food and beverages", "Run a front office", "Prepare tour packages", "Guide tours"] },
  { department: "Hospitality and Tourism", name: "Diploma in Tourism and Hospitality Management", code: "TH6", level: 6, months: 24, modules: ["", "", ""], core: ["Manage food and beverage service", "Manage front office operations", "Manage tour operations", "Plan events", "Manage housekeeping", "Supervise staff"] },
];
// How the sample units are assessed. Also made up: CDACC's real split is not confirmed.
const basicItems = [
  { name: "Written test", type: "theory", outOf: 40, weight: 60 },
  { name: "Oral", type: "oral", outOf: 20, weight: 40 },
];
const coreItems = [
  { name: "Theory", type: "theory", outOf: 40, weight: 30 },
  { name: "Practical", type: "practical", outOf: 100, weight: 70 },
];
const coreEvidence = [
  { name: "Photo of the finished work", note: "", required: true },
  { name: "Signed observation checklist", note: "Scan or photo of the trainer's checklist", required: true },
  { name: "Photo of the work in progress", note: "", required: false },
];
const basicUnits = ["Communication skills", "Numeracy skills", "Digital literacy"];

if (isProduction) {
  console.error("This is the live server: sample data is only for trying the portal out.");
  process.exit(1);
}
await connectDatabase();

if ((await Programme.exists({})) || (await Department.exists({}))) {
  console.error("There are departments or programmes already, so nothing was added.");
  await mongoose.disconnect();
  process.exit(1);
}

const { periods } = await loadTimetableSettings();
await TimetableSettings.updateOne({ key: "main" }, { rooms: samples.map((s) => ({ name: `Room ${s.code}` })) });
const { rooms } = await loadTimetableSettings();
const lessonPeriods = periods.filter((p) => !p.isBreak);

for (const sample of samples) {
  const department = (await Department.findOne({ name: sample.department })) ?? (await Department.create({ name: sample.department }));
  const programme = await Programme.create({
    name: sample.name,
    code: sample.code,
    department: department._id,
    type: sample.level ? "cdacc" : "short",
    level: sample.level,
    durationMonths: sample.months,
    modules: sample.modules,
  });
  const basic = sample.level ? basicUnits : [];
  await Unit.insertMany([
    ...basic.map((name, i) => ({ programme: programme._id, code: `SAMPLE/${sample.code}/B${i + 1}`, name, kind: "basic", moduleNumber: 1, hours: 40, items: basicItems })),
    // The core units are spread evenly over the modules.
    ...sample.core.map((name, i) => ({
      programme: programme._id,
      code: `SAMPLE/${sample.code}/C${i + 1}`,
      name,
      kind: "core",
      moduleNumber: Math.floor((i * sample.modules.length) / sample.core.length) + 1,
      hours: 120,
      items: coreItems,
      evidence: coreEvidence,
    })),
  ]);
  const feeYear = new Date().getFullYear() + 1;
  await FeeStructure.insertMany(
    [1, 2, 3].map((term) => ({ programme: programme._id, year: feeYear, term, yearOfStudy: 1, items: [{ name: "Tuition", amount: 5000 }, { name: "Lunch", amount: 3000 }] })),
  );
  const cohort = await Cohort.create({ programme: programme._id, intakeMonth: 1, intakeYear: new Date().getFullYear() + 1, currentModule: 1, yearOfStudy: 1 });
  // Every session of the week, going round the units of module 1.
  const units = await Unit.find({ programme: programme._id, moduleNumber: 1 }).sort({ code: 1 });
  await Lesson.insertMany(
    [1, 2, 3, 4, 5].flatMap((day, d) =>
      lessonPeriods.map((period, p) => ({
        cohort: cohort._id,
        day,
        period: period.id,
        unit: units[(d * lessonPeriods.length + p) % units.length]._id,
        room: rooms.find((r) => r.name === `Room ${sample.code}`)?.id,
      })),
    ),
  );
}

await ApplicationSettings.updateOne({}, { open: true }, { upsert: true }); // so the form on the website can be tried

await Host.insertMany([
  { name: "Sample Salon and Spa", town: "Naivasha", contactName: "The Manager" },
  { name: "Sample Lakeside Hotel", town: "Naivasha", contactName: "Human Resource Office" },
  { name: "Sample Computer Centre", town: "Nakuru" },
]);

const nextYear = new Date().getFullYear() + 1;
await Series.create({ name: `Sample series ${nextYear}`, closes: `${nextYear}-06-30`, starts: `${nextYear}-07-20`, ends: `${nextYear}-08-14`, note: "Made-up dates" });

console.log(`Added ${samples.length} sample programmes with their units and a January cohort each, and one assessment series.`);
await mongoose.disconnect();
