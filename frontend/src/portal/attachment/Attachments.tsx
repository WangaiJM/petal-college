// Trainees on industrial attachment: everyone for the office, or those a staff member looks after.
import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { api } from "../../api/client";
import type { AttachmentRow, AttachmentState, Cohort } from "../../api/types";
import { errorText } from "../../utils/errors";
import { csvValue, downloadFile } from "../../utils/files";
import AttachmentTable from "./AttachmentTable";
import { attachmentNeeds, outcomeName, stateNames } from "./attachmentOptions";

type Data = { attachments: AttachmentRow[]; visitsNeeded: number; confirmed: boolean; canManage: boolean };
type Filter = "" | AttachmentState;
const filters: { value: Filter; label: string }[] = [
  { value: "", label: "All" },
  { value: "on", label: "There now" },
  { value: "to-assess", label: "No result yet" },
  { value: "coming", label: "Coming" },
  { value: "done", label: "Released" },
  { value: "stopped", label: "Ended early" },
];

const Attachments = () => {
  const navigate = useNavigate();
  const [data, setData] = useState<Data | null>(null);
  const [cohorts, setCohorts] = useState<Cohort[]>([]);
  const [filter, setFilter] = useState<Filter>("");
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    api<Data>("/attachments").then(setData).catch((err) => setError(errorText(err, "Could not load the attachments.")));
    api<{ cohorts: Cohort[] }>("/cohorts").then((result) => setCohorts(result.cohorts.filter((c) => c.isActive))).catch(() => setCohorts([]));
  }, []);

  const all = data?.attachments ?? [];
  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  const shown = all.filter((a) => (!filter || a.state === filter) && words.every((w) => `${a.traineeName} ${a.admissionNo} ${a.cohortName} ${a.hostName} ${a.town} ${a.assessorName ?? ""}`.toLowerCase().includes(w)));

  const download = () => {
    const header = ["Admission no", "Name", "Cohort", "Host", "Town", "First day", "Last day", "Assessor", "State", "Visits", "Weeks not written", "To do", "Result", "%"];
    const lines = shown.map((a) => [a.admissionNo, a.traineeName, a.cohortName, a.hostName, a.town, a.startDate, a.endDate, a.assessorName, stateNames[a.state], a.visitsMade, a.weeksMissing, attachmentNeeds(a, data?.visitsNeeded ?? 0).join("; "), a.outcome && outcomeName(a.outcome), a.percent]);
    downloadFile("attachments.csv", [header, ...lines].map((line) => line.map(csvValue).join(",")).join("\r\n"), "text/csv");
  };

  return (
    <div>
      <div className="portal-heading">
        <h2>Attachments</h2>
        <button type="button" className="portal-button portal-button--light" disabled={shown.length === 0} onClick={download}>Download (CSV)</button>
      </div>
      {data?.canManage && (
        <div className="portal-toolbar">
          <select aria-label="Place the trainees of a cohort" value="" onChange={(e) => navigate(`/portal/cohorts/${e.target.value}/attachments`)}>
            <option value="">Place the trainees of a cohort…</option>
            {cohorts.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
      )}
      {error ? (
        <p className="portal-error" role="alert">{error}</p>
      ) : !data ? (
        <p className="portal-muted">Loading attachments…</p>
      ) : all.length === 0 ? (
        <p className="portal-muted">{data.canManage ? "Nobody has been placed yet. Add host organisations, then pick a cohort above." : "No attachments to show. You see those you assess, and those of cohorts you coordinate."}</p>
      ) : (
        <>
          <div className="filter-pills">
            {filters.map((f) => (
              <button key={f.value} type="button" className={filter === f.value ? "is-active" : ""} aria-pressed={filter === f.value} onClick={() => setFilter(f.value)}>
                {f.label} <small>{f.value ? all.filter((a) => a.state === f.value).length : all.length}</small>
              </button>
            ))}
          </div>
          <div className="portal-toolbar">
            <input type="search" aria-label="Search" placeholder="Trainee, cohort, host or assessor" value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          {shown.length === 0 ? <p className="portal-muted">Nothing matches.</p> : <AttachmentTable rows={shown} visitsNeeded={data.visitsNeeded} />}
        </>
      )}
    </div>
  );
};

export default Attachments;
