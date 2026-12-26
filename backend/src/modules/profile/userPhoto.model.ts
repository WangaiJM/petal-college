import { Schema, model } from "mongoose";

// The photo of a staff member, an admin or a guardian. A trainee's photo is on her record instead
// (TraineePhoto). Like hers, it is a small JPG, and a changed photo gets a new id.
const userPhotoSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    data: { type: Buffer, required: true },
  },
  { timestamps: true },
);

export const UserPhoto = model("UserPhoto", userPhotoSchema);

export async function deleteUserPhoto(userId: unknown) {
  await UserPhoto.deleteMany({ user: userId } as Record<string, unknown>);
}
