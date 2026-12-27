// One graduate: how to reach her, what she said each time, and a form for the next time.
import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router";
import { api } from "../../api/client";
import type { FollowUp, GraduateData } from "../../api/types";
import { formatDate } from "../../utils/date";
import { errorText } from "../../utils/errors";
import FollowUpForm from "./FollowUpForm";
import { situationNames, workText } from "./graduateOptions";

const GraduatePage = () => {
  const { id } = useParams();
  const [data, setData] = useState<GraduateData | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => setData(await api<GraduateData>(`/graduates/${id}`)), [id]);
  useEffect(() => {
    load().catch((err) => setError(errorText(err, "Could not load the graduate.")));
  }, [load]);

  const changed = (text: string) => {
    setMessage(text);
    setError("");
    load().catch((err) => setError(errorText(err, "Saved, but the page could not be reloaded.")));
  };

  const remove = async (entry: FollowUp) => {
    if (!window.confirm(`Delete the entry of ${formatDate(entry.date)}?`)) return;
    try {
      changed((await api<{ message: string }>(`/graduates/${id}/follow-ups/${entry.id}`, { method: "DELETE" })).message);
    } catch (err) {
      setError(errorText(err, "Could not delete the entry."));
    }
  };

  const g = data?.graduate;
  const details: [string, string | undefined][] = g ? [["Admission no.", g.admissionNo], ["Programme", g.programmeName], ["Completed on", formatDate(g.completedOn)], ["Phone", g.phone], ["Email", g.email]] : [];

  return (
    <div>
      <p><Link to="/portal/graduates">← All graduates</Link></p>
      {error && <p className="portal-error" role="alert">{error}</p>}
      {message && <p className="portal-success" role="status">{message}</p>}
      {!data || !g ? (
        !error && <p className="portal-muted">Loading the graduate…</p>
      ) : (
        <>
          <div className="portal-heading"><h2>{g.name}</h2></div>
          <section className="portal-card">
            <dl className="details-list">
              {details.filter(([, value]) => value).map(([label, value]) => (
                <div key={label} className="details-list__row"><dt>{label}</dt><dd>{value}</dd></div>
              ))}
            </dl>
            <p><Link to={`/portal/trainees/${g.id}`}>Her college record</Link></p>
          </section>
          {data.canManage && <FollowUpForm key={data.entries[0]?.id ?? "first"} data={data} onSaved={changed} />}
          <div className="portal-heading portal-heading--section"><h3>What she said</h3></div>
          {data.entries.length === 0 ? (
            <p className="portal-muted">Nobody has asked her yet.</p>
          ) : (
            <div className="portal-table-wrap">
              <table className="portal-table">
                <thead><tr><th>Date</th><th>What she does</th><th>Note</th><th>Recorded by</th>{data.canManage && <th>Actions</th>}</tr></thead>
                <tbody>
                  {data.entries.map((e) => (
                    <tr key={e.id}>
                      <td className="nowrap">{formatDate(e.date)}</td>
                      <td>{situationNames[e.situation]}<br /><small className="portal-muted">{workText(e)}</small></td>
                      <td>{e.note}</td>
                      <td>{e.recordedByName ?? "–"}</td>
                      {data.canManage && <td className="portal-table__actions"><button type="button" className="danger" onClick={() => remove(e)}>Delete</button></td>}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default GraduatePage;
