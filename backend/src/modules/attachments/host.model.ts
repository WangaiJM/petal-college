import { Schema, model } from "mongoose";

// An organisation that takes trainees for industrial attachment, e.g. a salon or a hotel.
const hostSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    town: { type: String, required: true, trim: true },
    contactName: { type: String, trim: true },
    phone: { type: String, trim: true },
    email: { type: String, trim: true, lowercase: true },
    note: { type: String, trim: true }, // for the office only
  },
  { timestamps: true },
);

export const Host = model("Host", hostSchema);

type HostLike = { _id: unknown; name: string; town: string; contactName?: string | null; phone?: string | null; email?: string | null; note?: string | null };

export const hostView = (h: HostLike) => ({ id: String(h._id), name: h.name, town: h.town, contactName: h.contactName, phone: h.phone, email: h.email });
