// Admin: the college's departments. Every programme belongs to one.
import { useEffect, useState, type FormEvent } from "react";
import { api } from "../../api/client";
import type { Department } from "../../api/types";
import { errorText } from "../../utils/errors";

const Departments = () => {
  const [departments, setDepartments] = useState<Department[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  // The form adds a department, or renames the one being edited.
  const [editing, setEditing] = useState<Department | null>(null);
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);

  const load = () => api<{ departments: Department[] }>("/departments").then((data) => setDepartments(data.departments));

  useEffect(() => {
    api<{ departments: Department[] }>("/departments")
      .then((data) => setDepartments(data.departments))
      .catch((err) => setError(errorText(err, "Could not load the departments.")))
      .finally(() => setLoading(false));
  }, []);

  const edit = (department: Department | null) => {
    setEditing(department);
    setName(department?.name ?? "");
    setMessage("");
    setError("");
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const path = editing ? `/departments/${editing.id}` : "/departments";
      const data = await api<{ message: string }>(path, { method: editing ? "PATCH" : "POST", body: { name } });
      edit(null);
      setMessage(data.message);
      await load();
    } catch (err) {
      setError(errorText(err, "Could not save the department."));
    } finally {
      setSaving(false);
    }
  };

  const remove = async (department: Department) => {
    if (!window.confirm(`Delete the department ${department.name}?`)) return;
    edit(null);
    try {
      const data = await api<{ message: string }>(`/departments/${department.id}`, { method: "DELETE" });
      setMessage(data.message);
      await load();
    } catch (err) {
      setError(errorText(err, "Could not delete the department."));
    }
  };

  return (
    <div>
      <div className="portal-heading">
        <h2>Departments</h2>
      </div>

      <form className="portal-toolbar" onSubmit={handleSubmit}>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Hospitality and Tourism"
          aria-label={editing ? `New name for ${editing.name}` : "New department's name"}
          required
        />
        <button className="portal-button" type="submit" disabled={saving}>
          {editing ? "Save name" : "Add department"}
        </button>
        {editing && (
          <button className="portal-button portal-button--light" type="button" onClick={() => edit(null)}>
            Cancel
          </button>
        )}
      </form>

      {error && <p className="portal-error" role="alert">{error}</p>}
      {message && <p className="portal-success" role="status">{message}</p>}

      {loading ? (
        <p className="portal-muted">Loading departments…</p>
      ) : departments.length === 0 ? (
        <p className="portal-muted">No departments yet. Add one, then add its programmes.</p>
      ) : (
        <div className="portal-table-wrap">
          <table className="portal-table">
            <thead>
              <tr>
                <th>Department</th>
                <th>Programmes</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {departments.map((d) => (
                <tr key={d.id} className={editing?.id === d.id ? "is-selected" : undefined}>
                  <td>{d.name}</td>
                  <td>{d.programmeCount}</td>
                  <td className="portal-table__actions">
                    <button type="button" onClick={() => edit(d)}>Rename</button>
                    <button type="button" className="danger" onClick={() => remove(d)}>Delete</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export default Departments;
