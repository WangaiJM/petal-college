// One lesson on a cohort's timetable, for admins: pick the unit, then the room. Saved at once.
import type { CohortTimetableData, Lesson } from "../../api/types";
import { moduleName } from "../programmes/programmeOptions";

type Props = {
  data: CohortTimetableData;
  lesson?: Lesson;
  label: string; // e.g. "Monday, Session 1"
  disabled: boolean;
  onChange: (unitId: string, roomId: string) => void;
};

const LessonEditor = ({ data, lesson, label, disabled, onChange }: Props) => {
  // The units taught now come first.
  const modules = data.modules.map((_, i) => i + 1).sort((a, b) => Number(b === data.currentModule) - Number(a === data.currentModule) || a - b);
  return (
    <div className="timetable__edit">
      <select aria-label={`Unit, ${label}`} title={lesson?.unitName} value={lesson?.unitId ?? ""} disabled={disabled} onChange={(e) => onChange(e.target.value, lesson?.roomId ?? "")}>
        <option value="">–</option>
        {modules.map((number) => (
          <optgroup key={number} label={moduleName(data.modules, number) + (number === data.currentModule ? " (now)" : "")}>
            {data.units.filter((u) => u.moduleNumber === number).map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
          </optgroup>
        ))}
      </select>
      {lesson && (
        <>
          <select aria-label={`Room, ${label}`} value={lesson.roomId ?? ""} disabled={disabled} onChange={(e) => onChange(lesson.unitId, e.target.value)}>
            <option value="">No room</option>
            {data.rooms.map((room) => <option key={room.id} value={room.id}>{room.name}</option>)}
          </select>
          <small>{lesson.trainerName ?? "No trainer yet"}</small>
          {lesson.moduleNumber !== data.currentModule && <small className="timetable__old">From module {lesson.moduleNumber}</small>}
        </>
      )}
    </div>
  );
};

export default LessonEditor;
