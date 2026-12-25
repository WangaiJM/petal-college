// Reading the timetable: lessons with their names, clashes, and the sessions of one day.
import { Cohort, cohortName } from "../cohorts/cohort.model.js";
import { UnitTrainer } from "../cohorts/unitTrainer.model.js";
import { DAY_NAMES, Lesson } from "./lesson.model.js";
import { loadTimetableSettings, type Period } from "./timetableSettings.model.js";

export type LessonView = {
  id: string;
  day: number;
  periodId: string;
  cohortId: string;
  cohortName: string;
  unitId: string;
  unitName: string;
  unitCode: string;
  moduleNumber: number;
  trainerId?: string;
  trainerName?: string;
  roomId?: string;
  roomName?: string;
};

type LessonRecord = {
  _id: unknown;
  day: number;
  period: unknown;
  room?: unknown;
  cohort: { _id: unknown; intakeMonth: number; intakeYear: number; group?: string; programme: { code: string } | null } | null;
  unit: { _id: unknown; name: string; code: string; moduleNumber: number } | null;
};
type TrainerRecord = { cohort: unknown; unit: unknown; trainer: { _id: unknown; firstName: string; lastName: string } | null };

export async function loadLessons(filter: Record<string, unknown>): Promise<LessonView[]> {
  const [lessons, settings] = await Promise.all([
    Lesson.find(filter)
      .populate({ path: "cohort", select: "intakeMonth intakeYear group programme", populate: { path: "programme", select: "code" } })
      .populate("unit", "name code moduleNumber")
      .lean() as unknown as Promise<LessonRecord[]>,
    loadTimetableSettings(),
  ]);
  // The super admin is never named: other admins must not see that account.
  const trainers = (await UnitTrainer.find({ cohort: { $in: lessons.map((l) => l.cohort?._id) } } as Record<string, unknown>)
    .populate({ path: "trainer", select: "firstName lastName", match: { isSuperAdmin: { $ne: true } } })
    .lean()) as unknown as TrainerRecord[];
  const trainerOf = new Map(trainers.map((t) => [`${t.cohort}|${t.unit}`, t.trainer]));
  const roomNames = new Map(settings.rooms.map((r) => [r.id, r.name]));

  return lessons.flatMap((l) => {
    if (!l.cohort || !l.unit) return [];
    const trainer = trainerOf.get(`${l.cohort._id}|${l.unit._id}`);
    const roomId = l.room ? String(l.room) : undefined;
    return {
      id: String(l._id),
      day: l.day,
      periodId: String(l.period),
      cohortId: String(l.cohort._id),
      cohortName: cohortName(l.cohort, l.cohort.programme?.code ?? ""),
      unitId: String(l.unit._id),
      unitName: l.unit.name,
      unitCode: l.unit.code,
      moduleNumber: l.unit.moduleNumber,
      trainerId: trainer ? String(trainer._id) : undefined,
      trainerName: trainer ? `${trainer.firstName} ${trainer.lastName}` : undefined,
      roomId,
      roomName: roomId && roomNames.get(roomId),
    };
  });
}

// The lessons of every cohort still running.
export async function loadRunningLessons(filter: Record<string, unknown> = {}) {
  return loadLessons({ ...filter, cohort: { $in: await Cohort.find({ isActive: true }).distinct("_id") } });
}

export type Clash = { kind: "trainer" | "room"; name: string; when: string; cohortIds: string[]; lessons: string[] };

// Pure. A trainer or a room with two cohorts at the same time. It is only a warning: two cohorts may
// be taught together on purpose.
export function findClashes(lessons: LessonView[], periods: Period[]): Clash[] {
  const together = new Map<string, LessonView[]>();
  for (const lesson of lessons) {
    for (const key of [lesson.trainerId && `trainer|${lesson.trainerId}`, lesson.roomId && `room|${lesson.roomId}`]) {
      if (!key) continue;
      const slot = `${lesson.day}|${periods.findIndex((p) => p.id === lesson.periodId)}|${key}`;
      together.set(slot, [...(together.get(slot) ?? []), lesson]);
    }
  }
  return [...together.entries()]
    .filter(([, found]) => found.length > 1)
    .sort(([a], [b]) => a.localeCompare(b, "en", { numeric: true }))
    .map(([slot, found]) => {
      const [day, periodIndex, kind] = slot.split("|");
      const isRoom = kind === "room";
      return {
        kind: isRoom ? ("room" as const) : ("trainer" as const),
        name: (isRoom ? found[0].roomName : found[0].trainerName) ?? "",
        when: `${DAY_NAMES[Number(day)]}, ${periods[Number(periodIndex)]?.name ?? "a period that is gone"}`,
        cohortIds: found.map((l) => l.cohortId),
        lessons: found.map((l) => `${l.cohortName}: ${l.unitName}`),
      };
    });
}

// The weekday of a date kept as YYYY-MM-DD: Monday is 1 and Sunday 7.
export const weekday = (date: string) => new Date(`${date}T12:00:00Z`).getUTCDay() || 7;

export type Session = { cohortId: string; cohortName: string; unitId: string; unitName: string; unitCode: string; start: string; end: string; roomName?: string; trainerName?: string };

// Pure. One day's lessons as sessions, in time order. Periods of the same unit that follow each
// other with no break between are one session, so that one register is enough.
export function sessionsOf(lessons: LessonView[], periods: Period[]): Session[] {
  const sessions: Session[] = [];
  const inOrder = lessons
    .flatMap((lesson) => {
      const period = periods.find((p) => p.id === lesson.periodId);
      return period ? { lesson, period } : [];
    })
    .sort((a, b) => a.period.start.localeCompare(b.period.start) || a.lesson.cohortName.localeCompare(b.lesson.cohortName));
  for (const { lesson, period } of inOrder) {
    const before = sessions.find((s) => s.cohortId === lesson.cohortId && s.unitId === lesson.unitId && s.end === period.start);
    if (before) {
      before.end = period.end;
      continue;
    }
    const { cohortId, cohortName: cohort, unitId, unitName, unitCode, roomName, trainerName } = lesson;
    sessions.push({ cohortId, cohortName: cohort, unitId, unitName, unitCode, start: period.start, end: period.end, roomName, trainerName });
  }
  return sessions;
}
