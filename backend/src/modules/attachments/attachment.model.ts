import { Schema, model, type HydratedDocument, type InferSchemaType } from "mongoose";

export const VISIT_KINDS = ["visit", "call"] as const;

// One trainee's industrial attachment at one host organisation. Dates are YYYY-MM-DD.
const attachmentSchema = new Schema(
  {
    trainee: { type: Schema.Types.ObjectId, ref: "Trainee", required: true },
    cohort: { type: Schema.Types.ObjectId, ref: "Cohort", required: true }, // hers when she was placed
    host: { type: Schema.Types.ObjectId, ref: "Host", required: true },
    startDate: { type: String, required: true },
    endDate: { type: String, required: true },
    work: { type: String, trim: true }, // the section she works in, or what she does
    supervisorName: { type: String, trim: true }, // at the host organisation
    supervisorPhone: { type: String, trim: true },
    assessor: { type: Schema.Types.ObjectId, ref: "User" }, // the college's: visits, checks the logbook, marks
    // Only if it ended early.
    stoppedOn: { type: String },
    stopReason: { type: String, trim: true },

    visits: [
      {
        date: { type: String, required: true },
        kind: { type: String, enum: VISIT_KINDS, required: true },
        visitor: { type: Schema.Types.ObjectId, ref: "User", required: true }, // who recorded it
        report: { type: String, trim: true }, // empty while it is only planned. Staff only
      },
    ],

    marks: [{ _id: false, criterion: { type: String, required: true }, mark: { type: Number, required: true } }],
    comment: { type: String, trim: true }, // she sees it with the result
    // A copy of what the result was made from, so changing the settings later doesn't alter it.
    result: {
      type: new Schema(
        {
          scores: [{ _id: false, name: String, by: String, outOf: Number, mark: Number }],
          passMark: { type: Number, required: true },
          percent: { type: Number, required: true },
          outcome: { type: String, enum: ["competent", "not-yet-competent"], required: true },
          releasedAt: { type: Date, required: true },
        },
        { _id: false },
      ),
    },
  },
  { timestamps: true },
);
attachmentSchema.index({ trainee: 1, startDate: 1 });
attachmentSchema.index({ cohort: 1 });
attachmentSchema.index({ host: 1 });
attachmentSchema.index({ assessor: 1 });

export type AttachmentDoc = HydratedDocument<InferSchemaType<typeof attachmentSchema>>;
export const Attachment = model("Attachment", attachmentSchema);

// waiting: not looked at yet. returned: something to put right, said in the comment.
export const LOG_STATUSES = ["waiting", "checked", "returned"] as const;
export type LogStatus = (typeof LOG_STATUSES)[number];

// One week of a trainee's logbook.
const logEntrySchema = new Schema(
  {
    attachment: { type: Schema.Types.ObjectId, ref: "Attachment", required: true },
    week: { type: String, required: true }, // its Monday
    days: { type: Number, min: 0, max: 7, required: true }, // days she worked
    work: { type: String, required: true, trim: true },
    learned: { type: String, trim: true },
    status: { type: String, enum: LOG_STATUSES, required: true },
    comment: { type: String, trim: true },
    checkedBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true },
);
logEntrySchema.index({ attachment: 1, week: 1 }, { unique: true });
export const LogEntry = model("LogEntry", logEntrySchema);

export type LogRecord = { _id: unknown; attachment: unknown; week: string; days: number; work: string; learned?: string; status: LogStatus; comment?: string; checkedBy?: unknown; updatedAt: Date };
export async function findLog(filter: Record<string, unknown>) {
  return (await LogEntry.find(filter).sort({ week: 1 }).lean()) as unknown as LogRecord[];
}

// Which of these trainees are out on attachment on this day.
export async function traineesAway(traineeIds: unknown[], day: string) {
  const ids = await Attachment.find({
    trainee: { $in: traineeIds },
    startDate: { $lte: day },
    endDate: { $gte: day },
    $or: [{ stoppedOn: { $exists: false } }, { stoppedOn: { $gte: day } }],
  } as Record<string, unknown>).distinct("trainee");
  return new Set(ids.map(String));
}

// When an account is deleted or stops being staff. Finished attachments keep who assessed them.
export async function removeAssessor(userId: unknown) {
  await Attachment.updateMany({ assessor: userId, result: { $exists: false } } as Record<string, unknown>, { $unset: { assessor: 1 } });
}
