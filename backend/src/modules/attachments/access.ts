// Who may do what with an attachment. Every route asks here.
//
// Admins and the industrial liaison officer place trainees and see everything. The college's assessor
// checks the logbook, visits and marks. The coordinator and the principal look. The trainee writes
// her own logbook.
import type { NextFunction, Request, Response } from "express";
import { isPrincipal } from "../../middleware/auth.js";
import { ApiError } from "../../utils/ApiError.js";
import { seesResults } from "../assessment/access.js";
import { Cohort } from "../cohorts/cohort.model.js";
import { Trainee } from "../trainees/trainee.model.js";
import type { UserDoc } from "../users/user.model.js";
import { Attachment } from "./attachment.model.js";

// Admins, and staff whose position has the word "liaison", e.g. Industrial Liaison Officer.
// Keep in step with managesAttachments() in the frontend's attachmentOptions.ts.
export const managesAttachments = (user: UserDoc) => user.role === "admin" || (user.role === "staff" && /\bliaison\b/i.test(user.position ?? ""));

export function requireManager(req: Request, _res: Response, next: NextFunction) {
  if (!managesAttachments(req.user!)) throw new ApiError(403, "Only admins and the industrial liaison officer can do this.");
  next();
}

export const seesAll = (user: UserDoc) => managesAttachments(user) || isPrincipal(user);

export async function openAttachment(id: unknown, user: UserDoc) {
  const attachment = await Attachment.findById(id).catch(() => null);
  const trainee = attachment && (await Trainee.findById(attachment.trainee));
  const isStaff = user.role === "admin" || user.role === "staff";
  const isHers = user.role === "trainee" && Boolean(trainee?.user) && String(trainee!.user) === user.id;
  if (!attachment || !trainee || (!isStaff && !isHers)) throw new ApiError(404, "Attachment not found.");

  const cohort = await Cohort.findById(attachment.cohort);
  const assesses = managesAttachments(user) || (user.role === "staff" && String(attachment.assessor) === user.id);
  if (isStaff && !assesses && !seesAll(user) && !seesResults(user, cohort)) {
    throw new ApiError(403, "Only her assessor, her cohort's coordinator, the liaison officer, the principal and admins can see this attachment.");
  }
  return { attachment, trainee, cohort, isHers, assesses, manages: managesAttachments(user) };
}
