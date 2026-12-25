import { Schema, model } from "mongoose";

// One record for the whole college.
const settingsSchema = new Schema(
  {
    open: { type: Boolean, default: false }, // off until an admin has checked the texts below
    feeAmount: { type: Number, min: 0, default: 500 }, // 0 means there is no fee
    howToPay: { type: String, trim: true, default: "Pay at the college office. Please give your application number when you pay." },
    letterText: {
      type: String,
      trim: true,
      default: "Please bring your original KCPE or KCSE certificate, your birth certificate or national ID, and two passport-size photos.",
    },
    // All documents together may take this much, so uploads can never fill the database and stop the portal.
    limitMb: { type: Number, min: 1, default: 100 },
  },
  { timestamps: true },
);

export const ApplicationSettings = model("ApplicationSettings", settingsSchema);

export async function loadSettings() {
  const s = (await ApplicationSettings.findOne()) ?? new ApplicationSettings();
  return { open: s.open, feeAmount: s.feeAmount, howToPay: s.howToPay ?? "", letterText: s.letterText ?? "", limitMb: s.limitMb };
}
