// My Profile: everyone can change their own phone number and photo. Names, emails, admission numbers
// and roles are how people log in and appear on records, so those stay with the office.
import express, { Router } from "express";
import { z } from "zod";
import { isSuperAdmin, requireAuth } from "../../middleware/auth.js";
import { ApiError } from "../../utils/ApiError.js";
import { looksLike } from "../../utils/fileTypes.js";
import { Trainee } from "../trainees/trainee.model.js";
import { MAX_PHOTO_BYTES, setTraineePhoto } from "../trainees/traineePhoto.model.js";
import { User, type UserDoc } from "../users/user.model.js";
import { accountView } from "./accountView.js";
import { UserPhoto, deleteUserPhoto } from "./userPhoto.model.js";

const router = Router();
router.use(requireAuth);

const profileSchema = z.object({
  phone: z
    .string()
    .trim()
    .max(30, "The phone number is too long")
    .regex(/^[0-9+\s()-]*$/, "A phone number can have only digits, spaces, + ( ) and -"),
});

// A trainee's phone and photo are on her record.
function findRecord(user: UserDoc) {
  return Trainee.findOne({ user: user._id } as Record<string, unknown>);
}

// PATCH /api/profile { phone } — "" removes it.
router.patch("/", async (req, res) => {
  const { phone } = profileSchema.parse(req.body);
  const user = req.user!;
  if (user.role === "trainee") {
    await Trainee.updateOne({ user: user._id } as Record<string, unknown>, phone ? { $set: { phone } } : { $unset: { phone: 1 } });
  }
  user.set("phone", phone || undefined);
  await user.save();
  res.json({ user: await accountView(user) });
});

// POST /api/profile/photo — the JPG itself, already cropped and shrunk by the browser.
router.post("/photo", express.raw({ type: "image/jpeg", limit: MAX_PHOTO_BYTES }), async (req, res) => {
  const user = req.user!;
  if (!Buffer.isBuffer(req.body) || !looksLike("image/jpeg", req.body)) throw new ApiError(400, "Upload the photo as a JPG.");
  if (user.role === "trainee") {
    const record = await findRecord(user);
    if (!record) throw new ApiError(400, "Your college record is not linked to this login yet. Please contact the college office.");
    await setTraineePhoto(record._id, req.body);
  } else {
    const photo = await UserPhoto.create({ user: user._id, data: req.body });
    await UserPhoto.deleteMany({ user: user._id, _id: { $ne: photo._id } } as Record<string, unknown>);
  }
  res.json({ user: await accountView(user) });
});

router.delete("/photo", async (req, res) => {
  const user = req.user!;
  const record = user.role === "trainee" ? await findRecord(user) : null;
  if (record) await setTraineePhoto(record._id, null);
  await deleteUserPhoto(user._id);
  res.json({ user: await accountView(user) });
});

// GET /api/profile/photos/:photoId — for its owner and the admins. Trainees' photos have their own address.
router.get("/photos/:photoId", async (req, res) => {
  const viewer = req.user!;
  const photo = await UserPhoto.findById(req.params.photoId).catch(() => null);
  if (!photo) throw new ApiError(404, "Photo not found.");
  if (String(photo.user) !== viewer.id) {
    const owner = viewer.role === "admin" ? await User.findById(photo.user) : null;
    // To other admins the super admin doesn't exist.
    if (!owner || (owner.isSuperAdmin && !isSuperAdmin(viewer))) throw new ApiError(404, "Photo not found.");
  }
  res.set("Cache-Control", "private, max-age=86400");
  res.type("image/jpeg").send(photo.data);
});

export default router;
