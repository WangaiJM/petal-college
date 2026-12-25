// A trainee's login account: made from her record, and kept in step with it.
import bcrypt from "bcryptjs";
import { randomBytes } from "node:crypto";
import { temporaryPassword } from "../../utils/password.js";
import { emailPasswordLink } from "../auth/passwordLink.js";
import { User } from "../users/user.model.js";
import { Trainee, hasLeft, type TraineeDoc } from "./trainee.model.js";

// Logins can't share an email address, but records can (e.g. sisters using their mother's).
export async function emailTaken(email: string, exceptUserId?: unknown) {
  const user = await User.findOne({ email: email.toLowerCase() }).select("_id");
  return Boolean(user && String(user._id) !== String(exceptUserId));
}

// Joins a trainee account made on the Users page to the new record with the same admission number.
export async function linkExistingLogin(trainee: TraineeDoc) {
  const user = await User.findOne({ admissionNo: trainee.admissionNo, role: "trainee" });
  if (!user || (await Trainee.exists({ user: user._id }))) return false;
  user.firstName = trainee.firstName;
  user.lastName = trainee.lastName;
  if (hasLeft(trainee.status)) user.isActive = false;
  await user.save();
  trainee.user = user._id;
  if (!trainee.email && user.email) trainee.email = user.email;
  if (!trainee.phone && user.phone) trainee.phone = user.phone;
  await trainee.save();
  return true;
}

// Makes the login. With sendLink she is emailed a link to choose a password; otherwise the
// temporary password is returned, to be handed to her. It is never stored or shown again.
// `rounds` is the cost of hashing: an import of hundreds uses a lower one, which is safe here because
// the password is random and must be changed at the first login.
export async function createLogin(trainee: TraineeDoc, sendLink: boolean, rounds = 10) {
  const password = sendLink ? undefined : temporaryPassword();
  const email = trainee.email && !(await emailTaken(trainee.email)) ? trainee.email : undefined;
  const user = await User.create({
    firstName: trainee.firstName,
    lastName: trainee.lastName,
    admissionNo: trainee.admissionNo,
    email,
    phone: trainee.phone,
    role: "trainee",
    passwordHash: await bcrypt.hash(password ?? randomBytes(24).toString("hex"), rounds),
    mustChangePassword: !sendLink,
  });
  trainee.user = user._id;
  await trainee.save();
  if (sendLink) await emailPasswordLink(user, "welcome");
  return password;
}
