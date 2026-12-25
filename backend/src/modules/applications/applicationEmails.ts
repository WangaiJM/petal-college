// Emails about applications. An email address is optional, so each of these may have nobody to go to:
// her private page shows the same news.
import { env } from "../../config/env.js";
import { sendEmail } from "../../services/mailer.js";
import type { EmailContent } from "../../services/emailTemplate.js";
import type { ApplicationDoc } from "./application.model.js";

// After the # so that the key is never sent to a web server or written in its logs.
const pagePath = (key: string) => `/application#${key}`;

// Returns whether there was an address to send it to.
export async function emailApplicant(a: ApplicationDoc, subject: string, paragraphs: EmailContent["paragraphs"]) {
  if (!a.email) return false;
  return sendEmail({
    to: a.email,
    category: "application",
    subject: `${subject} (${a.number})`,
    content: { greeting: `Dear ${a.firstName},`, paragraphs, button: { label: "Open your application", path: pagePath(a.key) } },
  });
}

export function emailOffice(a: ApplicationDoc, programme: string, intake: string) {
  return sendEmail({
    to: env.COLLEGE_OFFICE_EMAIL,
    category: "application-office",
    subject: `New application ${a.number}: ${programme}`,
    content: {
      paragraphs: [
        "Someone has applied on the website.",
        [
          ["Name", `${a.firstName} ${a.lastName}`],
          ["Course", programme],
          ["Intake", intake],
          ["Phone", a.phone],
        ],
      ],
      button: { label: "Open the application", path: `/portal/applications/${a.id}` },
    },
  });
}
