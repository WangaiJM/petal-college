import { Schema, model } from "mongoose";

// One sending of fee reminders. The latest one decides when they can be sent again.
const feeReminderSchema = new Schema(
  {
    minBalance: { type: Number, required: true }, // to those owing at least this much
    trainees: { type: Number, required: true },
    emails: { type: Number, required: true },
    sentBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true },
);

export const FeeReminder = model("FeeReminder", feeReminderSchema);
