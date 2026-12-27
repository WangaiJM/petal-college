// Add or edit a trainee's record.
import { useEffect, useState, type FormEvent } from "react";
import { api } from "../../api/client";
import type { Cohort, Trainee } from "../../api/types";
import { errorText } from "../../utils/errors";
import { idTypeNames, idTypes, kcseGrades, statusNames, statuses } from "./traineeOptions";

type Props = {
  trainee?: Trainee; // left out when adding
  onSaved: (message: string, newId?: string) => void;
  onCancel: () => void;
};

const TraineeForm = ({ trainee, onSaved, onCancel }: Props) => {
  // The names match the backend's. Empty text means "not known".
  const [values, setValues] = useState({
    admissionNo: trainee?.admissionNo ?? "",
    firstName: trainee?.firstName ?? "",
    middleName: trainee?.middleName ?? "",
    lastName: trainee?.lastName ?? "",
    dateOfBirth: trainee?.dateOfBirth ?? "",
    idType: trainee?.idType ?? "national-id",
    idNumber: trainee?.idNumber ?? "",
    kcseGrade: trainee?.kcseGrade ?? "",
    phone: trainee?.phone ?? "",
    email: trainee?.email ?? "",
    cohortId: trainee?.cohortId ?? "",
    admissionDate: trainee?.admissionDate ?? "",
    cdaccRegNo: trainee?.cdaccRegNo ?? "",
    status: trainee?.status ?? "active",
    completedOn: trainee?.completedOn ?? "",
    leftOn: trainee?.leftOn ?? "",
    disability: trainee?.disability ?? "",
    statusNote: trainee?.statusNote ?? "",
    contactName: trainee?.contactName ?? "",
    contactPhone: trainee?.contactPhone ?? "",
    sponsor: trainee?.sponsor ?? "",
  });
  const [cohorts, setCohorts] = useState<Cohort[] | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    api<{ cohorts: Cohort[] }>("/cohorts")
      .then((data) => setCohorts(data.cohorts))
      .catch((err) => setError(errorText(err, "Could not load the cohorts.")));
  }, []);

  const update = (field: keyof typeof values, value: string) => setValues({ ...values, [field]: value });

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      if (trainee) {
        const data = await api<{ message: string }>(`/trainees/${trainee.id}`, { method: "PATCH", body: values });
        onSaved(data.message);
      } else {
        const data = await api<{ message: string; id: string }>("/trainees", { method: "POST", body: values });
        onSaved(data.message, data.id);
      }
    } catch (err) {
      setError(errorText(err, "Could not save the trainee."));
      setSaving(false);
    }
  };

  // Finished cohorts are only offered to someone who is in one.
  const choices = (cohorts ?? []).filter((c) => c.isActive || c.id === values.cohortId);

  return (
    <form className="portal-card portal-form portal-form--grid" onSubmit={handleSubmit}>
      <h3>{trainee ? "Edit details" : "New trainee"}</h3>
      <label className="portal-field">
        Admission number
        <input value={values.admissionNo} onChange={(e) => update("admissionNo", e.target.value)} maxLength={40} required />
      </label>
      <label className="portal-field">
        First name
        <input value={values.firstName} onChange={(e) => update("firstName", e.target.value)} maxLength={60} required />
      </label>
      <label className="portal-field">
        Middle name (optional)
        <input value={values.middleName} onChange={(e) => update("middleName", e.target.value)} maxLength={60} />
      </label>
      <label className="portal-field">
        Last name
        <input value={values.lastName} onChange={(e) => update("lastName", e.target.value)} maxLength={60} required />
      </label>
      <label className="portal-field">
        Phone
        <input type="tel" value={values.phone} onChange={(e) => update("phone", e.target.value)} maxLength={30} />
      </label>
      <label className="portal-field">
        Email
        <input type="email" value={values.email} onChange={(e) => update("email", e.target.value)} />
      </label>

      <h3>College</h3>
      <label className="portal-field">
        Cohort
        <select value={values.cohortId} onChange={(e) => update("cohortId", e.target.value)} disabled={!cohorts}>
          <option value="">Not placed yet</option>
          {!cohorts && trainee?.cohortId && <option value={trainee.cohortId}>{trainee.cohortName}</option>}
          {choices.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
      </label>
      <label className="portal-field">
        Admission date
        <input type="date" value={values.admissionDate} onChange={(e) => update("admissionDate", e.target.value)} />
      </label>
      <label className="portal-field">
        CDACC registration no.
        <input value={values.cdaccRegNo} onChange={(e) => update("cdaccRegNo", e.target.value)} maxLength={40} />
      </label>
      <label className="portal-field">
        Status
        <select value={values.status} onChange={(e) => update("status", e.target.value)}>
          {statuses.map((s) => (
            <option key={s} value={s}>{statusNames[s]}</option>
          ))}
        </select>
      </label>
      {values.status === "completed" && (
        <label className="portal-field">
          Completed on (blank means today)
          <input type="date" value={values.completedOn} onChange={(e) => update("completedOn", e.target.value)} />
        </label>
      )}
      {values.status === "withdrawn" && (
        <label className="portal-field">
          Left on (blank means today)
          <input type="date" value={values.leftOn} onChange={(e) => update("leftOn", e.target.value)} />
        </label>
      )}
      <label className="portal-field">
        Note on her status
        <input
          value={values.statusNote}
          onChange={(e) => update("statusNote", e.target.value)}
          placeholder="e.g. Back in May 2027"
          maxLength={300}
        />
      </label>
      {(values.status === "completed" || values.status === "withdrawn") && (
        <p className="portal-notice portal-form__note">
          A trainee who has left can't log in. Setting her back to Active lets her in again.
        </p>
      )}

      <h3>Personal</h3>
      <label className="portal-field">
        Date of birth
        <input type="date" value={values.dateOfBirth} onChange={(e) => update("dateOfBirth", e.target.value)} />
      </label>
      <label className="portal-field">
        Kind of ID
        <select value={values.idType} onChange={(e) => update("idType", e.target.value)}>
          {idTypes.map((t) => (
            <option key={t} value={t}>{idTypeNames[t]}</option>
          ))}
        </select>
      </label>
      <label className="portal-field">
        ID number
        <input value={values.idNumber} onChange={(e) => update("idNumber", e.target.value)} maxLength={40} />
      </label>
      <label className="portal-field">
        KCSE mean grade
        <select value={values.kcseGrade} onChange={(e) => update("kcseGrade", e.target.value)}>
          <option value="">Not known</option>
          {kcseGrades.map((g) => (
            <option key={g} value={g}>{g}</option>
          ))}
        </select>
      </label>
      <label className="portal-field">
        Does she have a disability?
        <select value={values.disability} onChange={(e) => update("disability", e.target.value)}>
          <option value="">Not asked yet</option>
          <option value="no">No</option>
          <option value="yes">Yes</option>
        </select>
      </label>
      <label className="portal-field">
        Emergency contact's name
        <input value={values.contactName} onChange={(e) => update("contactName", e.target.value)} maxLength={100} />
      </label>
      <label className="portal-field">
        Emergency contact's phone
        <input type="tel" value={values.contactPhone} onChange={(e) => update("contactPhone", e.target.value)} maxLength={30} />
      </label>
      <label className="portal-field">
        Sponsor (if any)
        <input value={values.sponsor} onChange={(e) => update("sponsor", e.target.value)} maxLength={100} />
      </label>

      {error && <p className="portal-error portal-form__note" role="alert">{error}</p>}
      <div className="portal-form__actions">
        <button className="portal-button" type="submit" disabled={saving}>
          {saving ? "Saving…" : trainee ? "Save changes" : "Add trainee"}
        </button>
        <button className="portal-button portal-button--light" type="button" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
};

export default TraineeForm;
