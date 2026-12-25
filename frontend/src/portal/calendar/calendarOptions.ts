// Shared by the calendar page, the dashboard and the website's Upcoming Events.
// Days are YYYY-MM-DD, as the backend keeps them.
import type { CalendarEvent, EventCategory, EventRepeat } from "../../api/types";
import { toDateInput } from "../../utils/date";

export const categories: { value: EventCategory; label: string }[] = [
  { value: "term", label: "Term dates" },
  { value: "assessment", label: "Assessment" },
  { value: "meeting", label: "Meeting" },
  { value: "activity", label: "Activity" },
  { value: "holiday", label: "Holiday" },
  { value: "other", label: "Other" },
];
export const categoryName = (category: EventCategory) => categories.find((c) => c.value === category)?.label ?? category;

export const weekdayNames = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const dayOf = (date: Date) => toDateInput(date.toISOString());
export const todayKey = () => dayOf(new Date());

// "2027-02" of a day, and the month before or after it.
export const monthOf = (day: string) => day.slice(0, 7);
export function moveMonth(month: string, step: number) {
  const [year, number] = month.split("-").map(Number);
  return monthOf(dayOf(new Date(year, number - 1 + step, 1, 12)));
}
// "February 2027"
export const monthTitle = (month: string) => new Date(`${month}-01T12:00:00`).toLocaleDateString("en-KE", { month: "long", year: "numeric" });

// The days shown for a month: whole weeks from Monday, with the ends of the months beside it.
export function monthGrid(month: string) {
  const [year, number] = month.split("-").map(Number);
  const daysBefore = (new Date(year, number - 1, 1, 12).getDay() + 6) % 7;
  const daysInMonth = new Date(year, number, 0, 12).getDate();
  const count = Math.ceil((daysBefore + daysInMonth) / 7) * 7;
  return Array.from({ length: count }, (_, i) => dayOf(new Date(year, number - 1, 1 - daysBefore + i, 12)));
}

export const eventsOn = (events: CalendarEvent[], day: string) => events.filter((e) => e.startDate <= day && e.endDate >= day);

// "Fri, 15 Jan 2027"
export const formatDay = (day: string) =>
  new Date(`${day}T12:00:00`).toLocaleDateString("en-KE", { weekday: "short", day: "numeric", month: "short", year: "numeric" });

// "Fri, 15 Jan 2027, 14:00–16:00" or "Mon, 4 Jan 2027 – Fri, 9 Apr 2027"
export function eventWhen(e: CalendarEvent) {
  const days = e.endDate === e.startDate ? formatDay(e.startDate) : `${formatDay(e.startDate)} – ${formatDay(e.endDate)}`;
  return e.startTime ? `${days}, ${e.startTime}${e.endTime ? `–${e.endTime}` : ""}` : days;
}

export const repeats: { value: EventRepeat; label: string }[] = [
  { value: "none", label: "Does not repeat" },
  { value: "weekly", label: "Every week" },
  { value: "fortnightly", label: "Every 2 weeks" },
  { value: "monthly", label: "Every month" },
  { value: "yearly", label: "Every year" },
];

// "Every week until Fri, 26 Mar 2027"
export function repeatText(e: CalendarEvent) {
  const label = repeats.find((r) => r.value === e.repeat)?.label ?? "";
  return e.repeatUntil ? `${label} until ${formatDay(e.repeatUntil)}` : label;
}

export const audienceNames = { public: "the website", staff: "staff", trainee: "trainees", guardian: "guardians" };
