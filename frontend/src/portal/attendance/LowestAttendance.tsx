// Admin: the attendance below which a trainee's figure is shown in red.
import { useEffect, useState, type FormEvent } from "react";
import { api } from "../../api/client";
import { errorText } from "../../utils/errors";

const LowestAttendance = () => {
  const [percent, setPercent] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    api<{ minPercent: number }>("/attendance/settings")
      .then((data) => setPercent(String(data.minPercent)))
      .catch((err) => setError(errorText(err, "Could not load the lowest attendance.")));
  }, []);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setMessage("");
    setError("");
    try {
      setMessage((await api<{ message: string }>("/attendance/settings", { method: "PUT", body: { minPercent: Number(percent) } })).message);
    } catch (err) {
      setError(errorText(err, "Could not save the lowest attendance."));
    }
  };

  return (
    <form className="portal-card" onSubmit={handleSubmit}>
      <h3>Lowest attendance</h3>
      <p className="portal-muted portal-form__note">Anything below this is shown in red. It blocks nothing.</p>
      <div className="settings-row">
        <label><input type="number" min={0} max={100} step={1} value={percent} onChange={(e) => setPercent(e.target.value)} required aria-label="Lowest attendance, percent" /> %</label>
        <button className="portal-button portal-button--light" type="submit">Save</button>
      </div>
      {error && <p className="portal-error" role="alert">{error}</p>}
      {message && <p className="portal-success" role="status">{message}</p>}
    </form>
  );
};

export default LowestAttendance;
