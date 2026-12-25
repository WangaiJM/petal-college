// The courses the college teaches. Admins add them here; staff can look.
import { useEffect, useState } from "react";
import { Link } from "react-router";
import { api } from "../../api/client";
import type { Department, ProgrammeRow } from "../../api/types";
import { useAuth } from "../../auth/authContext";
import { errorText } from "../../utils/errors";
import ProgrammeForm from "./ProgrammeForm";
import { durationName, levelName } from "./programmeOptions";

const Programmes = () => {
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";

  const [programmes, setProgrammes] = useState<ProgrammeRow[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [departmentFilter, setDepartmentFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [formOpen, setFormOpen] = useState(false);

  useEffect(() => {
    Promise.all([api<{ programmes: ProgrammeRow[] }>("/programmes"), api<{ departments: Department[] }>("/departments")])
      .then(([programmeData, departmentData]) => {
        setProgrammes(programmeData.programmes);
        setDepartments(departmentData.departments);
      })
      .catch((err) => setError(errorText(err, "Could not load the programmes.")))
      .finally(() => setLoading(false));
  }, []);

  const handleSaved = (savedMessage: string) => {
    setFormOpen(false);
    setMessage(savedMessage);
    api<{ programmes: ProgrammeRow[] }>("/programmes")
      .then((data) => setProgrammes(data.programmes))
      .catch((err) => setError(errorText(err, "Could not load the programmes.")));
  };

  const shown = departmentFilter ? programmes.filter((p) => p.departmentId === departmentFilter) : programmes;

  return (
    <div>
      <div className="portal-heading">
        <h2>Programmes</h2>
        {isAdmin && !formOpen && departments.length > 0 && (
          <div className="portal-form__actions">
            <button type="button" className="portal-button" onClick={() => { setFormOpen(true); setMessage(""); }}>
              Add programme
            </button>
            <Link to="/portal/programmes/import" className="portal-button portal-button--light">Import units</Link>
          </div>
        )}
      </div>
      <p className="portal-muted">Open a programme to see its units.</p>

      {formOpen && <ProgrammeForm departments={departments} onSaved={handleSaved} onCancel={() => setFormOpen(false)} />}

      {departments.length > 1 && (
        <div className="portal-toolbar">
          <select value={departmentFilter} onChange={(e) => setDepartmentFilter(e.target.value)} aria-label="Filter by department">
            <option value="">All departments</option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>{d.name}</option>
            ))}
          </select>
        </div>
      )}

      {error && <p className="portal-error" role="alert">{error}</p>}
      {message && <p className="portal-success" role="status">{message}</p>}

      {loading ? (
        <p className="portal-muted">Loading programmes…</p>
      ) : error ? null : isAdmin && departments.length === 0 ? (
        <p className="portal-notice">
          Start by <Link to="/portal/departments">adding a department</Link>. Every programme belongs to one.
        </p>
      ) : shown.length === 0 ? (
        <p className="portal-muted">No programmes yet.</p>
      ) : (
        <div className="portal-table-wrap">
          <table className="portal-table">
            <thead>
              <tr>
                <th>Programme</th>
                <th>Code</th>
                <th>Department</th>
                <th>Level</th>
                <th>Length</th>
                <th>Modules</th>
                <th>Units</th>
                <th>Running cohorts</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((p) => (
                <tr key={p.id}>
                  <td>
                    <Link to={`/portal/programmes/${p.id}`}>{p.name}</Link>{" "}
                    {!p.isActive && <span className="portal-status">Not offered</span>}
                  </td>
                  <td>{p.code}</td>
                  <td>{p.departmentName}</td>
                  <td>{levelName(p)}</td>
                  <td>{durationName(p.durationMonths)}</td>
                  <td>{p.modules.length}</td>
                  <td>{p.unitCount}</td>
                  <td>{p.cohortCount}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export default Programmes;
