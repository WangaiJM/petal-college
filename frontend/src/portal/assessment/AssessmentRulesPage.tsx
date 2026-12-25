// Admin: the marks that decide whether a trainee is Competent, for every unit.
import { useEffect, useState, type FormEvent } from "react";
import { api } from "../../api/client";
import type { AssessmentRules } from "../../api/types";
import { errorText } from "../../utils/errors";

type Band = { name: string; min: string };

const AssessmentRulesPage = () => {
  const [loaded, setLoaded] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [passMark, setPassMark] = useState("");
  const [minPractical, setMinPractical] = useState("");
  const [bands, setBands] = useState<Band[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    api<{ rules: AssessmentRules; confirmed: boolean }>("/assessment/rules")
      .then((data) => {
        setPassMark(String(data.rules.passMark));
        setMinPractical(String(data.rules.minPractical));
        setBands(data.rules.bands.map((b) => ({ name: b.name, min: String(b.min) })));
        setConfirmed(data.confirmed);
        setLoaded(true);
      })
      .catch((err) => setError(errorText(err, "Could not load the rules.")));
  }, []);

  const setBand = (index: number, change: Partial<Band>) => setBands(bands.map((b, i) => (i === index ? { ...b, ...change } : b)));

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const body = {
        passMark: Number(passMark),
        minPractical: Number(minPractical),
        bands: bands.map((b) => ({ name: b.name, min: Number(b.min) })),
      };
      const data = await api<{ message: string }>("/assessment/rules", { method: "PUT", body });
      setMessage(data.message);
      setConfirmed(true);
    } catch (err) {
      setError(errorText(err, "Could not save the rules."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <div className="portal-heading">
        <h2>Assessment Rules</h2>
      </div>
      {!loaded && !error && <p className="portal-muted">Loading rules…</p>}
      {loaded && !confirmed && (
        <p className="portal-notice">
          <strong>These marks are placeholders, not confirmed CDACC rules.</strong> Check them against the current TVET CDACC
          assessment guidelines, then save. Results can't be released until you do.
        </p>
      )}
      {error && <p className="portal-error" role="alert">{error}</p>}
      {message && <p className="portal-success" role="status">{message}</p>}
      {loaded && (
        <form className="portal-card portal-form portal-form--wide" onSubmit={handleSubmit}>
          <label className="portal-field">
            Pass mark (overall %)
            <input type="number" min={1} max={100} step="any" value={passMark} onChange={(e) => setPassMark(e.target.value)} required />
          </label>
          <label className="portal-field">
            Lowest practical mark allowed (%)
            <input type="number" min={0} max={100} step="any" value={minPractical} onChange={(e) => setMinPractical(e.target.value)} required />
          </label>
          <p className="portal-muted portal-form__note">
            A trainee below this in the practical is Not Yet Competent, however high her overall mark is. 0 switches this rule
            off. A trainee who was absent from any part is always Not Yet Competent.
          </p>

          <h3>Grades for Competent results (optional)</h3>
          {bands.map((band, index) => (
            <div key={index} className="item-row item-row--band">
              <label className="portal-field">
                Grade
                <input value={band.name} onChange={(e) => setBand(index, { name: e.target.value })} maxLength={40} required />
              </label>
              <label className="portal-field">
                From (%)
                <input type="number" min={0} max={100} step="any" value={band.min} onChange={(e) => setBand(index, { min: e.target.value })} required />
              </label>
              <button type="button" className="link-button" onClick={() => setBands(bands.filter((_, i) => i !== index))}>Remove</button>
            </div>
          ))}
          {bands.length < 10 && (
            <p className="portal-form__note">
              <button type="button" className="portal-button portal-button--light" onClick={() => setBands([...bands, { name: "", min: "" }])}>
                Add a grade
              </button>
            </p>
          )}

          <p className="portal-muted portal-form__note">Results already released keep the rules they were decided by.</p>
          <button className="portal-button" type="submit" disabled={saving}>{saving ? "Saving…" : "Save rules"}</button>
        </form>
      )}
    </div>
  );
};

export default AssessmentRulesPage;
