// Admin: whether trainees may upload, how much space evidence may take, and the verifier's sample.
import { useEffect, useState, type FormEvent } from "react";
import { api } from "../../api/client";
import { errorText } from "../../utils/errors";
import { formatSize } from "../../utils/files";

type SettingsData = {
  settings: { traineeUploads: boolean; limitMb: number; samplePercent: number };
  used: { files: number; bytes: number };
  expected: { files: number; bytes: number };
};

const PortfolioSettings = () => {
  const [data, setData] = useState<SettingsData | null>(null);
  const [traineeUploads, setTraineeUploads] = useState(false);
  const [limitMb, setLimitMb] = useState("");
  const [samplePercent, setSamplePercent] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    api<SettingsData>("/portfolio/settings")
      .then((result) => {
        setData(result);
        setTraineeUploads(result.settings.traineeUploads);
        setLimitMb(String(result.settings.limitMb));
        setSamplePercent(String(result.settings.samplePercent));
      })
      .catch((err) => setError(errorText(err, "Could not load the settings.")));
  }, []);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const body = { traineeUploads, limitMb: Number(limitMb), samplePercent: Number(samplePercent) };
      setMessage((await api<{ message: string }>("/portfolio/settings", { method: "PUT", body })).message);
    } catch (err) {
      setError(errorText(err, "Could not save the settings."));
    } finally {
      setSaving(false);
    }
  };

  const tooSmall = data && data.expected.bytes > Number(limitMb) * 1024 * 1024;
  return (
    <div>
      <div className="portal-heading">
        <h2>Portfolio Settings</h2>
      </div>
      {!data && !error && <p className="portal-muted">Loading settings…</p>}
      {error && <p className="portal-error" role="alert">{error}</p>}
      {message && <p className="portal-success" role="status">{message}</p>}
      {data && (
        <>
          <div className="portal-card">
            <h3>Space</h3>
            <p>
              Used now: <strong>{formatSize(data.used.bytes)}</strong> in {data.used.files} {data.used.files === 1 ? "file" : "files"}.
            </p>
            <p>
              If every active trainee gives one file for each item on the checklists of her whole programme, that is{" "}
              {data.expected.files} files, or about <strong>{formatSize(data.expected.bytes)}</strong>.
            </p>
            {tooSmall && <p className="portal-notice">That is more than the limit below. Check how much the database plan holds before letting trainees upload.</p>}
          </div>
          <form className="portal-card portal-form portal-form--wide" onSubmit={handleSubmit}>
            <label className="portal-field portal-field--inline">
              <input type="checkbox" checked={traineeUploads} onChange={(e) => setTraineeUploads(e.target.checked)} />
              Trainees may upload their own evidence
            </label>
            <p className="portal-muted portal-form__note">While this is off, trainers and admins upload it for them.</p>
            <label className="portal-field">
              Space evidence may take (MB)
              <input type="number" min={1} max={1000000} value={limitMb} onChange={(e) => setLimitMb(e.target.value)} required />
            </label>
            <p className="portal-muted portal-form__note">
              Uploads stop at this limit. Keep it well below what the database plan holds: if the database fills up, the whole portal stops saving.
            </p>
            <label className="portal-field">
              Internal verifier's sample (% of trainees in each unit)
              <input type="number" min={1} max={100} value={samplePercent} onChange={(e) => setSamplePercent(e.target.value)} required />
            </label>
            <p className="portal-muted portal-form__note">20% is a placeholder, not a confirmed CDACC rule. At least one trainee is always picked.</p>
            <button className="portal-button" type="submit" disabled={saving}>{saving ? "Saving…" : "Save settings"}</button>
          </form>
        </>
      )}
    </div>
  );
};

export default PortfolioSettings;
