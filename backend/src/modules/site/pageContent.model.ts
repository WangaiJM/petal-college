import { Schema, model } from "mongoose";

// The website pages admins can edit. "site" holds what every page shares (header, footer, partners).
// Keep in step with siteContent/sitePages.ts in the frontend.
export const SITE_PAGES = ["site", "home", "about", "admissions", "programs", "gallery", "donate", "contacts"] as const;

// What an admin has changed on one page, e.g. { welcomeHeading: "...", courses: [...] }.
// Only changed fields are stored: the website fills in the rest from the original text in its code,
// so "restore original" is simply saving an empty object.
// `previous` is the content before the last save, so one save can be undone.
const pageContentSchema = new Schema(
  {
    page: { type: String, enum: SITE_PAGES, required: true, unique: true },
    content: { type: Schema.Types.Mixed, default: {} },
    previous: { type: Schema.Types.Mixed },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true, minimize: false },
);

export const PageContent = model("PageContent", pageContentSchema, "page_contents");
