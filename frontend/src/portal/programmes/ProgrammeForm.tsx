// Add or edit a programme, including its modules.
import { useState, type FormEvent } from "react";
import { api } from "../../api/client";
import type { Department, Programme, ProgrammeType } from "../../api/types";
import { errorText } from "../../utils/errors";
import { cdaccLevels, maxModules, programmeTypes } from "./programmeOptions";

type Props = {
  programme?: Programme; // left out when adding
  departments: Department[];
  onSaved: (message: string) => void;
  onCancel: () => void;
};

const ProgrammeForm = ({ programme, departments, onSaved, onCancel }: Props) => {
  const [name, setName] = useState(programme?.name ?? "");
  const [code, setCode] = useState(programme?.code ?? "");
  const [departmentId, setDepartmentId] = useState(programme?.departmentId ?? "");
  const [type, setType] = useState<ProgrammeType>(programme?.type ?? "cdacc");
  const [level, setLevel] = useState(String(programme?.level ?? ""));
  const [months, setMonths] = useState(String(programme?.durationMonths ?? ""));
  const [modules, setModules] = useState<string[]>(programme?.modules ?? [""]);
  const [isActive, setIsActive] = useState(programme?.isActive ?? true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const body = {
        name,
        code,
        departmentId,
        type,
        level: type === "cdacc" && level ? Number(level) : undefined,
        durationMonths: months ? Number(months) : undefined,
        modules,
        isActive,
      };
      const path = programme ? `/programmes/${programme.id}` : "/programmes";
      const data = await api<{ message: string }>(path, { method: programme ? "PATCH" : "POST", body });
      onSaved(data.message);
    } catch (err) {
      setError(errorText(err, "Could not save the programme."));
      setSaving(false);
    }
  };

  return (
    <form className="portal-card portal-form portal-form--grid" onSubmit={handleSubmit}>
      <h3>{programme ? "Edit programme" : "New programme"}</h3>
      <label className="portal-field">
        Name
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Diploma in ICT" required />
      </label>
      <label className="portal-field">
        Short code
        <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="e.g. ICT6" maxLength={20} required />
      </label>
      <label className="portal-field">
        Department
        <select value={departmentId} onChange={(e) => setDepartmentId(e.target.value)} required>
          <option value="">Choose…</option>
          {departments.map((d) => (
            <option key={d.id} value={d.id}>{d.name}</option>
          ))}
        </select>
      </label>
      <label className="portal-field">
        Type
        <select value={type} onChange={(e) => setType(e.target.value as ProgrammeType)}>
          {programmeTypes.map((t) => (
            <option key={t.value} value={t.value}>{t.label}</option>
          ))}
        </select>
      </label>
      {type === "cdacc" && (
        <label className="portal-field">
          CDACC level
          <select value={level} onChange={(e) => setLevel(e.target.value)} required>
            <option value="">Choose…</option>
            {cdaccLevels.map((l) => (
              <option key={l} value={l}>Level {l}</option>
            ))}
          </select>
        </label>
      )}
      <label className="portal-field">
        Length in months (optional)
        <input type="number" min={1} max={120} value={months} onChange={(e) => setMonths(e.target.value)} />
      </label>

      <h3>Modules</h3>
      {modules.map((moduleTitle, index) => (
        // Modules are only added or removed at the end, so their position identifies them.
        <label key={index} className="portal-field">
          Module {index + 1}
          <input
            value={moduleTitle}
            onChange={(e) => setModules(modules.map((m, i) => (i === index ? e.target.value : m)))}
            placeholder="Name (optional)"
            maxLength={100}
          />
        </label>
      ))}
      <div className="portal-form__actions portal-form__note">
        <button
          type="button"
          className="portal-button portal-button--light"
          onClick={() => setModules([...modules, ""])}
          disabled={modules.length >= maxModules}
        >
          Add a module
        </button>
        {modules.length > 1 && (
          <button type="button" className="portal-button portal-button--light" onClick={() => setModules(modules.slice(0, -1))}>
            Remove module {modules.length}
          </button>
        )}
      </div>

      <label className="portal-field portal-field--inline portal-form__note">
        <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
        The college offers this programme now
      </label>

      {error && <p className="portal-error portal-form__note" role="alert">{error}</p>}
      <div className="portal-form__actions">
        <button className="portal-button" type="submit" disabled={saving}>
          {saving ? "Saving…" : programme ? "Save changes" : "Add programme"}
        </button>
        <button className="portal-button portal-button--light" type="button" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
};

export default ProgrammeForm;
