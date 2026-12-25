// The application form. After sending, she goes on to her own page to add documents.
import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router";
import { api, ApiRequestError } from "../../api/client";
import type { ApplicationFormData } from "../../api/types";
import { COLLEGE_PHONE, COLLEGE_PHONE_LINK } from "../../utils/college";
import { idTypeNames, idTypes, kcseGrades } from "../../portal/trainees/traineeOptions";

type Props = { form: ApplicationFormData };

const ApplyForm = ({ form }: Props) => {
  const navigate = useNavigate();
  const [values, setValues] = useState({
    programmeId: "",
    firstName: "",
    middleName: "",
    lastName: "",
    dateOfBirth: "",
    idType: "birth-certificate",
    idNumber: "",
    phone: "",
    email: "",
    kcseGrade: "",
    otherQualification: "",
    contactName: "",
    contactPhone: "",
    sponsor: "",
    comment: "",
  });
  const [intake, setIntake] = useState(0); // its place in the list
  const [consent, setConsent] = useState(false);
  const [sending, setSending] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);

  const update = (field: keyof typeof values, value: string) => setValues({ ...values, [field]: value });

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSending(true);
    setErrors([]);
    try {
      const { month, year } = form.intakes[intake];
      const { key } = await api<{ key: string }>("/applications", { method: "POST", body: { ...values, kcseGrade: values.kcseGrade === "none" ? "" : values.kcseGrade, intake: { month, year }, consent } });
      navigate(`/application#${key}`, { state: { justSent: true } });
      window.scrollTo(0, 0);
    } catch (err) {
      const details = err instanceof ApiRequestError ? err.details.map((d) => d.message) : [];
      setErrors(details.length > 0 ? details : [err instanceof Error ? err.message : "Your application could not be sent."]);
      setSending(false);
    }
  };

  // The lengths match the backend's checks (backend/src/modules/applications/applications.routes.ts).
  return (
    <form className="apply__form" onSubmit={handleSubmit}>
      <h3>Course</h3>
      <label>
        Course
        <select value={values.programmeId} onChange={(e) => update("programmeId", e.target.value)} required>
          <option value="">Pick a course</option>
          {form.programmes.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      </label>
      <label>
        Intake
        <select value={intake} onChange={(e) => setIntake(Number(e.target.value))}>
          {form.intakes.map((i, index) => <option key={i.name} value={index}>{i.name}</option>)}
        </select>
      </label>

      <h3>About you</h3>
      <label>
        First name
        <input autoComplete="given-name" value={values.firstName} onChange={(e) => update("firstName", e.target.value)} maxLength={60} required />
      </label>
      <label>
        Middle name (optional)
        <input autoComplete="additional-name" value={values.middleName} onChange={(e) => update("middleName", e.target.value)} maxLength={60} />
      </label>
      <label>
        Last name
        <input autoComplete="family-name" value={values.lastName} onChange={(e) => update("lastName", e.target.value)} maxLength={60} required />
      </label>
      <label>
        Date of birth
        <input type="date" autoComplete="bday" value={values.dateOfBirth} onChange={(e) => update("dateOfBirth", e.target.value)} required />
      </label>
      <label>
        Kind of ID
        <select value={values.idType} onChange={(e) => update("idType", e.target.value)}>
          {idTypes.map((t) => <option key={t} value={t}>{idTypeNames[t]}</option>)}
        </select>
      </label>
      <label>
        {values.idType === "birth-certificate" ? "Birth certificate number" : "ID number"}
        <input value={values.idNumber} onChange={(e) => update("idNumber", e.target.value)} maxLength={40} required />
      </label>
      <label>
        Phone
        <input type="tel" autoComplete="tel" value={values.phone} onChange={(e) => update("phone", e.target.value)} maxLength={20} required />
      </label>
      <label>
        Email (optional)
        <input type="email" autoComplete="email" value={values.email} onChange={(e) => update("email", e.target.value)} maxLength={254} />
      </label>

      <h3>Education</h3>
      <label>
        KCSE mean grade
        <select value={values.kcseGrade} onChange={(e) => update("kcseGrade", e.target.value)} required>
          <option value="">Pick one</option>
          <option value="none">I have no KCSE result</option>
          {kcseGrades.map((g) => <option key={g} value={g}>{g}</option>)}
        </select>
      </label>
      <label>
        Other certificates (optional)
        <input value={values.otherQualification} onChange={(e) => update("otherQualification", e.target.value)} placeholder="e.g. KCPE 2023, craft certificate" maxLength={200} />
      </label>

      <h3>Parent, guardian or other contact</h3>
      <label>
        Name
        <input value={values.contactName} onChange={(e) => update("contactName", e.target.value)} maxLength={100} required />
      </label>
      <label>
        Phone
        <input type="tel" value={values.contactPhone} onChange={(e) => update("contactPhone", e.target.value)} maxLength={20} required />
      </label>
      <label>
        Sponsor, if someone else will pay (optional)
        <input value={values.sponsor} onChange={(e) => update("sponsor", e.target.value)} maxLength={100} />
      </label>

      <label className="apply__wide">
        Anything we should know (optional)
        <textarea rows={4} value={values.comment} onChange={(e) => update("comment", e.target.value)} maxLength={1000} />
      </label>
      <label className="apply__wide apply__consent">
        <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} required />
        <span>I agree that the college keeps these details and my documents to decide on my application and, if I join, for my studies. If I am under 18, my parent or guardian agrees too.</span>
      </label>

      {errors.length > 0 && (
        <div className="apply__error apply__wide" role="alert">
          <p>Your application was not sent.</p>
          {errors.map((error) => <p key={error}>{error}</p>)}
          <p>You can also call <a href={COLLEGE_PHONE_LINK}>{COLLEGE_PHONE}</a>.</p>
        </div>
      )}
      <button type="submit" className="apply__button" disabled={sending}>{sending ? "Sending…" : "Send application"}</button>
    </form>
  );
};

export default ApplyForm;
