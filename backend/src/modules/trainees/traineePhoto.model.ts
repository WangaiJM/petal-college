import { Schema, model, type Types } from "mongoose";
import { Trainee } from "./trainee.model.js";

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

// Sets her photo, or with null removes it. Returns the new photo's id.
export async function setTraineePhoto(traineeId: Types.ObjectId, data: Buffer | null) {
  const photo = data ? await TraineePhoto.create({ trainee: traineeId, data }) : null;
  await Trainee.updateOne({ _id: traineeId }, photo ? { $set: { photo: photo._id } } : { $unset: { photo: 1 } });
  await TraineePhoto.deleteMany({ trainee: traineeId, _id: { $ne: photo?._id ?? null } } as Record<string, unknown>);
  return photo?.id as string | undefined;
}
