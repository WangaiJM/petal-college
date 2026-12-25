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

