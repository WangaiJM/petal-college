// What the annual return asks about each staff member. Each choice is saved as it is made.
import { useEffect, useState } from "react";
import { api } from "../../api/client";
import type { StaffDetail } from "../../api/types";
import { errorText } from "../../utils/errors";
import { genders, qualifications, yesNo } from "./reportOptions";

type Field = "gender" | "qualification" | "disability";
const fields: { key: Field; label: string; options: { value: string; label: string }[] }[] = [
  { key: "gender", label: "Gender", options: genders },
  { key: "qualification", label: "Highest qualification", options: qualifications },
  { key: "disability", label: "Disability", options: yesNo },
];

const StaffDetails = () => {
  const [staff, setStaff] = useState<StaffDetail[] | null>(null);
  const [saving, setSaving] = useState(""); // whose row
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    api<{ staff: StaffDetail[] }>("/reports/staff")
      .then((data) => setStaff(data.staff))
      .catch((err) => setError(errorText(err, "Could not load the staff.")));
  }, []);

  const change = async (person: StaffDetail, field: Field, value: string) => {
    const next = { ...person, [field]: value } as StaffDetail;
    setSaving(person.id);
    setMessage("");
    setError("");
    try {
      const { gender, qualification, disability } = next;
      const data = await api<{ message: string }>(`/reports/staff/${person.id}`, { method: "PUT", body: { gender, qualification, disability } });
      setStaff((all) => all && all.map((s) => (s.id === person.id ? next : s)));
      setMessage(data.message);
    } catch (err) {
      setError(errorText(err, "Could not save. Try again."));
    }
    setSaving("");
  };

  return (
    <div>
      <div className="portal-heading"><h2>Staff Details</h2></div>
      <p>For the annual return only, and seen only by admins. Staff are those with a portal login. A choice is saved at once.</p>
      {error && <p className="portal-error" role="alert">{error}</p>}
      {message && <p className="portal-success" role="status">{message}</p>}
      {!staff ? (
        !error && <p className="portal-muted">Loading staff…</p>
      ) : staff.length === 0 ? (
        <p className="portal-muted">No staff accounts yet. Add them on the Users page.</p>
      ) : (
        <div className="portal-table-wrap">
          <table className="portal-table staff-details">
            <thead><tr><th>Name</th>{fields.map((f) => <th key={f.key}>{f.label}</th>)}</tr></thead>
            <tbody>
              {staff.map((person) => (
                <tr key={person.id}>
                  <td>{person.name}<br /><small className="portal-muted">{[person.position, person.trains && "has units to train"].filter(Boolean).join(" · ")}</small></td>
                  {fields.map((f) => (
                    <td key={f.key}>
                      <select aria-label={`${f.label}, ${person.name}`} value={person[f.key]} disabled={saving === person.id} onChange={(e) => change(person, f.key, e.target.value)}>
                        {f.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                      </select>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export default StaffDetails;
