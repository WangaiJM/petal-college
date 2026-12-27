// A trainee's details as a list, leaving out what isn't known or wasn't sent.
import type { Trainee } from "../../api/types";
import { formatDate } from "../../utils/date";
import { idTypeNames, statusNames } from "./traineeOptions";

type Props = { trainee: Trainee };

const TraineeDetails = ({ trainee: t }: Props) => {
  const contact = [t.contactName, t.contactPhone].filter(Boolean).join(", ");
  const rows: [string, string | undefined][] = [
    ["Admission no.", t.admissionNo],
    ["Status", t.statusNote ? `${statusNames[t.status]} (${t.statusNote})` : statusNames[t.status]],
    ["Completed on", formatDate(t.completedOn)],
    ["Left on", formatDate(t.leftOn)],
    ["Programme", t.programmeName],
    ["Cohort", t.cohortName ? `${t.cohortName}, module ${t.currentModule}, year ${t.yearOfStudy}` : "Not placed yet"],
    ["Admitted", formatDate(t.admissionDate)],
    ["CDACC registration no.", t.cdaccRegNo],
    ["Phone", t.phone],
    ["Email", t.email],
    ["Date of birth", formatDate(t.dateOfBirth)],
    [t.idType ? idTypeNames[t.idType] : "ID", t.idNumber],
    ["KCSE mean grade", t.kcseGrade],
    ["Disability", t.disability && (t.disability === "yes" ? "Yes" : "No")],
    ["Emergency contact", contact],
    ["Sponsor", t.sponsor],
  ];
  return (
    <dl className="details-list profile-card__details">
      {rows.filter(([, value]) => value).map(([label, value]) => (
        <div key={label} className="details-list__row">
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
};

export default TraineeDetails;
