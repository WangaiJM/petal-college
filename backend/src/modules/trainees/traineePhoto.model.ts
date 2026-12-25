import { Schema, model } from "mongoose";

// A trainee's passport photo. The browser crops and shrinks it to a small JPG (420 × 540) first.
// A changed photo gets a new id, so browsers can keep the old one without showing it by mistake.
export const MAX_PHOTO_BYTES = 300 * 1024;

const traineePhotoSchema = new Schema(
  {
    trainee: { type: Schema.Types.ObjectId, ref: "Trainee", required: true, index: true },
    data: { type: Buffer, required: true },
  },
  { timestamps: true },
);

export const TraineePhoto = model("TraineePhoto", traineePhotoSchema);
