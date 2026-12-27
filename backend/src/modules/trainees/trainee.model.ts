import { Schema, model, type HydratedDocument, type InferSchemaType, type Types } from "mongoose";
import { cohortName } from "../cohorts/cohort.model.js";

// deferred: away for a while, still a trainee. completed and withdrawn: has left the college.
export const TRAINEE_STATUSES = ["active", "deferred", "completed", "withdrawn"] as const;
export type TraineeStatus = (typeof TRAINEE_STATUSES)[number];

// A trainee who has left can't use the portal.
export const hasLeft = (status: string) => status === "completed" || status === "withdrawn";

export const ID_TYPES = ["national-id", "birth-certificate", "passport"] as const;

export const DISABILITY = ["yes", "no"] as const;

export const KCSE_GRADES = ["A", "A-", "B+", "B", "B-", "C+", "C", "C-", "D+", "D", "D-", "E"] as const;

// The college's record of a trainee. Her login (if any) is a separate User, linked through `user`,
// so a record can exist without one. Dates are kept as YYYY-MM-DD.
const traineeSchema = new Schema(
  {
    admissionNo: { type: String, required: true, trim: true, uppercase: true, unique: true },
    firstName: { type: String, required: true, trim: true },
    middleName: { type: String, trim: true },
    lastName: { type: String, required: true, trim: true },
    dateOfBirth: { type: String },
    idType: { type: String, enum: ID_TYPES },
    idNumber: { type: String, trim: true },
    kcseGrade: { type: String, enum: KCSE_GRADES },
    // The government's annual return counts trainees with a disability. Empty means not asked yet.
    disability: { type: String, enum: DISABILITY },
    phone: { type: String, trim: true },
    email: { type: String, trim: true, lowercase: true },

    cohort: { type: Schema.Types.ObjectId, ref: "Cohort", index: true },
    admissionDate: { type: String },
    cdaccRegNo: { type: String, trim: true, uppercase: true },
    status: { type: String, enum: TRAINEE_STATUSES, default: "active" },
    completedOn: { type: String }, // only while her status is completed
    leftOn: { type: String }, // only while it is withdrawn
    statusNote: { type: String, trim: true }, // e.g. why she deferred and when she is due back

    // Who to call in an emergency, and who pays if not her or her family.
    contactName: { type: String, trim: true },
    contactPhone: { type: String, trim: true },
    sponsor: { type: String, trim: true },
    // The share of her fees a bursary or sponsor covers. Seen and set only on her fees page.
    aidPercent: { type: Number, min: 0, max: 100 },
    aidName: { type: String, trim: true },

    user: { type: Schema.Types.ObjectId, ref: "User" },
    guardians: { type: [{ type: Schema.Types.ObjectId, ref: "User" }], default: [] }, // optional guardian logins
    photo: { type: Schema.Types.ObjectId, ref: "TraineePhoto" },
    application: { type: Schema.Types.ObjectId, ref: "Application" }, // the online one she came from
  },
  { timestamps: true },
);
traineeSchema.index({ user: 1 });
traineeSchema.index({ guardians: 1 });

export type TraineeDoc = HydratedDocument<InferSchemaType<typeof traineeSchema>>;
export const Trainee = model("Trainee", traineeSchema);

// A trainee record after .populate(traineePopulate).lean(), written by hand because Mongoose's own
// types are heavy.
export type TraineeRecord = {
  _id: Types.ObjectId;
  admissionNo: string;
  firstName: string;
  middleName?: string;
  lastName: string;
  dateOfBirth?: string;
  idType?: string;
  idNumber?: string;
  kcseGrade?: string;
  disability?: string;
  phone?: string;
  email?: string;
  cohort?: {
    _id: Types.ObjectId;
    programme: { name: string; code: string } | null;
    intakeMonth: number;
    intakeYear: number;
    group?: string;
    currentModule: number;
    yearOfStudy: number;
  } | null;
  admissionDate?: string;
  cdaccRegNo?: string;
  status: TraineeStatus;
  completedOn?: string;
  leftOn?: string;
  statusNote?: string;
  contactName?: string;
  contactPhone?: string;
  sponsor?: string;
  user?: { _id: Types.ObjectId; email?: string; isActive: boolean; lastLoginAt?: Date } | null;
  guardians: { _id: Types.ObjectId; firstName: string; lastName: string; email?: string; phone?: string }[];
  photo?: Types.ObjectId;
  application?: Types.ObjectId;
};

export const traineePopulate = [
  { path: "cohort", populate: { path: "programme", select: "name code" } },
  { path: "user", select: "email isActive lastLoginAt" },
  { path: "guardians", select: "firstName lastName email phone" },
];

// What each viewer gets. Only admins and the trainee herself see her ID number and whether
// she has a disability, and only admins see the note on her status.
export function traineeView(t: TraineeRecord, viewer: "admin" | "self" | "other") {
  const seesId = viewer !== "other";
  return {
    id: String(t._id),
    admissionNo: t.admissionNo,
    firstName: t.firstName,
    middleName: t.middleName,
    lastName: t.lastName,
    dateOfBirth: t.dateOfBirth,
    idType: seesId ? t.idType : undefined,
    idNumber: seesId ? t.idNumber : undefined,
    kcseGrade: t.kcseGrade,
    disability: seesId ? t.disability : undefined,
    phone: t.phone,
    email: t.email,
    cohortId: t.cohort ? String(t.cohort._id) : undefined,
    cohortName: t.cohort ? cohortName(t.cohort, t.cohort.programme?.code ?? "") : undefined,
    programmeName: t.cohort?.programme?.name,
    currentModule: t.cohort?.currentModule,
    yearOfStudy: t.cohort?.yearOfStudy,
    admissionDate: t.admissionDate,
    cdaccRegNo: t.cdaccRegNo,
    status: t.status,
    completedOn: t.completedOn,
    leftOn: t.leftOn,
    statusNote: viewer === "admin" ? t.statusNote : undefined,
    contactName: t.contactName,
    contactPhone: t.contactPhone,
    sponsor: t.sponsor,
    login: t.user && viewer !== "other" ? { id: String(t.user._id), email: t.user.email, isActive: t.user.isActive, lastLoginAt: t.user.lastLoginAt } : undefined,
    guardians: t.guardians.map((g) => ({
      id: String(g._id),
      firstName: g.firstName,
      lastName: g.lastName,
      email: g.email,
      phone: g.phone,
    })),
    photo: t.photo ? String(t.photo) : undefined,
    applicationId: viewer === "admin" && t.application ? String(t.application) : undefined,
  };
}

// "Jane Kamau (PLV/001)", for messages and the audit log.
export function traineeLabel(t: { firstName: string; lastName: string; admissionNo: string }) {
  return `${t.firstName} ${t.lastName} (${t.admissionNo})`;
}

// Takes a guardian off every trainee, when their account is deleted or stops being a guardian's.
export async function removeGuardian(userId: unknown) {
  await Trainee.updateMany({ guardians: userId } as Record<string, unknown>, { $pull: { guardians: userId } } as Record<string, unknown>);
}
