// One programme: its details, and its units grouped by module. Admins edit both here.
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { api } from "../../api/client";
import type { Department, Programme, Unit } from "../../api/types";
import { useAuth } from "../../auth/authContext";
import { errorText } from "../../utils/errors";
import ProgrammeForm from "./ProgrammeForm";
import UnitForm from "./UnitForm";
import { durationName, kindName, levelName, moduleName } from "./programmeOptions";

type ProgrammeData = { programme: Programme; units: Unit[] };

const ProgrammePage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";

  const [data, setData] = useState<ProgrammeData | null>(null);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  // Which form is open: the programme's, a new unit's, or that of the unit being edited.
  const [form, setForm] = useState<"programme" | "new-unit" | Unit | null>(null);

  useEffect(() => {
    api<ProgrammeData>(`/programmes/${id}`)
      .then(setData)
      .catch((err) => setError(errorText(err, "Could not load the programme.")));
  }, [id]);

  useEffect(() => {
    if (!isAdmin) return;
    api<{ departments: Department[] }>("/departments")
      .then((result) => setDepartments(result.departments))
      .catch(() => setDepartments([]));
  }, [isAdmin]);

  const openForm = (which: typeof form) => {
    setForm(which);
    setMessage("");
    setError("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSaved = (savedMessage: string) => {
    setForm(null);
    setMessage(savedMessage);
    api<ProgrammeData>(`/programmes/${id}`)
      .then(setData)
      .catch((err) => setError(errorText(err, "Could not load the programme.")));
  };

  const deleteUnit = async (unit: Unit) => {
    if (!window.confirm(`Delete ${unit.name}? Its trainers in every cohort are removed too.`)) return;
    setMessage("");
    setError("");
    try {
      const result = await api<{ message: string }>(`/units/${unit.id}`, { method: "DELETE" });
      handleSaved(result.message);
    } catch (err) {
      setError(errorText(err, "Could not delete the unit."));
    }
  };

  const deleteProgramme = async () => {
    if (!data) return;
    const count = data.units.length;
    const units = count === 0 ? "" : count === 1 ? " and its 1 unit" : ` and its ${count} units`;
    if (!window.confirm(`Delete ${data.programme.name}${units}? This cannot be undone.`)) return;
    setMessage("");
    setError("");
    try {
      await api(`/programmes/${id}`, { method: "DELETE" });
      navigate("/portal/programmes");
    } catch (err) {
      setError(errorText(err, "Could not delete the programme."));
    }
  };

  const back = <p><Link to="/portal/programmes">← All programmes</Link></p>;
  if (!data) {
    return (
      <div>
        {back}
        {error ? <p className="portal-error" role="alert">{error}</p> : <p className="portal-muted">Loading programme…</p>}
      </div>
    );
  }

  const { programme, units } = data;
  const facts = [programme.code, programme.departmentName, levelName(programme), durationName(programme.durationMonths)];

  return (
    <div>
      {back}
      <div className="portal-heading">
        <h2>
          {programme.name} {!programme.isActive && <span className="portal-status">Not offered</span>}
        </h2>
        {isAdmin && !form && (
          <div className="portal-form__actions">
            <button type="button" className="portal-button" onClick={() => openForm("new-unit")}>Add unit</button>
            <button type="button" className="portal-button portal-button--light" onClick={() => openForm("programme")}>
              Edit programme
            </button>
          </div>
        )}
      </div>
      <p className="portal-muted">{facts.filter(Boolean).join(" · ")}</p>

      {form === "programme" ? (
        <ProgrammeForm programme={programme} departments={departments} onSaved={handleSaved} onCancel={() => setForm(null)} />
      ) : form ? (
        <UnitForm
          key={form === "new-unit" ? "new" : form.id} // start fresh when switching to another unit
          programme={programme}
          unit={form === "new-unit" ? undefined : form}
          onSaved={handleSaved}
          onCancel={() => setForm(null)}
        />
      ) : null}

      {error && <p className="portal-error" role="alert">{error}</p>}
      {message && <p className="portal-success" role="status">{message}</p>}

      {programme.modules.map((_, index) => {
        const inModule = units.filter((unit) => unit.moduleNumber === index + 1);
        return (
          <section key={index}>
            <div className="portal-heading portal-heading--section">
              <h3>{moduleName(programme.modules, index + 1)}</h3>
            </div>
            {inModule.length === 0 ? (
              <p className="portal-muted">No units yet.</p>
            ) : (
              <div className="portal-table-wrap">
                <table className="portal-table">
                  <thead>
                    <tr>
                      <th>Code</th>
                      <th>Unit</th>
                      <th>Type</th>
                      <th>Hours</th>
                      <th>Assessment</th>
                      <th>Evidence</th>
                      {isAdmin && <th>Actions</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {inModule.map((unit) => (
                      <tr key={unit.id} className={form === unit ? "is-selected" : undefined}>
                        <td>{unit.code}</td>
                        <td>{unit.name}</td>
                        <td>{kindName(unit.kind)}</td>
                        <td>{unit.hours}</td>
                        <td><Link to={`/portal/units/${unit.id}/assessment`}>{isAdmin ? "Set up" : "View"}</Link></td>
                        <td><Link to={`/portal/units/${unit.id}/evidence`}>{isAdmin ? "Set up" : "View"}</Link></td>
                        {isAdmin && (
                          <td className="portal-table__actions">
                            <button type="button" onClick={() => openForm(unit)}>Edit</button>
                            <button type="button" className="danger" onClick={() => deleteUnit(unit)}>Delete</button>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        );
      })}

      {isAdmin && (
        <p className="portal-page-end">
          <button type="button" className="portal-button portal-button--light" onClick={deleteProgramme}>
            Delete this programme
          </button>
        </p>
      )}
    </div>
  );
};

export default ProgrammePage;
