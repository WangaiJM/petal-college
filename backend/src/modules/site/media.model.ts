import { Schema, model } from "mongoose";
import { FILE_TYPES } from "../../utils/fileTypes.js";

// Pictures and PDFs uploaded for the website. The file itself is kept in the database, so it is
// backed up with the rest of the data. Pages and programmes refer to a file as "media:<id>".
const mediaSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    mimeType: { type: String, enum: FILE_TYPES, required: true },
    size: { type: Number, required: true },
    data: { type: Buffer, required: true },
    uploadedBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true },
);

export const Media = model("Media", mediaSchema, "media");
