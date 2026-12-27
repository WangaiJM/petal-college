import { Schema, model } from "mongoose";

export const GENDERS = ["female", "male"] as const;
export const QUALIFICATIONS = ["certificate", "diploma", "higher-diploma", "degree", "masters", "phd"] as const;
export const qualificationNames: Record<(typeof QUALIFICATIONS)[number], string> = {
  certificate: "Certificate",
  diploma: "Diploma",
  "higher-diploma": "Higher diploma",
  degree: "Degree",
  masters: "Master's",
  phd: "PhD",
};

// What the government's annual return asks about each staff member. Kept apart from the account, so
// that it can't slip into what other pages send about people.
const staffDetailSchema = new Schema({
  user: { type: Schema.Types.ObjectId, ref: "User", required: true, unique: true },
  gender: { type: String, enum: GENDERS },
  qualification: { type: String, enum: QUALIFICATIONS }, // the highest
  disability: { type: String, enum: ["yes", "no"] },
});

export const StaffDetail = model("StaffDetail", staffDetailSchema);
