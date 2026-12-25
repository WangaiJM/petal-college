// Reads settings from the .env file and stops the server early if any are missing.
import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
  PORT: z.coerce.number().default(5100),
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  MONGODB_URI: z.string().min(1, "MONGODB_URI is required"),
  JWT_SECRET: z.string().min(32, "JWT_SECRET must be at least 32 characters"),
  FRONTEND_URL: z.string().default("http://localhost:5400"),

  // Email. Leave SMTP_HOST empty in development: emails are then printed in the
  // terminal and saved in the email log instead of being sent.
  SMTP_HOST: z.string().default(""),
  SMTP_PORT: z.coerce.number().default(465),
  SMTP_SECURE: z.enum(["true", "false"]).default("true"),
  SMTP_USER: z.string().default(""),
  SMTP_PASS: z.string().default(""),
  MAIL_FROM: z.string().default("Petal Ladies VTC <noreply@petalladiesvtc.ac.ke>"),
  // Where contact form messages are sent
  COLLEGE_OFFICE_EMAIL: z.string().default("petalvtc@gmail.com"),
  // Where "Reply" goes on college emails (the noreply mailbox isn't read by people). Empty = COLLEGE_OFFICE_EMAIL.
  MAIL_REPLY_TO: z.string().default(""),
  // The hosting's limit on emails sent per hour. Larger mailings wait in the queue and go out over several hours.
  MAIL_MAX_PER_HOUR: z.coerce.number().int().min(1).default(50),
  // Where the Email Log's "Send test email" goes. Empty = the address of the admin who presses it.
  MAIL_TEST_TO: z.string().default(""),

  // Bounce check: reads the sending mailbox over IMAP for "could not deliver" reports.
  // Leave IMAP_HOST empty to turn it off. User and password default to the SMTP ones.
  IMAP_HOST: z.string().default(""),
  IMAP_PORT: z.coerce.number().default(993),
  IMAP_USER: z.string().default(""),
  IMAP_PASS: z.string().default(""),
});

const result = envSchema.safeParse(process.env);

if (!result.success) {
  console.error("Invalid environment settings in .env:");
  for (const issue of result.error.issues) {
    console.error(`  ${issue.path.join(".")}: ${issue.message}`);
  }
  process.exit(1);
}

export const env = result.data;
export const isProduction = env.NODE_ENV === "production";
