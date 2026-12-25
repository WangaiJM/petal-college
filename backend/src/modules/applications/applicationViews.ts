// What an applicant and the office see of an application.
import { Cohort, cohortName } from "../cohorts/cohort.model.js";
import { FeeStructure } from "../fees/feeStructure.model.js";
import { Payment, methodNames, type PaymentRecord } from "../fees/payment.model.js";
import { paymentViews } from "../fees/statement.js";
import { Programme } from "../programmes/programme.model.js";
import { Trainee } from "../trainees/trainee.model.js";
import type { UserDoc } from "../users/user.model.js";
import { Application, applicationLabel, isOpen, type ApplicationDoc } from "./application.model.js";
import { documentsOf } from "./document.model.js";
import { intakeName, numberAfter, termOfIntake } from "./intakes.js";
import { letterPdf } from "./letterPdf.js";
import { loadSettings } from "./settings.model.js";

export const applicantName = (a: { firstName: string; middleName?: string | null; lastName: string }) => [a.firstName, a.middleName, a.lastName].filter(Boolean).join(" ");
export const intakeOf = (a: { intakeMonth: number; intakeYear: number }) => intakeName({ month: a.intakeMonth, year: a.intakeYear });

const feeOf = async (a: ApplicationDoc) => (a.feePayment ? ((await Payment.findById(a.feePayment).lean()) as unknown as PaymentRecord | null) : null);

// Her own page. No ID number: the link may be forwarded or opened on a shared phone.
export async function applicantView(a: ApplicationDoc) {
  const [programme, trainee, documents, settings, fee] = await Promise.all([
    Programme.findById(a.programme).select("name"),
    a.trainee ? Trainee.findById(a.trainee).select("admissionNo admissionDate") : null,
    documentsOf(a._id),
    loadSettings(),
    feeOf(a),
  ]);
  return {
    number: a.number,
    name: applicantName(a),
    programme: programme?.name ?? "",
    intake: intakeOf(a),
    sentAt: a.get("createdAt") as Date,
    status: a.status,
    canUpload: isOpen(a.status),
    message: a.message,
    documents,
    feeAmount: settings.feeAmount,
    howToPay: settings.howToPay,
    fee: fee ? { receiptNo: fee.receiptNo, amount: fee.amount, date: fee.date } : undefined,
    admissionNo: trainee?.admissionNo,
    reportOn: trainee?.admissionDate,
    hasEmail: Boolean(a.email),
  };
}

// For the list, and for the bursar, who only takes the fee.
export function rowView(a: ApplicationDoc, programmes: Map<string, string>) {
  return {
    id: a.id as string,
    number: a.number,
    name: applicantName(a),
    phone: a.phone,
    programmeId: String(a.programme),
    programme: programmes.get(String(a.programme)) ?? "",
    intake: intakeOf(a),
    status: a.status,
    feePaid: Boolean(a.feePayment),
    sentAt: a.get("createdAt") as Date,
  };
}

// Others who gave the same ID number or phone. Sisters may share a phone, so it is only a hint.
async function lookalikes(a: ApplicationDoc) {
  const same = { $or: [{ idNumber: a.idNumber }, { phone: a.phone }] };
  const [applications, trainees] = await Promise.all([
    Application.find({ ...same, _id: { $ne: a._id } }).limit(5),
    Trainee.find({ ...same, _id: { $ne: a.trainee ?? null } } as Record<string, unknown>).limit(5),
  ]);
  return {
    applications: applications.map((x) => ({ id: x.id as string, label: applicationLabel(x) })),
    trainees: trainees.map((t) => ({ id: t.id as string, label: `${t.firstName} ${t.lastName} (${t.admissionNo})` })),
  };
}

// The number after the newest trainee's, if that one is free.
async function suggestedNumber() {
  const newest = await Trainee.findOne().sort({ createdAt: -1, _id: -1 }).select("admissionNo");
  const next = newest && numberAfter(newest.admissionNo);
  return next && !(await Trainee.exists({ admissionNo: next })) ? next : undefined;
}

export async function officeView(a: ApplicationDoc, viewer: UserDoc) {
  const [programme, fee, settings] = await Promise.all([Programme.findById(a.programme).select("name"), feeOf(a), loadSettings()]);
  const basic = {
    ...rowView(a, new Map([[String(a.programme), programme?.name ?? ""]])),
    feeAmount: settings.feeAmount,
    hasEmail: Boolean(a.email),
    fee: fee ? { ...(await paymentViews([fee], viewer))[0], methodName: methodNames[fee.method] } : undefined,
  };
  if (viewer.role !== "admin") return basic;

  const open = isOpen(a.status);
  const [documents, similar, trainee, cohorts, admissionNo] = await Promise.all([
    documentsOf(a._id),
    lookalikes(a),
    a.trainee ? Trainee.findById(a.trainee) : null,
    open ? Cohort.find({ programme: a.programme, isActive: true }).sort({ intakeYear: -1, intakeMonth: -1 }).populate<{ programme: { code: string } }>("programme", "code") : [],
    open ? suggestedNumber() : undefined,
  ]);
  return {
    ...basic,
    details: {
      dateOfBirth: a.dateOfBirth,
      idType: a.idType,
      idNumber: a.idNumber,
      email: a.email,
      kcseGrade: a.kcseGrade,
      otherQualification: a.otherQualification,
      contactName: a.contactName,
      contactPhone: a.contactPhone,
      sponsor: a.sponsor,
      comment: a.comment,
    },
    message: a.message,
    decidedAt: a.decidedAt,
    documents,
    similar,
    trainee: trainee ? { id: trainee.id as string, admissionNo: trainee.admissionNo } : undefined,
    // For admitting her: where she could go, the cohort of her intake first in line.
    cohorts: cohorts.map((c) => ({ id: c.id as string, name: cohortName(c, c.programme?.code ?? ""), isHers: c.intakeMonth === a.intakeMonth && c.intakeYear === a.intakeYear })),
    suggestedNumber: admissionNo,
  };
}

export async function admissionLetter(a: ApplicationDoc) {
  const trainee = a.trainee ? await Trainee.findById(a.trainee) : null;
  if (!trainee) return null;
  const cohort = trainee.cohort ? await Cohort.findById(trainee.cohort) : null;
  // The cohort she was put in decides the course, the intake and the fees; it may not be the one she asked for.
  const programme = await Programme.findById(cohort?.programme ?? a.programme);
  const month = cohort?.intakeMonth ?? a.intakeMonth;
  const year = cohort?.intakeYear ?? a.intakeYear;
  const term = termOfIntake(month);
  const [fees, settings] = await Promise.all([FeeStructure.findOne({ programme: programme?._id, year, term, yearOfStudy: 1 }).lean(), loadSettings()]);
  return letterPdf({
    number: a.number,
    name: applicantName(trainee),
    admissionNo: trainee.admissionNo,
    programme: programme?.name ?? "",
    intake: intakeName({ month, year }),
    cohort: cohort ? cohortName(cohort, programme?.code ?? "") : undefined,
    reportOn: trainee.admissionDate ?? undefined,
    text: settings.letterText,
    term: `Term ${term} ${year}`,
    fees: (fees?.items ?? []).map((i) => ({ name: i.name, amount: i.amount })),
  });
}
