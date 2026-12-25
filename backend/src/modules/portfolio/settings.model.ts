import { Schema, model } from "mongoose";
import { Evidence } from "./evidence.model.js";

// One record for the whole college.
const portfolioSettingsSchema = new Schema(
  {
    // Off until the college has checked it has room for everyone's files. Trainers can always upload.
    traineeUploads: { type: Boolean, default: false },
    // All evidence together may take this much, so uploads can never fill the database and stop the portal.
    limitMb: { type: Number, min: 1, default: 300 },
    // How much of a cohort the internal verifier checks in each unit. A placeholder: CDACC's figure is not confirmed.
    samplePercent: { type: Number, min: 1, max: 100, default: 20 },
  },
  { timestamps: true },
);

export const PortfolioSettings = model("PortfolioSettings", portfolioSettingsSchema);

export async function loadSettings() {
  const saved = (await PortfolioSettings.findOne()) ?? new PortfolioSettings();
  return { traineeUploads: saved.traineeUploads, limitMb: saved.limitMb, samplePercent: saved.samplePercent };
}

export async function storageUsed() {
  const [total] = await Evidence.aggregate<{ files: number; bytes: number }>([
    { $group: { _id: null, files: { $sum: 1 }, bytes: { $sum: "$size" } } },
  ]);
  return { files: total?.files ?? 0, bytes: total?.bytes ?? 0 };
}
