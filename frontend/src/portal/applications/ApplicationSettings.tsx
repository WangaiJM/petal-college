// Admin: whether the form is open, the fee, and the texts applicants read.
import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router";
import { api } from "../../api/client";
import { errorText } from "../../utils/errors";
import { formatSize } from "../../utils/files";

type Settings = { open: boolean; feeAmount: number; howToPay: string; letterText: string; limitMb: number };

const ApplicationSettings = () => {
  const [values, setValues] = useState<Settings | null>(null);
  const [used, setUsed] = useState({ files: 0, bytes: 0 });
  const [courses, setCourses] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    api<{ settings: Settings; used: { files: number; bytes: number }; courses: number }>("/applications/settings")
      .then((data) => {
        setValues(data.settings);
        setUsed(data.used);
        setCourses(data.courses);
      })
      .catch((err) => setError(errorText(err, "Could not load the settings.")));
  }, []);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setMessage("");
    setError("");
    try {
      setMessage((await api<{ message: string }>("/applications/settings", { method: "PUT", body: values })).message);
    } catch (err) {
      setError(errorText(err, "Could not save the settings."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <div className="portal-heading">
        <h2>Application Settings</h2>
      </div>
      {!values ? (
        error ? <p className="portal-error" role="alert">{error}</p> : <p className="portal-muted">Loading settings…</p>
      ) : (
        <form className="portal-card portal-form portal-form--wide" onSubmit={handleSubmit}>
          <label className="portal-field">
            Application fee (KES, 0 for none)
            <input type="number" min={0} step={1} value={values.feeAmount} onChange={(e) => setValues({ ...values, feeAmount: Number(e.target.value) })} required />
          </label>
          <label className="portal-field">
            How to pay it (shown to applicants)
            <textarea rows={3} value={values.howToPay} onChange={(e) => setValues({ ...values, howToPay: e.target.value })} maxLength={500} />
          </label>
          <label className="portal-field">
            Admission letter: what to bring and do
            <textarea rows={6} value={values.letterText} onChange={(e) => setValues({ ...values, letterText: e.target.value })} maxLength={2000} />
          </label>
          <p className="portal-muted portal-form__note">The letter also has her course, admission number, reporting day, and the fees of her first term if they are set.</p>
          <label className="portal-field">
            Space documents may take (MB)
            <input type="number" min={1} value={values.limitMb} onChange={(e) => setValues({ ...values, limitMb: Number(e.target.value) })} required />
          </label>
          <p className="portal-muted portal-form__note">Used now: {formatSize(used.bytes)} in {used.files} {used.files === 1 ? "file" : "files"}. Keep the limit well below what the database plan holds.</p>
          <label className="portal-field portal-field--inline">
            <input type="checkbox" checked={values.open} onChange={(e) => setValues({ ...values, open: e.target.checked })} />
            People can apply on the website
          </label>
          <p className="portal-muted portal-form__note">The form offers every programme marked as offered, and the next three intakes.</p>
          {courses === 0 && (
            <p className="portal-error portal-form__note" role="alert">
              No courses are offered yet, so the website says applications are closed. Add them under <Link to="/portal/programmes">Programmes</Link> first.
            </p>
          )}
          {error && <p className="portal-error portal-form__note" role="alert">{error}</p>}
          {message && <p className="portal-success portal-form__note" role="status">{message}</p>}
          <button className="portal-button" type="submit" disabled={saving}>{saving ? "Saving…" : "Save settings"}</button>
        </form>
      )}
    </div>
  );
};

export default ApplicationSettings;
