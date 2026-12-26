// Fills in what the old website said about the courses: a description and a picture for the
// Programs page. The programmes themselves must already be in the portal.
//
//   npm run website-courses
//
// Only fills in what is empty, so it never replaces anything typed in the portal, and running it
// again does nothing. Pictures come from the website's own photos in frontend/src/assets/images.
import { readFile } from "node:fs/promises";
import mongoose from "mongoose";
import { connectDatabase } from "../src/config/db.js";
import { Programme } from "../src/modules/programmes/programme.model.js";
import { Media } from "../src/modules/site/media.model.js";

// The first line whose words are in the programme's name is used.
const courses: { match: RegExp; picture: string; description: string }[] = [
  {
    match: /hairdressing|beauty/i,
    picture: "hair_dressing.jpg",
    description:
      "Practical skills in personal grooming, hair care, skincare and beauty treatments, for work in a salon or a business of your own.",
  },
  {
    match: /packages/i,
    picture: "classroom.jpg",
    description:
      "Essential computer operations: word processing, spreadsheets, presentations, internet use and basic file management. Ideal for beginners, for study or for work.",
  },
  {
    match: /\bICT\b|information|computer/i,
    picture: "ICT.jpg",
    description: "Practical skills in computer applications, programming, networking and digital communication.",
  },
  {
    match: /diploma.*(tourism|hospitality)/i,
    picture: "classroom.jpg",
    description: "A comprehensive program that equips learners with advanced skills and knowledge in the dynamic tourism and hospitality industry.",
  },
  {
    match: /tourism|hospitality/i,
    picture: "girls.jpg",
    description:
      "Foundational knowledge and practical skills in tourism and hospitality: travel operations, front office procedures, food and beverage service, customer care and tour guiding.",
  },
  {
    match: /fashion/i,
    picture: "fashion_design.jpg",
    description: "Creative and technical skills in garment construction, textile selection, pattern drafting, fashion illustration and design principles.",
  },
];

// Each photo is uploaded once, however many courses use it.
async function pictureId(name: string) {
  const existing = await Media.findOne({ name }).select("_id");
  if (existing) return existing._id;
  const data = await readFile(new URL(`../../frontend/src/assets/images/${name}`, import.meta.url));
  return (await Media.create({ name, mimeType: "image/jpeg", size: data.length, data }))._id;
}

await connectDatabase();
let changed = 0;
for (const programme of await Programme.find().sort({ name: 1 })) {
  const course = courses.find((c) => c.match.test(programme.name));
  if (!course || (programme.description && programme.picture)) continue;
  if (!programme.description) programme.description = course.description;
  if (!programme.picture) programme.picture = `media:${String(await pictureId(course.picture))}`;
  await programme.save();
  console.log(`Filled in ${programme.name}`);
  changed++;
}
console.log(changed === 0 ? "Nothing to fill in." : `${changed} programmes filled in. Check them on the website's Programs page.`);
await mongoose.disconnect();
