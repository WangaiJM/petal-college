// Where a trainee is attached, when, and who looks after her.
import type { Attachment } from "../../api/types";
import { formatDate } from "../../utils/date";
import { datesText, stateClass, stateNames } from "./attachmentOptions";

type Props = { attachment: Attachment };

const AttachmentDetails = ({ attachment: a }: Props) => {
  const rows: [string, string | undefined][] = [
    ["Dates", datesText(a)],
    ["Section or work", a.work],
    ["Supervisor there", [a.supervisorName, a.supervisorPhone].filter(Boolean).join(", ")],
    ["Contact", [a.host?.contactName, a.host?.phone, a.host?.email].filter(Boolean).join(", ")],
    ["College assessor", a.assessorName ?? "Nobody yet"],
    ["Ended early", a.stoppedOn && `${a.stopReason} (planned until ${formatDate(a.plannedEnd)})`],
  ];
  return (
    <>
      <p><strong>{a.hostName}</strong>, {a.town} <span className={stateClass(a.state)}>{stateNames[a.state]}</span></p>
      <dl className="details-list">
        {rows.filter(([, value]) => value).map(([label, value]) => (
          <div key={label} className="details-list__row"><dt>{label}</dt><dd>{value}</dd></div>
        ))}
      </dl>
    </>
  );
};

export default AttachmentDetails;
