import { Schema, model } from "mongoose";
import { removeAssessor } from "../attachments/attachment.model.js";
import { Cohort } from "./cohort.model.js";

// Who trains a unit in a cohort. Only this trainer (and admins) may enter its marks.
const unitTrainerSchema = new Schema(
  {
    cohort: { type: Schema.Types.ObjectId, ref: "Cohort", required: true },
    unit: { type: Schema.Types.ObjectId, ref: "Unit", required: true },
    trainer: { type: Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true },
);

// One trainer per unit per cohort.
unitTrainerSchema.index({ cohort: 1, unit: 1 }, { unique: true });
unitTrainerSchema.index({ trainer: 1 });

export const UnitTrainer = model("UnitTrainer", unitTrainerSchema);

// Takes someone off all their units, cohorts and attachments, when their account is deleted or stops being staff.
export async function removeFromTeaching(userId: unknown) {
  await UnitTrainer.deleteMany({ trainer: userId } as Record<string, unknown>);
  await Cohort.updateMany({ coordinator: userId } as Record<string, unknown>, { $unset: { coordinator: 1 } });
  await Cohort.updateMany({ verifier: userId } as Record<string, unknown>, { $unset: { verifier: 1 } });
  await removeAssessor(userId);
}
