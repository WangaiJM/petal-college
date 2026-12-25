import { Schema, model, type HydratedDocument, type InferSchemaType } from "mongoose";
import { nextNumber } from "../fees/payment.model.js";
import { ID_TYPES, KCSE_GRADES } from "../trainees/trainee.model.js";

// new: to be looked at. asked: the office has asked her for something. The last two are decisions.
export const APPLICATION_STATUSES = ["new", "asked", "admitted", "declined"] as const;
export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];
export const isOpen = (status: string) => status === "new" || status === "asked";

// An application sent through the website. Dates are kept as YYYY-MM-DD.
const applicationSchema = new Schema(
  {
    number: { type: String, required: true, unique: true }, // e.g. "APP-00012"
    // The secret in the link to her own page. Whoever has it can see and add to the application.
    key: { type: String, required: true, unique: true },
    status: { type: String, enum: APPLICATION_STATUSES, default: "new" },
    programme: { type: Schema.Types.ObjectId, ref: "Programme", required: true, index: true },
    intakeMonth: { type: Number, required: true },
    intakeYear: { type: Number, required: true },

    firstName: { type: String, required: true, trim: true },
    middleName: { type: String, trim: true },
    lastName: { type: String, required: true, trim: true },
    dateOfBirth: { type: String, required: true },
    idType: { type: String, enum: ID_TYPES, required: true },
    idNumber: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true },
    email: { type: String, trim: true, lowercase: true },
    kcseGrade: { type: String, enum: KCSE_GRADES }, // empty if she has no KCSE
    otherQualification: { type: String, trim: true },
    contactName: { type: String, required: true, trim: true },
    contactPhone: { type: String, required: true, trim: true },
    sponsor: { type: String, trim: true },
    comment: { type: String, trim: true }, // hers
    consentAt: { type: Date, required: true },

    message: { type: String, trim: true }, // from the office, shown to her
    decidedAt: { type: Date },
    feePayment: { type: Schema.Types.ObjectId, ref: "Payment" }, // the application fee, once paid
    trainee: { type: Schema.Types.ObjectId, ref: "Trainee" }, // once admitted
  },
  { timestamps: true },
);
applicationSchema.index({ status: 1, createdAt: -1 });
applicationSchema.index({ idNumber: 1 });
applicationSchema.index({ phone: 1 });

export type ApplicationDoc = HydratedDocument<InferSchemaType<typeof applicationSchema>>;
export const Application = model("Application", applicationSchema);

export const nextApplicationNumber = async () => `APP-${await nextNumber("application")}`;

// "Jane Kamau (APP-00012)", for messages and the audit log.
export const applicationLabel = (a: { firstName: string; lastName: string; number: string }) => `${a.firstName} ${a.lastName} (${a.number})`;
