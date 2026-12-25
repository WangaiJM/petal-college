// Attachments as the pages show them: rows for the lists, and one in full.
import { cohortName } from "../cohorts/cohort.model.js";
import { personName } from "../assessment/markSheet.js";
import { User } from "../users/user.model.js";
import { Attachment, LogEntry, type LogRecord, type LogStatus } from "./attachment.model.js";
import { hostView } from "./host.model.js";
import { addDays, lastDay, stateOf, weeksDue, weeksOf, type Outcome } from "./placement.js";

type Visit = { _id: unknown; date: string; kind: "visit" | "call"; visitor: unknown; report?: string | null };
export type Result = { scores: { name: string; by: string; outOf: number; mark: number }[]; passMark: number; percent: number; outcome: Outcome; releasedAt: Date };

// An attachment after .populate(attachmentPopulate).lean(), written by hand because Mongoose's own
// types are heavy.
export type AttachmentRecord = {
  _id: unknown;
  trainee: { _id: unknown; firstName: string; middleName?: string; lastName: string; admissionNo: string; status: string } | null;
  cohort: { _id: unknown; intakeMonth: number; intakeYear: number; group?: string; programme: { name: string; code: string } | null } | null;
  host: Parameters<typeof hostView>[0] | null;
  startDate: string;
  endDate: string;
  work?: string;
  supervisorName?: string;
  supervisorPhone?: string;
  assessor?: unknown;
  stoppedOn?: string;
  stopReason?: string;
  visits: Visit[];
  marks: { criterion: string; mark: number }[];
  comment?: string;
  result?: Result;
  updatedAt: Date;
};

const attachmentPopulate = [
  { path: "trainee", select: "firstName middleName lastName admissionNo status" },
  { path: "cohort", populate: { path: "programme", select: "name code" } },
  { path: "host" },
];

export async function findAttachments(filter: Record<string, unknown>) {
  return (await Attachment.find(filter).sort({ startDate: -1, _id: -1 }).populate(attachmentPopulate).lean()) as unknown as AttachmentRecord[];
}

// Names of staff. The super admin and deleted accounts have none: other admins must not learn of
// the super admin.
export async function namesOf(ids: unknown[]) {
  const users = await User.find({ _id: { $in: ids }, isSuperAdmin: { $ne: true } } as Record<string, unknown>).select("firstName lastName").lean();
  return new Map(users.map((u) => [String(u._id), `${u.firstName} ${u.lastName}`]));
}

// A visit counts once its report is written.
const visitsMade = (visits: Visit[]) => visits.filter((v) => v.report).length;

function rowView(a: AttachmentRecord, log: { week: string; status: LogStatus }[], names: Map<string, string>, today: string) {
  const due = weeksDue(a, today);
  const written = new Set(log.map((e) => e.week));
  return {
    id: String(a._id),
    traineeId: String(a.trainee?._id),
    traineeName: a.trainee ? personName(a.trainee) : "",
    admissionNo: a.trainee?.admissionNo ?? "",
    cohortId: String(a.cohort?._id),
    cohortName: a.cohort ? cohortName(a.cohort, a.cohort.programme?.code ?? "") : "",
    hostName: a.host?.name ?? "",
    town: a.host?.town ?? "",
    startDate: a.startDate,
    endDate: lastDay(a),
    state: stateOf(a, today),
    assessorName: names.get(String(a.assessor)),
    visitsMade: visitsMade(a.visits),
    weeksDue: due.length,
    weeksMissing: due.filter((week) => !written.has(week)).length,
    weeksToCheck: log.filter((e) => e.status === "waiting").length,
    percent: a.result?.percent,
    outcome: a.result?.outcome,
  };
}
export type AttachmentRow = ReturnType<typeof rowView>;

export async function attachmentRows(filter: Record<string, unknown>, today: string) {
  const records = await findAttachments(filter);
  const [log, names] = await Promise.all([
    LogEntry.find({ attachment: { $in: records.map((a) => a._id) } } as Record<string, unknown>).select("attachment week status").lean(),
    namesOf(records.map((a) => a.assessor)),
  ]);
  const logOf = new Map<string, { week: string; status: LogStatus }[]>();
  for (const e of log) logOf.set(String(e.attachment), [...(logOf.get(String(e.attachment)) ?? []), e]);
  return records.map((a) => rowView(a, logOf.get(String(a._id)) ?? [], names, today));
}

// staff: everything. trainee: not the visit reports. guardian: no logbook, visits or comment either.
export type Viewer = "staff" | "trainee" | "guardian";

export async function fullView(a: AttachmentRecord, log: LogRecord[], viewer: Viewer, today: string) {
  const names = await namesOf([a.assessor, ...a.visits.map((v) => v.visitor), ...log.map((e) => e.checkedBy)]);
  const row = rowView(a, log, names, today);
  // Every week of the attachment, and any written before its dates were changed.
  const weeks = [...new Set([...weeksOf(a.startDate, lastDay(a)), ...log.map((e) => e.week)])].sort();
  const due = new Set(weeksDue(a, today));
  return {
    ...row,
    programmeName: a.cohort?.programme?.name ?? "",
    plannedEnd: a.endDate,
    host: a.host ? hostView(a.host) : undefined,
    work: a.work,
    supervisorName: a.supervisorName,
    supervisorPhone: a.supervisorPhone,
    assessorId: a.assessor ? String(a.assessor) : undefined,
    stoppedOn: a.stoppedOn,
    stopReason: a.stopReason,
    visits:
      viewer === "guardian"
        ? []
        : [...a.visits]
            .sort((x, y) => x.date.localeCompare(y.date))
            .map((v) => ({ id: String(v._id), date: v.date, kind: v.kind, visitorName: names.get(String(v.visitor)), report: viewer === "staff" ? v.report : undefined, made: Boolean(v.report) })),
    weeks:
      viewer === "guardian"
        ? []
        : weeks.map((week) => {
            const e = log.find((x) => x.week === week);
            return {
              week,
              until: addDays(week, 6),
              started: week <= today,
              due: due.has(week),
              entry: e && { days: e.days, work: e.work, learned: e.learned, status: e.status, comment: e.comment, checkedByName: names.get(String(e.checkedBy)), updatedAt: e.updatedAt },
            };
          }),
    result: a.result && {
      scores: a.result.scores.map(({ name, by, outOf, mark }) => ({ name, by, outOf, mark })),
      passMark: a.result.passMark,
      percent: a.result.percent,
      outcome: a.result.outcome,
      releasedAt: a.result.releasedAt,
      comment: viewer === "guardian" ? undefined : a.comment,
    },
  };
}
