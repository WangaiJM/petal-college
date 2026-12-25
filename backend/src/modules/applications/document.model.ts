// The documents an applicant sends: copies of her ID and certificates, and a photo.
import type { Request } from "express";
import { Schema, Types, model } from "mongoose";
import { ApiError } from "../../utils/ApiError.js";
import { looksLike } from "../../utils/fileTypes.js";
import { loadSettings } from "./settings.model.js";

// Keep the kinds and limits in step with applicationOptions.ts in the frontend.
export const DOCUMENT_KINDS = ["id", "results", "photo", "other"] as const;
export type DocumentKind = (typeof DOCUMENT_KINDS)[number];
export const DOCUMENT_TYPES = ["image/jpeg", "image/png", "image/webp", "application/pdf"];
const MAX_PHOTO_BYTES = 2 * 1024 * 1024;
export const MAX_PDF_BYTES = 5 * 1024 * 1024;
const MAX_FILES_PER_KIND = 3;

const documentSchema = new Schema(
  {
    application: { type: Schema.Types.ObjectId, ref: "Application", required: true, index: true },
    kind: { type: String, enum: DOCUMENT_KINDS, required: true },
    name: { type: String, required: true, trim: true },
    mimeType: { type: String, enum: DOCUMENT_TYPES, required: true },
    size: { type: Number, required: true },
  },
  { timestamps: true },
);
export const ApplicationDocument = model("ApplicationDocument", documentSchema);

// The file itself, under the same id. Kept apart so that lists don't read every file from the disk.
export const ApplicationFile = model("ApplicationFile", new Schema({ data: { type: Buffer, required: true } }));

export async function documentsOf(applicationId: unknown) {
  const documents = await ApplicationDocument.find({ application: applicationId } as Record<string, unknown>).sort({ createdAt: 1 }).lean();
  return documents.map((d) => ({ id: String(d._id), kind: d.kind as DocumentKind, name: d.name, mimeType: d.mimeType, size: d.size }));
}

export async function spaceUsed() {
  const [total] = await ApplicationDocument.aggregate<{ files: number; bytes: number }>([{ $group: { _id: null, files: { $sum: 1 }, bytes: { $sum: "$size" } } }]);
  return { files: total?.files ?? 0, bytes: total?.bytes ?? 0 };
}

// Saves the file in the request's body, after checking it is what it says and that there is room.
export async function saveDocument(applicationId: unknown, kind: DocumentKind, name: string, req: Request) {
  const data: unknown = req.body;
  if (!Buffer.isBuffer(data) || data.length === 0) throw new ApiError(400, "Upload a photo (JPG, PNG or WebP) or a PDF.");
  const mimeType = (req.headers["content-type"] ?? "").split(";")[0].trim().toLowerCase();
  if (!looksLike(mimeType, data)) throw new ApiError(400, "This file doesn't look like the type its name says.");
  if (data.length > (mimeType === "application/pdf" ? MAX_PDF_BYTES : MAX_PHOTO_BYTES)) {
    throw new ApiError(413, "This file is too large. Photos can be at most 2 MB and PDFs 5 MB.");
  }
  const [count, { limitMb }, used] = await Promise.all([
    ApplicationDocument.countDocuments({ application: applicationId, kind } as Record<string, unknown>),
    loadSettings(),
    spaceUsed(),
  ]);
  if (count >= MAX_FILES_PER_KIND) throw new ApiError(400, `There are already ${MAX_FILES_PER_KIND} files here. Remove one first.`);
  if (used.bytes + data.length > limitMb * 1024 * 1024) throw new ApiError(507, "Documents can't be received right now. Please bring copies to the college office.");

  // The file first: a record must never point to a file that isn't there.
  const id = new Types.ObjectId();
  await ApplicationFile.create({ _id: id, data });
  try {
    await ApplicationDocument.create({ _id: id, application: applicationId, kind, name, mimeType, size: data.length } as Record<string, unknown>);
  } catch (err) {
    await ApplicationFile.deleteOne({ _id: id });
    throw err;
  }
}

export async function deleteDocuments(filter: Record<string, unknown>) {
  const ids = (await ApplicationDocument.find(filter).select("_id").lean()).map((d) => d._id);
  await ApplicationDocument.deleteMany({ _id: { $in: ids } });
  await ApplicationFile.deleteMany({ _id: { $in: ids } });
  return ids.length;
}
