// Admin: one assessment series. Who is on its list, who has been entered in CDACC's portal, and
// the official results.
import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { api } from "../../api/client";
import type { SeriesData } from "../../api/types";
import { errorText } from "../../utils/errors";
import { csvValue, downloadFile } from "../../utils/files";
import RegisterTable from "./RegisterTable";
import ResultsTable from "./ResultsTable";
import SeriesForm from "./SeriesForm";
import { assessmentDates, deadlineText } from "./cdaccOptions";

const SeriesPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [data, setData] = useState<SeriesData | null>(null);
  const [view, setView] = useState<"register" | "results">("register");
  const [cohortId, setCohortId] = useState("");
  const [unitCode, setUnitCode] = useState("");
  const [addFrom, setAddFrom] = useState("");
  const [editing, setEditing] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => setData(await api<SeriesData>(`/cdacc/series/${id}`)), [id]);
  useEffect(() => {
    load().catch((err) => setError(errorText(err, "Could not load the series.")));
  }, [load]);

  // Runs a change, then shows the list as it is now. Returns whether it worked.
  const change = async (path: string, method: "POST" | "PUT", body: unknown) => {
    setMessage("");
    setError("");
    try {
      const result = await api<{ message: string }>(`/cdacc/series/${id}${path}`, { method, body });
      await load();
      setMessage(result.message);
      return true;
    } catch (err) {
      setError(errorText(err, "Could not save."));
      return false;
    }
  };

  const remove = async () => {
    if (!data || !window.confirm(`Delete ${data.series.name}?`)) return;
    try {
      const result = await api<{ message: string }>(`/cdacc/series/${id}`, { method: "DELETE" });
      navigate("/portal/cdacc", { state: { message: result.message } });
    } catch (err) {
      setError(errorText(err, "Could not delete the series."));
    }
  };

  const download = async (only: "" | "to-register") => {
    setError("");
    try {
      const file = await api<{ header: string[]; rows: string[][] }>(`/cdacc/series/${id}/export?cohortId=${cohortId}&only=${only}`);
      const text = [file.header, ...file.rows].map((row) => row.map(csvValue).join(",")).join("\r\n");
      downloadFile(`cdacc-${data?.series.name}.csv`.replace(/[^A-Za-z0-9.-]+/g, "-"), text, "text/csv");
    } catch (err) {
      setError(errorText(err, "Could not download the list."));
    }
  };

  const back = <p><Link to="/portal/cdacc">← All series</Link></p>;
  if (!data) {
    return (
      <div>
        {back}
        {error ? <p className="portal-error" role="alert">{error}</p> : <p className="portal-muted">Loading series…</p>}
      </div>
    );
  }

  const { series, today } = data;
  const isOpen = series.closes >= today;
  const cohorts = [...new Map(data.rows.map((r) => [r.cohortId, r.cohortName]))];
  const inCohort = data.rows.filter((r) => !cohortId || r.cohortId === cohortId);
  const units = [...new Map(inCohort.map((r) => [r.unitCode, r.unitName]))].sort((a, b) => a[0].localeCompare(b[0]));
  // The unit picked may not be in the cohort picked afterwards.
  const unitShown = units.some(([code]) => code === unitCode) ? unitCode : "";
  const rows = inCohort.filter((r) => !unitShown || r.unitCode === unitShown);
  const registered = rows.filter((r) => r.registeredOn);
  const toRegister = inCohort.filter((r) => !r.registeredOn).length;

  return (
    <div>
      {back}
      <div className="portal-heading">
        <h2>{series.name}</h2>
        {!editing && <button type="button" className="portal-button portal-button--light" onClick={() => { setEditing(true); setMessage(""); }}>Edit series</button>}
      </div>
      <p className="portal-muted">
        {[`Registration: ${deadlineText(series, today)}`, series.starts && `Assessment: ${assessmentDates(series)}`, series.note].filter(Boolean).join(" · ")}
      </p>
      {editing && (
        <SeriesForm
          series={series}
          onSaved={(savedMessage) => {
            setEditing(false);
            setMessage(savedMessage);
            load().catch((err) => setError(errorText(err, "Could not load the series.")));
          }}
          onCancel={() => setEditing(false)}
        />
      )}
      {error && <p className="portal-error" role="alert">{error}</p>}
      {message && <p className="portal-success" role="status">{message}</p>}

      {isOpen ? (
        <div className="portal-toolbar">
          <select aria-label="Cohort to add trainees from" value={addFrom} onChange={(e) => setAddFrom(e.target.value)}>
            <option value="">Add trainees from…</option>
            {data.cohorts.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          {addFrom && <Link className="portal-button" to={`/portal/cohorts/${addFrom}/cdacc?series=${series.id}`}>Pick trainees</Link>}
        </div>
      ) : (
        <p className="portal-notice">Registration has closed, so nobody can be added. If CDACC extended it, edit the series and change the last day.</p>
      )}

      {data.rows.length === 0 ? (
        <p className="portal-muted">Nobody has been added yet.</p>
      ) : (
        <>
          <div className="filter-pills">
            <button type="button" className={view === "register" ? "is-active" : undefined} aria-pressed={view === "register"} onClick={() => setView("register")}>Registration</button>
            <button type="button" className={view === "results" ? "is-active" : undefined} aria-pressed={view === "results"} onClick={() => setView("results")}>Official results</button>
          </div>
          <div className="portal-toolbar">
            <select aria-label="Cohort" value={cohortId} onChange={(e) => setCohortId(e.target.value)}>
              <option value="">All cohorts</option>
              {cohorts.map(([value, name]) => <option key={value} value={value}>{name}</option>)}
            </select>
            <select aria-label="Unit" value={unitShown} onChange={(e) => setUnitCode(e.target.value)}>
              <option value="">All units</option>
              {units.map(([code, name]) => <option key={code} value={code}>{name} ({code})</option>)}
            </select>
          </div>
          {view === "register" ? (
            <>
              <p>
                Type the list into CDACC's own portal, then tick the rows here and mark them as registered. Download it:{" "}
                {toRegister > 0 && <><button type="button" className="link-button" onClick={() => download("to-register")}>{toRegister} still to register</button>{" · "}</>}
                <button type="button" className="link-button" onClick={() => download("")}>all {inCohort.length}</button>
                <br />
                <small className="portal-muted">The file holds ID numbers. Delete it once you have finished with it. Excel drops a 0 at the start of a number, so check phone and ID numbers against her record.</small>
              </p>
              <RegisterTable key={cohortId + unitShown} rows={rows} today={today} onChange={change} />
            </>
          ) : registered.length === 0 ? (
            <p className="portal-muted">Results can be entered once trainees are marked as registered.</p>
          ) : (
            <ResultsTable key={cohortId + unitShown} rows={registered} today={today} onChange={change} />
          )}
        </>
      )}

      {data.rows.length === 0 && (
        <p className="portal-page-end">
          <button type="button" className="portal-button portal-button--light" onClick={remove}>Delete this series</button>
        </p>
      )}
    </div>
  );
};

export default SeriesPage;
