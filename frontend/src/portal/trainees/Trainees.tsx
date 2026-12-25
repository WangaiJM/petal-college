// The list of trainees, with filters. Admins can add them; staff can search and look.
import { useEffect, useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router";
import { api } from "../../api/client";
import type { Cohort, Trainee } from "../../api/types";
import { useAuth } from "../../auth/authContext";
import { errorText } from "../../utils/errors";
import Avatar from "../Avatar";
import TraineeForm from "./TraineeForm";
import { fullName, statusNames, statuses } from "./traineeOptions";
import { traineePhotoUrl } from "./traineePhoto";

const Trainees = () => {
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";
  const navigate = useNavigate();
  // A message passed from another page, e.g. after deleting a trainee.
  const message = (useLocation().state as { message?: string } | null)?.message;

  // The filters live in the address, so Back returns to the same list. "any" status shows everyone.
  const [params, setParams] = useSearchParams();
  const cohortId = params.get("cohortId") ?? "";
  const status = params.get("status") ?? "active";
  const search = params.get("search") ?? "";
  const listPath = `/trainees?${new URLSearchParams({ cohortId, status: status === "any" ? "" : status, search })}`;

  // Kept with the address it answers, so a slow old answer never shows under new filters.
  const [result, setResult] = useState<{ path: string; trainees: Trainee[]; error: string } | null>(null);
  const [cohorts, setCohorts] = useState<Cohort[]>([]);
  const [typed, setTyped] = useState(search);
  const [formOpen, setFormOpen] = useState(false);

  useEffect(() => {
    let current = true;
    api<{ trainees: Trainee[] }>(listPath)
      .then((data) => current && setResult({ path: listPath, trainees: data.trainees, error: "" }))
      .catch((err) => current && setResult({ path: listPath, trainees: [], error: errorText(err, "Could not load the trainees.") }));
    return () => {
      current = false;
    };
  }, [listPath]);

  useEffect(() => {
    api<{ cohorts: Cohort[] }>("/cohorts")
      .then((data) => setCohorts(data.cohorts))
      .catch(() => setCohorts([]));
  }, []);

  const setFilter = (name: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(name, value);
    else next.delete(name);
    setParams(next, { replace: true });
  };

  const handleSearch = (event: FormEvent) => {
    event.preventDefault();
    setFilter("search", typed.trim());
  };

  const loading = result?.path !== listPath;
  const trainees = loading ? [] : result.trainees;

  return (
    <div>
      <div className="portal-heading">
        <h2>Trainees</h2>
        {isAdmin && !formOpen && (
          <div className="portal-form__actions">
            <button type="button" className="portal-button" onClick={() => setFormOpen(true)}>Add trainee</button>
            <Link to="/portal/trainees/import" className="portal-button portal-button--light">Import</Link>
          </div>
        )}
      </div>

      {formOpen && (
        <TraineeForm
          onSaved={(savedMessage, newId) => navigate(`/portal/trainees/${newId}`, { state: { message: savedMessage } })}
          onCancel={() => setFormOpen(false)}
        />
      )}

      <form className="portal-toolbar" onSubmit={handleSearch}>
        <select value={cohortId} onChange={(e) => setFilter("cohortId", e.target.value)} aria-label="Filter by cohort">
          <option value="">All cohorts</option>
          <option value="none">Not placed yet</option>
          {cohorts.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
        <select value={status} onChange={(e) => setFilter("status", e.target.value)} aria-label="Filter by status">
          {statuses.map((s) => (
            <option key={s} value={s}>{statusNames[s]}</option>
          ))}
          <option value="any">Any status</option>
        </select>
        <input
          type="search"
          placeholder="Search name or admission no."
          aria-label="Search name or admission no."
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
        />
        <button className="portal-button portal-button--light" type="submit">Search</button>
      </form>

      {message && <p className="portal-success" role="status">{message}</p>}

      {loading ? (
        <p className="portal-muted">Loading trainees…</p>
      ) : result.error ? (
        <p className="portal-error" role="alert">{result.error}</p>
      ) : trainees.length === 0 ? (
        <p className="portal-muted">No trainees found.</p>
      ) : (
        <>
          <p className="portal-muted">{trainees.length} {trainees.length === 1 ? "trainee" : "trainees"}</p>
          <div className="portal-table-wrap">
            <table className="portal-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Admission no.</th>
                  <th>Cohort</th>
                  <th>Phone</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {trainees.map((t) => (
                  <tr key={t.id}>
                    <td>
                      <span className="user-name-cell">
                        <Avatar name={fullName(t)} className="user-avatar" photoUrl={traineePhotoUrl(t.photo)} />
                        <Link to={`/portal/trainees/${t.id}`} className="text-link">{fullName(t)}</Link>
                      </span>
                    </td>
                    <td>{t.admissionNo}</td>
                    <td>{t.cohortName ?? <span className="portal-muted">Not placed yet</span>}</td>
                    <td>{t.phone}</td>
                    <td>
                      <span className={`portal-status${t.status === "active" ? " portal-status--live" : ""}`}>{statusNames[t.status]}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
};

export default Trainees;
