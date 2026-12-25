// Admin: CDACC's assessment series, with how far registration and results have come in each.
import { useCallback, useEffect, useState } from "react";
import { Link, useLocation } from "react-router";
import { api } from "../../api/client";
import type { SeriesListItem } from "../../api/types";
import { errorText } from "../../utils/errors";
import SeriesForm from "./SeriesForm";
import { assessmentDates, closesSoon, deadlineText } from "./cdaccOptions";

type ListData = { today: string; series: SeriesListItem[] };

const SeriesList = () => {
  const passedMessage = (useLocation().state as { message?: string } | null)?.message ?? "";
  const [data, setData] = useState<ListData | null>(null);
  const [adding, setAdding] = useState(false);
  const [message, setMessage] = useState(passedMessage);
  const [error, setError] = useState("");

  const load = useCallback(async () => setData(await api<ListData>("/cdacc/series")), []);
  useEffect(() => {
    load().catch((err) => setError(errorText(err, "Could not load the series.")));
  }, [load]);

  const handleSaved = (savedMessage: string) => {
    setAdding(false);
    setMessage(savedMessage);
    load().catch((err) => setError(errorText(err, "Could not load the series.")));
  };

  return (
    <div>
      <div className="portal-heading">
        <h2>Assessment Series</h2>
        {!adding && <button type="button" className="portal-button" onClick={() => { setAdding(true); setMessage(""); }}>Add a series</button>}
      </div>
      <p className="portal-muted">Copy the dates from CDACC's notice for each series. They can be changed if CDACC moves them.</p>
      {error && <p className="portal-error" role="alert">{error}</p>}
      {message && <p className="portal-success" role="status">{message}</p>}
      {adding && <SeriesForm onSaved={handleSaved} onCancel={() => setAdding(false)} />}
      {!data ? (
        !error && <p className="portal-muted">Loading series…</p>
      ) : data.series.length === 0 ? (
        <p className="portal-muted">There are no series yet.</p>
      ) : (
        <div className="portal-table-wrap">
          <table className="portal-table">
            <thead><tr><th>Series</th><th>Registration</th><th>To register</th><th>Awaiting results</th><th>Results in</th></tr></thead>
            <tbody>
              {data.series.map((s) => (
                <tr key={s.id}>
                  <td>
                    <Link to={`/portal/cdacc/${s.id}`}>{s.name}</Link>
                    {s.starts && <><br /><small className="portal-muted">Assessment: {assessmentDates(s)}</small></>}
                  </td>
                  <td>
                    {closesSoon(s, data.today)
                      ? <span className="portal-status portal-status--failed">{deadlineText(s, data.today)}</span>
                      : deadlineText(s, data.today)}
                  </td>
                  <td>{s.toRegister}</td>
                  <td>{s.awaiting}</td>
                  <td>{s.results}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export default SeriesList;
