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
  // On the website's Programs page
  onWebsite: boolean;
  description: string;
  picture: string; // "media:<id>" or empty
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
  verifierId?: string; // the internal verifier
  verifierName?: string;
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
  disability?: "yes" | "no"; // sent to those who get the ID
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
  completedOn?: string; // only while her status is completed
  leftOn?: string; // only while it is withdrawn
  statusNote?: string; // only sent to admins
  contactName?: string;
  contactPhone?: string;
  sponsor?: string;
  login?: { id: string; email?: string; isActive: boolean; lastLoginAt?: string }; // not sent to staff
  guardians: Guardian[];
  photo?: string; // its id: see traineePhotoUrl()
  applicationId?: string; // only sent to admins: the online application she came from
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

export type AssessmentType = "theory" | "practical" | "oral" | "project";
export type AssessmentItem = { id: string; name: string; type: AssessmentType; outOf: number; weight: number };
export type AssessmentRules = { passMark: number; minPractical: number; bands: { name: string; min: number }[] };

export type Outcome = "competent" | "not-yet-competent";
export type AssessmentResult = {
  outcome: Outcome;
  overall: number; // %
  practical?: number; // %, left out when the unit has no practical items
  grade?: string;
  reasons: string[]; // why she is not yet competent
  items: { name: string; type: AssessmentType; outOf: number; weight: number; score?: number; absent?: boolean }[];
};

// One trainee's line on a unit's mark sheet: her latest attempt.
export type MarkSheetRow = {
  traineeId: string;
  name: string;
  admissionNo: string;
  hasLeft: boolean;
  attemptId?: string; // left out while she has no marks
  number: number;
  marks: Record<string, { score?: number; absent?: boolean }>; // by assessment item id
  comment?: string;
  released: boolean;
  result: AssessmentResult | null; // null while marks are missing
  earlier: { number: number; result?: AssessmentResult }[];
};
export type MarkSheetData = {
  cohortId: string;
  cohortName: string;
  unit: Unit;
  items: AssessmentItem[];
  canEnter: boolean;
  rules: AssessmentRules;
  rulesConfirmed: boolean;
  rows: MarkSheetRow[];
};

export type MarksImportResult = {
  dryRun: boolean;
  rows: { line: number; admissionNo: string; name: string; action: "save" | "skip" | "error"; messages: string[] }[];
  unknownColumns: string[];
  summary: { save: number; skip: number; error: number };
};

export type WaitingUnit = { cohortId: string; cohortName: string; unitId: string; unitName: string; unitCode: string; ready: number; incomplete: number };

export type CompetencyCell = { outcome?: Outcome; overall?: number; grade?: string; number?: number; waiting: boolean };
export type CompetencyGridData = {
  cohortId: string;
  cohortName: string;
  modules: string[];
  currentModule: number;
  units: Unit[];
  trainees: { id: string; name: string; admissionNo: string; cells: Record<string, CompetencyCell> }[]; // by unit id
};

export type UnitResults = {
  unit: Unit;
  attempts: { id: string; number: number; releasedAt: string; comment?: string; result: AssessmentResult }[]; // released ones
  waiting: boolean; // has marks not released yet; only told to staff
};
export type TraineeReport = {
  traineeId: string;
  name: string;
  admissionNo: string;
  cohortName?: string;
  programmeName?: string;
  modules: string[];
  currentModule?: number; // left out when she has no cohort
  units: UnitResults[];
  otherUnits: UnitResults[]; // from a programme she has left
  competentCount: number;
};

// ---------- Portfolio of evidence ----------
export type EvidenceStatus = "waiting" | "accepted" | "returned";
export type VerificationStatus = "picked" | "agreed" | "action";
export type ChecklistItem = { id: string; name: string; note?: string; required: boolean };
export type EvidenceFile = {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  status: EvidenceStatus;
  comment?: string;
  uploadedAt: string;
  byTrainee: boolean;
  uploadedByName?: string; // left out when the account is gone or hidden
  decidedByName?: string;
};
export type EvidenceItem = ChecklistItem & { status: EvidenceStatus | "missing"; files: EvidenceFile[] };
export type EvidenceSummary = {
  needed: number; // required items
  accepted: number;
  waiting: number; // files to check
  missing: { name: string; status: EvidenceStatus | "missing" }[]; // required items not accepted yet
  complete: boolean;
};

export type MyPortfolioData = {
  uploadsOpen: boolean;
  portfolios: {
    traineeId: string;
    name: string;
    admissionNo: string;
    modules: string[];
    currentModule: number;
    units: { unit: Unit; items: EvidenceItem[]; summary: EvidenceSummary; locked: boolean; canUpload: boolean }[]; // guardians get no files
  }[];
};
export type TraineePortfolioData = {
  trainee: { id: string; name: string; admissionNo: string };
  unit: Unit;
  cohortId?: string;
  items: EvidenceItem[];
  summary: EvidenceSummary;
  locked?: string; // why nothing can be changed
  canUpload: boolean;
  canDecide: boolean;
  canVerify: boolean;
  ownWork: boolean; // the verifier trained or judged it
  canWithdraw: boolean;
  verification?: { status: VerificationStatus; comment?: string; checkedAt?: string; verifierName?: string };
};
type PortfolioTrainee = { id: string; name: string; admissionNo: string; hasLeft: boolean };
type PortfolioCell = EvidenceSummary & { verification?: VerificationStatus };
export type UnitPortfolioData = {
  cohortId: string;
  cohortName: string;
  unit: Unit;
  itemCount: number;
  canPick: boolean;
  samplePercent: number;
  trainees: (PortfolioTrainee & PortfolioCell)[];
};
export type CohortPortfolioData = {
  cohortId: string;
  cohortName: string;
  modules: string[];
  currentModule: number;
  units: (Unit & { itemCount: number })[];
  trainees: (PortfolioTrainee & { cells: Record<string, PortfolioCell> })[]; // by unit id
};
export type EvidenceTodo = {
  rows: { cohortId: string; cohortName: string; unitId: string; unitName: string; unitCode: string; waiting: number; action: number }[];
  verifying: { cohortId: string; cohortName: string; picked: number; action: number }[];
};

// ---------- CDACC registration and official results ----------
export type OfficialOutcome = "competent" | "not-yet-competent" | "absent";
export type SeriesInfo = { id: string; name: string; opens?: string; closes: string; starts?: string; ends?: string; note?: string };
export type SeriesListItem = SeriesInfo & { toRegister: number; awaiting: number; results: number };
export type SeriesEntry = {
  id: string;
  traineeId: string;
  name: string;
  admissionNo: string;
  cdaccRegNo?: string;
  withdrawn: boolean;
  cohortId: string;
  cohortName: string;
  unitName: string;
  unitCode: string;
  registeredOn?: string; // left out until she has been entered in CDACC's portal
  outcome?: OfficialOutcome;
  grade?: string;
  resultOn?: string;
};
export type SeriesData = { today: string; series: SeriesInfo; cohorts: { id: string; name: string }[]; rows: SeriesEntry[] };

export type RegistrationCell = {
  problems: string[]; // why she isn't ready in this unit
  blocked?: string; // why she can't be entered at all
  entry?: { seriesName: string; registeredOn?: string; outcome?: OfficialOutcome }; // her latest
};
export type CohortRegistrationData = {
  cohortId: string;
  cohortName: string;
  isCdacc: boolean;
  modules: string[];
  currentModule: number;
  units: Unit[];
  openSeries: SeriesInfo[]; // empty for staff, who can only look
  trainees: { id: string; name: string; admissionNo: string; status: string; missingDetails: string[]; cells: Record<string, RegistrationCell> }[]; // by unit id
};

export type OfficialEntry = { id: string; unit: Unit; seriesName: string; registeredOn?: string; outcome?: OfficialOutcome; grade?: string; resultOn?: string };
export type Certificate = {
  id: string;
  kind: "full" | "partial";
  course: string;
  number?: string;
  receivedOn: string;
  collectedOn?: string;
  collectedBy?: string; // left out when she came herself
  note?: string; // only sent to staff
};
export type CertificateListItem = Certificate & { traineeId: string; name: string; admissionNo: string; phone?: string };
export type OfficialRecord = { entries: OfficialEntry[]; certificates: Certificate[] };

// ---------- Progression and completion ----------
export type OutstandingUnit = {
  code: string;
  name: string;
  moduleNumber: number;
  assessed: boolean; // she has a released result, Not Yet Competent
  waiting: boolean; // has marks that are not released yet
};
export type ProgressionTrainee = {
  id: string;
  name: string;
  admissionNo: string;
  status: TraineeStatus;
  unitCount: number;
  outstanding: OutstandingUnit[];
  complete: boolean; // Competent in every unit
  attachmentDone: boolean; // has a Competent industrial attachment
};
// A cohort moved to its next module, or trainees marked as completed.
export type ProgressionStep = {
  id: string;
  kind: "module" | "completion";
  fromModule?: number;
  toModule?: number;
  fromYear?: number;
  toYear?: number;
  completedOn?: string;
  finishedCohort: boolean;
  entries: { traineeId: string; name: string; admissionNo: string; carried: string[] }[];
  at: string;
  byName?: string; // left out when the account is gone or hidden
  undoneAt?: string;
  undoneByName?: string;
  canUndo: boolean;
};
export type CohortProgressionData = {
  today: string;
  cohortId: string;
  cohortName: string;
  modules: string[];
  currentModule: number;
  yearOfStudy: number;
  isActive: boolean;
  trainees: ProgressionTrainee[];
  runs: ProgressionStep[];
};
export type ProgressionCohort = {
  id: string;
  name: string;
  programmeName: string;
  modules: string[];
  currentModule: number;
  yearOfStudy: number;
  active: number;
  behind: number; // trainees with outstanding units up to this module
  ready: number; // trainees who can be marked as completed
};
export type CompletedTrainee = {
  id: string;
  name: string;
  admissionNo: string;
  phone?: string;
  cohortName?: string;
  programmeName?: string;
  completedOn?: string;
  officialUnits: number; // units CDACC found her Competent in
  certificate?: "waiting" | "collected";
};

// ---------- Fees ----------
export type FeeItem = { name: string; amount: number }; // whole shillings
export type FeeStructure = { programmeId: string; yearOfStudy: number; term: number; items: FeeItem[]; total: number };
export type FeeTrainee = {
  id: string;
  name: string;
  admissionNo: string;
  status: TraineeStatus;
  cohortName?: string;
  programmeName?: string;
  aidPercent: number; // the share a bursary or sponsor covers
  aidName?: string;
};
export type FeeBalance = FeeTrainee & { phone?: string; billed: number; paid: number; balance: number }; // below zero is credit
export type BillingResult = {
  dryRun: boolean;
  rows: (FeeTrainee & { action: "create" | "skip" | "missing"; message?: string; total?: number })[];
  summary: { create: number; skip: number; missing: number; total: number; emails: number };
};
export type FeeInvoice = {
  id: string;
  year: number;
  term: number;
  yearOfStudy: number;
  items: FeeItem[];
  aidPercent: number;
  aidName?: string;
  aidAmount: number;
  total: number;
  date: string;
  // Only sent to those who manage fees
  note?: string;
  emailedAt?: string;
  canEmail?: boolean; // false for an hour after it was emailed
};
export type PaymentMethod = "cash" | "bank" | "cheque" | "other";
export type FeePayment = {
  id: string;
  receiptNo: string;
  amount: number;
  method: PaymentMethod;
  reference?: string;
  date: string;
  payer?: string; // if someone else paid
  // Only sent to those who manage fees
  note?: string;
  recordedByName?: string;
  cancelledAt?: string;
  cancelledByName?: string;
  cancelReason?: string;
};
// An application fee has applicationId instead of traineeId, and the application's number.
export type FeePaymentRow = FeePayment & { traineeId?: string; applicationId?: string; name: string; admissionNo: string };
export type FeeStatement = {
  trainee: FeeTrainee;
  invoices: FeeInvoice[];
  payments: FeePayment[];
  lines: { date: string; description: string; charge: number; payment: number; balance: number }[];
  totals: { billed: number; paid: number; balance: number };
};
export type ReminderPreview = {
  rows: (FeeTrainee & { balance: number; emails: number })[];
  last?: { at: string; trainees: number; emails: number; minBalance: number };
  canSendAt?: string; // left out when they can be sent now
};

// ---------- Applications ----------
export type ApplicationStatus = "new" | "asked" | "admitted" | "declined";
export type DocumentKind = "id" | "results" | "photo" | "other";
export type ApplicationDocument = { id: string; kind: DocumentKind; name: string; mimeType: string; size: number };
export type ApplicationFormData = {
  open: boolean;
  feeAmount: number; // 0 means there is none
  programmes: { id: string; name: string }[];
  intakes: { month: number; year: number; name: string }[];
};
// What an applicant sees on her own page.
export type MyApplicationData = {
  number: string;
  name: string;
  programme: string;
  intake: string;
  sentAt: string;
  status: ApplicationStatus;
  canUpload: boolean;
  message?: string;
  documents: ApplicationDocument[];
  feeAmount: number;
  howToPay: string;
  fee?: { receiptNo: string; amount: number; date: string };
  admissionNo?: string;
  reportOn?: string;
  hasEmail: boolean;
};
export type ApplicationRow = {
  id: string;
  number: string;
  name: string;
  phone: string;
  programmeId: string;
  programme: string;
  intake: string;
  status: ApplicationStatus;
  feePaid: boolean;
  sentAt: string;
};
export type ApplicationDetail = ApplicationRow & {
  feeAmount: number;
  hasEmail: boolean;
  fee?: FeePayment & { methodName: string };
  // Only sent to admins
  details?: {
    dateOfBirth: string;
    idType: IdType;
    idNumber: string;
    email?: string;
    kcseGrade?: string;
    otherQualification?: string;
    contactName: string;
    contactPhone: string;
    sponsor?: string;
    comment?: string;
  };
  message?: string;
  decidedAt?: string;
  documents?: ApplicationDocument[];
  similar?: { applications: { id: string; label: string }[]; trainees: { id: string; label: string }[] };
  trainee?: { id: string; admissionNo: string };
  cohorts?: { id: string; name: string; isHers: boolean }[];
  suggestedNumber?: string;
};

// ---------- Timetable ----------
export type Period = { id: string; name: string; start: string; end: string; isBreak: boolean };
export type Room = { id: string; name: string };
export type Lesson = {
  id: string;
  day: number; // Monday is 1
  periodId: string;
  cohortId: string;
  cohortName: string;
  unitId: string;
  unitName: string;
  unitCode: string;
  moduleNumber: number;
  trainerName?: string;
  roomId?: string;
  roomName?: string;
};
export type TimetableClash = { kind: "trainer" | "room"; name: string; when: string; lessons: string[] };
export type CohortTimetableData = {
  cohortId: string;
  cohortName: string;
  isActive: boolean;
  modules: string[];
  currentModule: number;
  periods: Period[];
  rooms: Room[];
  units: Unit[];
  lessons: Lesson[];
  clashes: TimetableClash[];
};
export type MyTimetables = { periods: Period[]; timetables: { title: string; ownLessons: boolean; lessons: Lesson[] }[] };

// ---------- Attendance ----------
export type AttendanceStatus = "present" | "late" | "absent" | "excused";
export type AttendanceTally = Record<AttendanceStatus, number> & { sessions: number; percent: number | null };
export type RegisterSummary = AttendanceTally & { id: string; takenByName?: string };
export type AttendanceDayData = {
  date: string;
  today: string;
  holiday?: string;
  sessions: {
    cohortId: string;
    cohortName: string;
    unitId: string;
    unitName: string;
    unitCode: string;
    start: string;
    end: string;
    roomName?: string;
    trainerName?: string;
    register?: RegisterSummary;
  }[];
  cohorts: { cohortId: string; cohortName: string; currentModule: number; units: { id: string; name: string; code: string; moduleNumber: number }[] }[];
};
export type RegisterData = {
  cohortId: string;
  cohortName: string;
  unit: Unit;
  date: string;
  start: string;
  end?: string; // left out until it is taken
  registerId?: string;
  takenByName?: string;
  takenAt?: string;
  canTake: boolean;
  trainees: { id: string; name: string; admissionNo: string; status?: AttendanceStatus; note: string; onAttachment: boolean }[];
};
export type CohortAttendanceData = {
  cohortId: string;
  cohortName: string;
  modules: string[];
  currentModule: number;
  minPercent: number;
  units: (Unit & { sessions: number })[];
  trainees: { id: string; name: string; admissionNo: string; inCohort: boolean; cells: Record<string, AttendanceTally> }[]; // by unit id
};
export type UnitAttendanceData = {
  cohortId: string;
  cohortName: string;
  unit: Unit;
  minPercent: number;
  canTake: boolean;
  registers: (RegisterSummary & { date: string; start: string; end: string })[];
  trainees: (AttendanceTally & { id: string; name: string; admissionNo: string })[];
};
export type TraineeAttendance = {
  traineeId: string;
  name: string;
  admissionNo: string;
  minPercent: number;
  overall: AttendanceTally;
  units: (AttendanceTally & { unit: Unit })[];
  notPresent: { id: string; date: string; start: string; end: string; unitName: string; status: AttendanceStatus; note?: string }[];
};

// ---------- Calendar ----------
export type EventCategory = "term" | "assessment" | "meeting" | "activity" | "holiday" | "other";
export type EventRepeat = "none" | "weekly" | "fortnightly" | "monthly" | "yearly";
// One date of an event. A repeating event is sent once for each date, always with the same id.
export type CalendarEvent = {
  id: string;
  title: string;
  description?: string;
  category: EventCategory;
  startDate: string; // YYYY-MM-DD
  endDate: string;
  startTime?: string; // left out when it lasts all day
  endTime?: string;
  location?: string;
  audience?: Audience[]; // only sent to staff
  authorName?: string;
  canEdit?: boolean;
  fromCdacc?: boolean; // from the assessment series, so it is changed there
  repeat?: EventRepeat; // left out when it doesn't repeat
  repeatUntil?: string;
  seriesStartDate?: string;
  seriesEndDate?: string;
};

// ---------- Industrial attachment ----------
export type AttachmentHost = { id: string; name: string; town: string; contactName?: string; phone?: string; email?: string; note?: string; attachmentCount?: number };
export type MarkedBy = "host" | "college";
export type AttachmentCriterion = { id: string; name: string; by: MarkedBy; outOf: number };
export type AttachmentSettingsData = { settings: { weeks: number; visits: number; passMark: number; criteria: AttachmentCriterion[] }; confirmed: boolean };
export type AttachmentState = "coming" | "on" | "to-assess" | "done" | "stopped";
export type LogStatus = "waiting" | "checked" | "returned";
export type AttachmentOutcome = "competent" | "not-yet-competent";
export type AttachmentRow = {
  id: string;
  traineeId: string;
  traineeName: string;
  admissionNo: string;
  cohortId: string;
  cohortName: string;
  hostName: string;
  town: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // the last day she was there, if it ended early
  state: AttachmentState;
  assessorName?: string;
  visitsMade: number;
  weeksDue: number;
  weeksMissing: number;
  weeksToCheck: number;
  percent?: number; // once released
  outcome?: AttachmentOutcome;
};
export type LogbookEntry = { days: number; work: string; learned?: string; status: LogStatus; comment?: string; checkedByName?: string; updatedAt: string };
export type LogbookWeek = { week: string; until: string; started: boolean; due: boolean; entry?: LogbookEntry };
export type AttachmentVisit = { id: string; date: string; kind: "visit" | "call"; visitorName?: string; report?: string; made: boolean };
export type AttachmentResultData = {
  scores: { name: string; by: MarkedBy; outOf: number; mark: number }[];
  passMark: number;
  percent: number;
  outcome: AttachmentOutcome;
  releasedAt: string;
  comment?: string;
};
export type Attachment = AttachmentRow & {
  programmeName: string;
  plannedEnd: string;
  host?: AttachmentHost;
  work?: string;
  supervisorName?: string;
  supervisorPhone?: string;
  assessorId?: string;
  stoppedOn?: string;
  stopReason?: string;
  visits: AttachmentVisit[]; // empty for guardians, as the weeks
  weeks: LogbookWeek[];
  result?: AttachmentResultData;
};
export type AttachmentPageData = {
  attachment: Attachment;
  today: string;
  visitsNeeded: number;
  passMark: number;
  confirmed: boolean; // whether an admin has saved the settings
  criteria: (AttachmentCriterion & { mark?: number })[];
  comment: string;
  canManage: boolean;
  canAssess: boolean;
  canRelease: boolean;
};
export type CohortAttachmentsData = {
  cohortId: string;
  cohortName: string;
  canManage: boolean;
  weeks: number;
  visitsNeeded: number;
  trainees: { id: string; name: string; admissionNo: string; status: TraineeStatus; attachments: AttachmentRow[] }[];
};
export type MyAttachments = { id: string; name: string; admissionNo: string; attachments: Attachment[] }[];

// ---------- Dashboard ----------

// Amounts are whole shillings. months are the last six, "2027-01".
export type DashboardFees = {
  billed: number;
  paid: number;
  owed: number;
  credit: number;
  owing: number; // trainees with something to pay
  months: { month: string; amount: number; payments: number }[];
};

// newApplications and fees are null for staff who can't open them.
export type DashboardStats = {
  trainees: number;
  cohorts: number;
  programmes: number;
  newApplications: number | null;
  byProgramme: { name: string; count: number }[];
  fees: DashboardFees | null;
};

// ---------- Website ----------

// A picture or PDF uploaded for the website
export type MediaFile = {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  createdAt: string;
  uploadedByName?: string;
  usedOn: string[]; // website page ids, e.g. "home", and the names of programmes
};

export type SitePageStatus = {
  page: string;
  changedFields: number;
  canUndo: boolean;
  updatedAt?: string;
  updatedByName?: string;
};

export type GalleryAlbum = {
  id: string;
  title: string;
  description: string;
  date: string; // "YYYY-MM-DD"
  published: boolean;
  photoCount: number;
  coverId?: string; // the chosen cover, or the first photo
};

export type GalleryPhoto = { id: string; caption: string; width: number; height: number; size: number };

// A course on the website's Programs page
export type PublicCourse = {
  id: string;
  name: string;
  level?: number;
  duration?: string; // "2 years"
  description: string;
  picture: string;
  fees?: { title: string; lines: { name: string; amount: number }[]; total?: number };
};

// ---------- Reports ----------

export type ReportTableData = {
  id: string;
  title: string;
  note?: string;
  first: string; // heading of the column of labels
  columns: string[];
  rows: { label: string; small?: string; cells: (string | number)[] }[];
  total?: (string | number)[];
};

export type YearReport = { year: number; asOf: string; years: number[]; tables: ReportTableData[] };

export type AnnualReturnData = YearReport & {
  gaps: { text: string; people: { id: string; name: string }[] }[]; // trainees whose records need putting right
  staffGaps: number;
};

export type StaffDetail = {
  id: string;
  name: string;
  position: string;
  trains: boolean; // has a unit to train
  gender: "" | "female" | "male";
  qualification: string;
  disability: "" | "yes" | "no";
};

// ---------- The college's own certificates ----------

export type CollegeCertificate = {
  id: string;
  number: string; // "PLV-C-00012"
  traineeId: string;
  name: string; // as printed on it
  admissionNo: string;
  course: string;
  completedOn: string;
  issuedOn: string;
  collectedOn?: string;
  collectedBy?: string;
  cancelled: boolean;
  cancelReason?: string;
};

export type CollegeCertificatesData = {
  today: string;
  ready: { traineeId: string; name: string; admissionNo: string; course: string; completedOn?: string }[];
  issued: CollegeCertificate[];
};

// ---------- Graduates ----------

export type GraduateSituation = "employed" | "self-employed" | "studying" | "looking" | "not-looking" | "not-reached";

export type FollowUp = {
  id: string;
  date: string;
  situation: GraduateSituation;
  place?: string; // where she works or studies
  work?: string;
  related?: "yes" | "no"; // does it use what she learned here?
  note?: string;
  recordedByName?: string;
};

export type Graduate = {
  id: string; // her trainee record's
  name: string;
  admissionNo: string;
  phone?: string;
  email?: string;
  programmeName?: string;
  cohortName?: string;
  completedOn?: string;
  latest?: FollowUp; // the last time she was reached
  lastTry?: string;
  due: boolean; // time to ask her again
};

export type GraduateData = { today: string; canManage: boolean; graduate: Graduate; entries: FollowUp[] };

// ---------- Store ----------

export type StoreItem = {
  id: string;
  name: string;
  kind: "tool" | "material"; // lent and brought back, or used up
  unit: string; // "pieces", "kg"
  place?: string;
  minimum: number;
  note?: string;
  isActive: boolean;
  inStore: number;
  out: number; // tools only
  low: boolean; // below the minimum
};

export type StoreMove = {
  id: string;
  kind: "received" | "issued" | "returned" | "lost" | "count";
  quantity: number; // below 0 only for a count
  date: string;
  issueId?: string; // returned and lost: which issue
  person?: string;
  cohortName?: string;
  dueOn?: string;
  supplier?: string;
  cost?: number;
  reference?: string;
  note?: string;
  recordedByName?: string;
  cancelled: boolean;
  cancelReason?: string;
  stillOut: number; // issued only
};

// out: the tools that are lent, only for those who manage the store
export type StoreData = {
  canManage: boolean;
  items: StoreItem[];
  out: { id: string; itemId: string; itemName: string; unit: string; quantity: number; person?: string; cohortName?: string; date: string; dueOn?: string; late: boolean }[];
};
export type StoreItemData = { today: string; item: StoreItem; moves: StoreMove[] };
