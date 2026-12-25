import { Schema, model } from "mongoose";

// A message sent through the website's Contacts page.
const contactMessageSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    phone: { type: String, trim: true }, // optional
    email: { type: String, required: true, trim: true, lowercase: true },
    subject: { type: String, required: true, trim: true },
    message: { type: String, required: true, trim: true },
    isRead: { type: Boolean, default: false },
  },
  { timestamps: true },
);

export const ContactMessage = model("ContactMessage", contactMessageSchema);
