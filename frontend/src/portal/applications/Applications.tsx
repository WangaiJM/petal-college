// Applications sent through the website.
import { useEffect, useState } from "react";
import { Link } from "react-router";
import { api } from "../../api/client";
import type { ApplicationRow, ApplicationStatus } from "../../api/types";
import { formatDate } from "../../utils/date";
import { errorText } from "../../utils/errors";
import { csvValue, downloadFile } from "../../utils/files";
import { officeStatus, statusClass, tabs } from "./officeOptions";

type Data = { applications: ApplicationRow[]; counts: Partial<Record<ApplicationStatus, number>> };

const Applications = () => {
  const [status, setStatus] = useState<"" | ApplicationStatus>("new");
  const [programme, setProgramme] = useState("");
  const [search, setSearch] = useState("");
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let current = true; // an answer to an earlier choice must not replace a later one
    api<Data>(`/applications?status=${status}`)
      .then((result) => { if (current) { setData(result); setError(""); } })
      .catch((err) => { if (current) setError(errorText(err, "Could not load the applications.")); });
    return () => { current = false; };
  }, [status]);

  const all = data?.applications ?? [];
  const programmes = [...new Set(all.map((a) => a.programme))].sort();
  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  const shown = all.filter((a) => (!programme || a.programme === programme) && words.every((w) => `${a.name} ${a.number} ${a.phone}`.toLowerCase().includes(w)));
  const count = (tab: "" | ApplicationStatus) => (tab ? data?.counts[tab] ?? 0 : Object.values(data?.counts ?? {}).reduce((sum, n) => sum + n, 0));

  const download = () => {
    const header = ["Number", "Name", "Phone", "Course", "Intake", "Status", "Fee paid", "Sent"];
    const lines = shown.map((a) => [a.number, a.name, a.phone, a.programme, a.intake, officeStatus[a.status], a.feePaid ? "Yes" : "No", formatDate(a.sentAt)]);
    downloadFile("applications.csv", [header, ...lines].map((line) => line.map(csvValue).join(",")).join("\r\n"), "text/csv");
  };

  return (
    <div>
      <div className="portal-heading">
        <h2>Applications</h2>
        <button type="button" className="portal-button portal-button--light" disabled={shown.length === 0} onClick={download}>Download (CSV)</button>
      </div>
      <p className="portal-muted">From the form on the website. For someone who applies at the office, fill in <a href="/apply" target="_blank" rel="noreferrer">the same form</a> with her.</p>
      <div className="filter-pills">
        {tabs.map((tab) => (
          <button key={tab} type="button" className={status === tab ? "is-active" : undefined} aria-pressed={status === tab} onClick={() => { setProgramme(""); setStatus(tab); }}>
            {tab ? officeStatus[tab] : "All"}{data && ` (${count(tab)})`}
          </button>
        ))}
      </div>
      <div className="portal-toolbar">
        <input type="search" aria-label="Search" placeholder="Name, number or phone" value={search} onChange={(e) => setSearch(e.target.value)} />
        <select aria-label="Course" value={programme} onChange={(e) => setProgramme(e.target.value)}>
          <option value="">All courses</option>
          {programmes.map((p) => <option key={p} value={p}>{p}</option>)}
        </select>
      </div>
      {error ? (
        <p className="portal-error" role="alert">{error}</p>
      ) : !data ? (
        <p className="portal-muted">Loading applications…</p>
      ) : shown.length === 0 ? (
        <p className="portal-muted">There are no applications here.</p>
      ) : (
        <div className="portal-table-wrap">
          <table className="portal-table">
            <thead><tr><th>Applicant</th><th>Status</th><th>Course</th><th>Fee</th><th>Phone</th><th>Sent</th></tr></thead>
            <tbody>
              {shown.map((a) => (
                <tr key={a.id}>
                  <td><Link to={`/portal/applications/${a.id}`}>{a.name}</Link><br /><small className="portal-muted">{a.number}</small></td>
                  <td><span className={statusClass[a.status]}>{officeStatus[a.status]}</span></td>
                  <td>{a.programme}<br /><small className="portal-muted">{a.intake}</small></td>
                  <td>{a.feePaid ? "Paid" : "Not paid"}</td>
                  <td>{a.phone}</td>
                  <td>{formatDate(a.sentAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export default Applications;
