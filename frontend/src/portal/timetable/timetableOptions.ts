import { API_BASE } from "../../api/client";
import type { TimetableClash } from "../../api/types";

// Teaching days. Keep in step with the backend's lesson.model.ts.
export const days = [
  { value: 1, name: "Monday" },
  { value: 2, name: "Tuesday" },
  { value: 3, name: "Wednesday" },
  { value: 4, name: "Thursday" },
  { value: 5, name: "Friday" },
];

export const myTimetableUrl = `${API_BASE}/timetable/mine.pdf`;
export const cohortTimetableUrl = (cohortId: string) => `${API_BASE}/timetable/cohorts/${cohortId}/timetable.pdf`;

// "Monday, Session 1: Jane Kamau has ICT5 Jan 2027: Networks, and HB5 Jan 2027: Hair care"
export const clashText = (clash: TimetableClash) => `${clash.when}: ${clash.name} has ${clash.lessons.join(", and ")}`;
