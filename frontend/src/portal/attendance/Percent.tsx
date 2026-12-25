// An attendance percentage, in red when it is below what the college accepts.
import type { AttendanceTally } from "../../api/types";
import { attendedText, isLow } from "./attendanceOptions";

type Props = { tally?: AttendanceTally; minPercent: number };

const Percent = ({ tally, minPercent }: Props) => {
  if (!tally || tally.percent === null) return <span className="portal-muted">–</span>;
  return <span className={isLow(tally, minPercent) ? "attendance-low" : undefined} title={attendedText(tally)}>{tally.percent}%</span>;
};

export default Percent;
