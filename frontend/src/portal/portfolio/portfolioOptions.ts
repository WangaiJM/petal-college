import { API_BASE, uploadFile } from "../../api/client";
import type { EvidenceStatus, EvidenceSummary, VerificationStatus } from "../../api/types";
import type { User } from "../../auth/authContext";
import { formatSize, shrinkPhoto } from "../../utils/files";
import { seesCohortResults } from "../assessment/assessmentOptions";

// Same limits as the backend's evidence.model.ts.
export const EVIDENCE_TYPES = "image/jpeg,image/png,image/webp,application/pdf";
export const MAX_FILES_PER_ITEM = 5;
const MAX_PHOTO_BYTES = 2 * 1024 * 1024;
const MAX_PDF_BYTES = 5 * 1024 * 1024;

export const statusName: Record<EvidenceStatus | "missing", string> = {
  accepted: "Accepted",
  waiting: "To be checked",
  returned: "Returned",
  missing: "Missing",
};
export const statusClass: Record<EvidenceStatus | "missing", string> = {
  accepted: "portal-status portal-status--live",
  waiting: "portal-status portal-status--scheduled",
  returned: "portal-status portal-status--failed",
  missing: "portal-status",
};

export const verificationName: Record<VerificationStatus, string> = {
  picked: "In the sample",
  agreed: "Signed off",
  action: "Needs action",
};
export const verificationClass: Record<VerificationStatus, string> = {
  picked: "portal-status portal-status--queued",
  agreed: "portal-status portal-status--live",
  action: "portal-status portal-status--failed",
};

// Who can see all of a cohort's evidence (as the backend's seesCohort).
export function seesCohortEvidence(user: User | null, cohort: { coordinatorId?: string; verifierId?: string }) {
  return seesCohortResults(user, cohort.coordinatorId) || (user?.role === "staff" && user.id === cohort.verifierId);
}

// "Observation checklist (returned), Photo of the finished work"
export const missingText = (summary: EvidenceSummary) =>
  summary.missing.map((m) => (m.status === "missing" ? m.name : `${m.name} (${statusName[m.status].toLowerCase()})`)).join(", ");

export const evidenceUrl = (id: string) => `${API_BASE}/portfolio/files/${id}`;

// Uploads one photo or PDF. Photos are always saved again at 1400 pixels: that is enough to judge
// work by, takes about 200 KB, and leaves out the place where the phone took it.
export async function uploadEvidence(traineeId: string, unitId: string, itemId: string, file: File) {
  const isPdf = file.type === "application/pdf";
  const body = isPdf ? file : await shrinkPhoto(file, { maxWidth: 1400, quality: 0.75, always: true }).catch(() => file);
  const max = isPdf ? MAX_PDF_BYTES : MAX_PHOTO_BYTES;
  if (body.size > max) throw new Error(`${file.name} is ${formatSize(body.size)}. ${isPdf ? "PDFs" : "Photos"} can be at most ${formatSize(max)}.`);
  const name = body.type === file.type ? file.name : `${file.name.replace(/\.\w+$/, "")}.jpg`;
  const path = `/portfolio/trainees/${traineeId}/units/${unitId}/items/${itemId}/files?name=${encodeURIComponent(name.slice(-150))}`;
  await uploadFile(path, body);
}
