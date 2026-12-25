// A week: a row for each period and a column for each day. The page decides what a lesson looks like,
// so the same grid is used for reading and for editing.
import type { ReactNode } from "react";
import type { Period } from "../../api/types";
import { days } from "./timetableOptions";

type Props = {
  periods: Period[];
  renderCell: (day: number, period: Period) => ReactNode;
};

const TimetableGrid = ({ periods, renderCell }: Props) => (
  <div className="portal-table-wrap">
    <table className="portal-table timetable">
      <thead>
        <tr>
          <th>Time</th>
          {days.map((day) => <th key={day.value}>{day.name}</th>)}
        </tr>
      </thead>
      <tbody>
        {periods.map((period) => (
          <tr key={period.id} className={period.isBreak ? "timetable__break" : undefined}>
            <th scope="row">
              {period.name}
              <br />
              <small>{period.start}–{period.end}</small>
            </th>
            {period.isBreak ? <td colSpan={days.length} /> : days.map((day) => <td key={day.value}>{renderCell(day.value, period)}</td>)}
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);

export default TimetableGrid;
