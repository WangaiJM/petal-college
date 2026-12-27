// Choices and helpers for the graduate pages. Keep the choices in step with backend followUp.model.ts.
import type { FollowUp, GraduateSituation } from "../../api/types";
import type { User } from "../../auth/authContext";
import { canAnnounceToEveryone } from "../announcements/announcementOptions";
import { managesAttachments } from "../attachment/attachmentOptions";

// Admins, the principal and the liaison officer.
export const seesGraduates = (user: User | null) => canAnnounceToEveryone(user) || managesAttachments(user);

export const situationNames: Record<GraduateSituation, string> = {
  employed: "Employed",
  "self-employed": "Own business",
  studying: "Studying further",
  looking: "Looking for work",
  "not-looking": "Not looking for work",
  "not-reached": "Could not be reached",
};
export const situations = Object.keys(situationNames) as GraduateSituation[];
export const isBusy = (situation: string) => ["employed", "self-employed", "studying"].includes(situation);

// "Stylist, Lake Salon, uses her course"
export const workText = (entry: FollowUp) =>
  [entry.work, entry.place, entry.related && (entry.related === "yes" ? "uses her course" : "not to do with her course")].filter(Boolean).join(", ");
