import type { TimetableClash } from "../../api/types";
import { clashText } from "./timetableOptions";

type Props = { clashes: TimetableClash[] };

const ClashList = ({ clashes }: Props) => {
  if (clashes.length === 0) return null;
  return (
    <div className="portal-notice">
      <strong>{clashes.length === 1 ? "1 clash" : `${clashes.length} clashes`}</strong>
      <ul className="clash-list">
        {clashes.map((clash) => <li key={clash.kind + clash.when + clash.name}>{clashText(clash)}</li>)}
      </ul>
      Leave it as it is if the cohorts are taught together.
    </div>
  );
};

export default ClashList;
