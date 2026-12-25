// Choices and helpers for the trainee pages. Keep the choices in step with backend trainee.model.ts.
import type { IdType, TraineeStatus } from "../../api/types";

export const statusNames: Record<TraineeStatus, string> = {
  active: "Active",
  deferred: "Deferred",
  completed: "Completed",
  withdrawn: "Withdrawn",
};

export const statuses = Object.keys(statusNames) as TraineeStatus[];

export const idTypeNames: Record<IdType, string> = {
  "national-id": "National ID",
  "birth-certificate": "Birth certificate",
  passport: "Passport",
};

export const idTypes = Object.keys(idTypeNames) as IdType[];

export const kcseGrades = ["A", "A-", "B+", "B", "B-", "C+", "C", "C-", "D+", "D", "D-", "E"];

// "Jane Wanjiru Kamau"
export function fullName(person: { firstName: string; middleName?: string; lastName: string }) {
  return [person.firstName, person.middleName, person.lastName].filter(Boolean).join(" ");
}
