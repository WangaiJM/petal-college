import { Schema, model } from "mongoose";

// host: the mark comes from the supervisor where she works. college: from the college's assessor.
export const MARKED_BY = ["host", "college"] as const;
export type MarkedBy = (typeof MARKED_BY)[number];
export type Criterion = { id: string; name: string; by: MarkedBy; outOf: number };
type Settings = { weeks: number; visits: number; passMark: number; criteria: Criterion[] };

// One record, made when an admin first saves the Attachment Settings page.
const settingsSchema = new Schema({
  weeks: { type: Number, required: true }, // how long an attachment usually lasts; only suggests the last day
  visits: { type: Number, required: true }, // how many each trainee should get; only a reminder
  passMark: { type: Number, required: true },
  criteria: [
    {
      _id: false,
      id: { type: String, required: true },
      name: { type: String, required: true, trim: true },
      by: { type: String, enum: MARKED_BY, required: true },
      outOf: { type: Number, required: true },
    },
  ],
});
export const AttachmentSettings = model("AttachmentSettings", settingsSchema);

// Placeholders, NOT confirmed by CDACC. Results can't be released until an admin has checked and
// saved the settings (`confirmed`).
export const PLACEHOLDER: Settings = {
  weeks: 12,
  visits: 2,
  passMark: 50,
  criteria: [
    { id: "attendance", name: "Attendance and punctuality", by: "host", outOf: 10 },
    { id: "conduct", name: "Conduct and teamwork", by: "host", outOf: 10 },
    { id: "work", name: "Quality of work", by: "host", outOf: 20 },
    { id: "safety", name: "Safety and care of tools", by: "host", outOf: 10 },
    { id: "logbook", name: "Logbook", by: "college", outOf: 20 },
    { id: "skills", name: "Skills seen during visits", by: "college", outOf: 30 },
  ],
};

export async function loadAttachmentSettings(): Promise<{ settings: Settings; confirmed: boolean }> {
  const saved = await AttachmentSettings.findOne().lean();
  if (!saved) return { settings: PLACEHOLDER, confirmed: false };
  const { weeks, visits, passMark } = saved;
  return { settings: { weeks, visits, passMark, criteria: saved.criteria.map(({ id, name, by, outOf }) => ({ id: id!, name, by, outOf })) }, confirmed: true };
}
