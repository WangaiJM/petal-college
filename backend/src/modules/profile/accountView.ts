// An account as the browser gets it, with the address of the person's photo.
// The photo is looked up each time, so there is no second copy of it to keep in step.
import { Trainee } from "../trainees/trainee.model.js";
import { publicUser, type UserDoc } from "../users/user.model.js";
import { UserPhoto } from "./userPhoto.model.js";

export async function accountViews(users: UserDoc[]) {
  const isTrainee = (user: UserDoc) => user.role === "trainee";
  const trainees = users.filter(isTrainee).map((u) => u._id);
  const others = users.filter((u) => !isTrainee(u)).map((u) => u._id);
  const [records, photos] = await Promise.all([
    Trainee.find({ user: { $in: trainees }, photo: { $ne: null } } as Record<string, unknown>).select("user photo"),
    UserPhoto.find({ user: { $in: others } } as Record<string, unknown>).select("user").sort({ createdAt: 1 }), // the newest wins
  ]);

  const address = new Map<string, string>();
  for (const record of records) address.set(String(record.user), `/trainees/photos/${String(record.photo)}`);
  for (const photo of photos) address.set(String(photo.user), `/profile/photos/${photo.id}`);
  return users.map((user) => ({ ...publicUser(user), photo: address.get(user.id) }));
}

export async function accountView(user: UserDoc) {
  return (await accountViews([user]))[0];
}
