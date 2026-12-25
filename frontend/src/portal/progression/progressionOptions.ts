import { API_BASE } from "../../api/client";
import type { OutstandingUnit, ProgressionTrainee } from "../../api/types";

export const transcriptUrl = (traineeId: string) => `${API_BASE}/progression/trainees/${traineeId}/transcript.pdf`;
export const cohortTranscriptsUrl = (cohortId: string) => `${API_BASE}/progression/cohorts/${cohortId}/transcripts.pdf`;

// Why a unit is still outstanding.
export function outstandingReason(unit: OutstandingUnit) {
  if (unit.waiting) return "marks not released yet";
  return unit.assessed ? "Not Yet Competent" : "no result";
}

// Units she should have passed by the end of this module.
export const dueBy = (trainee: ProgressionTrainee, module: number) => trainee.outstanding.filter((u) => u.moduleNumber <= module);

export const people = (count: number) => `${count} ${count === 1 ? "trainee" : "trainees"}`;
