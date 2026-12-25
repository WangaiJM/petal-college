// Shapes of the data the backend sends back.

export type Audience = "public" | "staff" | "trainee" | "guardian";

// A picture or PDF attached to an announcement (open it with announcementFileUrl()).
export type AnnouncementAttachment = {
  id: string;
  name: string;
  mimeType: string;
  size: number;
};

export type Announcement = {
  id: string;
  title: string;
  body: string; // with simple formatting marks: show it with <FormattedText>
  attachments: AnnouncementAttachment[];
  audience: Audience[];
  pinned: boolean;
  publishAt: string;
  expiresAt?: string;
  authorId: string;
  authorName?: string;
  emailedCount: number;
  emailedAt?: string;
  createdAt: string;
  // Only on the manage list, for announcements that were emailed: how far the mailing has got.
  emailProgress?: { waiting: number; sent: number; failed: number; bounced: number };
};

export type ContactMessage = {
  _id: string;
  name: string;
  phone?: string;
  email: string;
  subject: string;
  message: string;
  isRead: boolean;
  createdAt: string;
};

export type EmailStatus = "queued" | "sending" | "sent" | "failed" | "bounced" | "logged";

export type EmailLogEntry = {
  _id: string;
  to: string;
  subject: string;
  category: string;
  status: EmailStatus;
  error?: string;
  replyTo?: string;
  batch?: string; // set when the email is part of a bulk mailing
  attempts?: number;
  nextAttemptAt?: string;
  sentAt?: string;
  bouncedAt?: string;
  createdAt: string;
  updatedAt?: string;
  // Only when one email is opened
  text?: string;
  html?: string;
};

export type BounceCheckInfo = { enabled: boolean; lastRunAt?: string; lastError?: string; lastFound?: number };

// One row of the Email Log list: a single email, or a whole bulk mailing.
export type EmailMailingRow = {
  kind: "mailing";
  key: string;
  batch: string;
  lastAt: string;
  subject: string;
  category: string;
  matching: number; // emails in it that match the filters
  total: number; // all its emails
  counts: Partial<Record<EmailStatus, number>>;
};
export type EmailLogRow = (EmailLogEntry & { kind: "email"; key: string; lastAt: string }) | EmailMailingRow;

export type EmailLogSummary = {
  mode: "live" | "development";
  waiting: number;
  sentLastHour: number;
  maxPerHour: number;
  failedWeek: number;
  bouncedWeek: number;
  statusCounts: Partial<Record<EmailStatus, number>>;
  bounceCheck: BounceCheckInfo;
};

export type Department = { id: string; name: string; programmeCount: number };

export type ProgrammeType = "cdacc" | "short";
export type Programme = {
  id: string;
  name: string;
  code: string;
  departmentId: string;
  departmentName: string;
  type: ProgrammeType;
  level?: number; // only for CDACC programmes
  durationMonths?: number;
  modules: string[]; // names in order; a blank one is just "Module 1"
  isActive: boolean;
};
// In the list of programmes
export type ProgrammeRow = Programme & { unitCount: number; cohortCount: number };

export type UnitKind = "basic" | "common" | "core";
export type Unit = { id: string; code: string; name: string; kind: UnitKind; moduleNumber: number; hours?: number };

export type UnitImportResult = {
  dryRun: boolean;
  rows: { line: number; programmeCode: string; code: string; name: string; action: "create" | "skip" | "error"; messages: string[] }[];
  summary: { create: number; skip: number; error: number };
};

export type Cohort = {
  id: string;
  name: string; // e.g. "ICT6 Jan 2027 A"
  programmeId: string;
  programmeName: string;
  modules: string[]; // the programme's
  intakeMonth: number;
  intakeYear: number;
  group: string; // "" when the intake has only one
  currentModule: number;
  yearOfStudy: number;
  coordinatorId?: string;
  coordinatorName?: string;
  isActive: boolean;
  traineeCount: number; // active ones
};

export type Trainer = { id: string; name: string; position?: string };
export type CohortUnit = Unit & { trainerId?: string; trainerName?: string };

// One unit the logged-in trainer teaches.
export type MyUnit = {
  id: string;
  cohortId: string;
  cohortName: string;
  programmeName: string;
  currentModule: number;
  unit: Unit;
};

export type TraineeStatus = "active" | "deferred" | "completed" | "withdrawn";
export type IdType = "national-id" | "birth-certificate" | "passport";
export type Guardian = { id: string; firstName: string; lastName: string; email?: string; phone?: string };
export type Trainee = {
  id: string;
  admissionNo: string;
  firstName: string;
  middleName?: string;
  lastName: string;
  dateOfBirth?: string; // dates are YYYY-MM-DD
  idType?: IdType; // the ID is only sent to admins and the trainee herself
  idNumber?: string;
  kcseGrade?: string;
  phone?: string;
  email?: string;
  cohortId?: string;
  cohortName?: string;
  programmeName?: string;
  currentModule?: number;
  yearOfStudy?: number;
  admissionDate?: string;
  cdaccRegNo?: string;
  status: TraineeStatus;
  statusNote?: string; // only sent to admins
  contactName?: string;
  contactPhone?: string;
  sponsor?: string;
  login?: { id: string; email?: string; isActive: boolean; lastLoginAt?: string }; // not sent to staff
  guardians: Guardian[];
  photo?: string; // its id: see traineePhotoUrl()
};

export type TraineeImportResult = {
  dryRun: boolean;
  rows: {
    line: number;
    admissionNo: string;
    name: string;
    cohort: string;
    action: "create" | "skip" | "error";
    messages: string[];
    password?: string; // her temporary password, sent only this once
  }[];
  summary: { create: number; skip: number; error: number };
};
