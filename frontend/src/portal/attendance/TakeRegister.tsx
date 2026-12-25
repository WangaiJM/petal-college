// The register of one session. In a new one everyone starts as present, so only the others need
// marking. Those away on industrial attachment start unmarked, so the session doesn't count for them.
import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router";
import { api } from "../../api/client";
import type { AttendanceStatus, RegisterData } from "../../api/types";
import { formatDateTime } from "../../utils/date";
import { errorText } from "../../utils/errors";
import { attendanceStatuses, dayName } from "./attendanceOptions";

type Mark = { status?: AttendanceStatus; note: string };

const startMarks = (data: RegisterData): Record<string, Mark> =>
  Object.fromEntries(data.trainees.map((t) => [t.id, { status: data.registerId ? t.status : t.onAttachment ? undefined : "present", note: t.note }]));

const TakeRegister = () => {
  const navigate = useNavigate();
  const { search } = useLocation();
  const [params] = useSearchParams();
  const [data, setData] = useState<RegisterData | null>(null);
  const [marks, setMarks] = useState<Record<string, Mark>>({});
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const show = (result: RegisterData) => {
    setData(result);
    setMarks(startMarks(result));
  };

  useEffect(() => {
    api<RegisterData>(`/attendance/register${search}`)
      .then(show)
      .catch((err) => setError(errorText(err, "Could not load the register.")));
  }, [search]);

  const dayPath = `/portal/attendance?date=${params.get("date") ?? ""}`;
  const back = <p><Link to={dayPath}>← Attendance</Link></p>;
  if (!data) {
    return (
      <div>
        {back}
        {error ? <p className="portal-error" role="alert">{error}</p> : <p className="portal-muted">Loading the register…</p>}
      </div>
    );
  }

  const { cohortId, unit, date, start, canTake } = data;
  const end = data.end ?? params.get("end") ?? "";
  const setMark = (id: string, changes: Partial<Mark>) => setMarks({ ...marks, [id]: { ...marks[id], ...changes } });
  const count = (status?: AttendanceStatus) => Object.values(marks).filter((m) => m.status === status).length;

  const save = async () => {
    setSaving(true);
    setMessage("");
    setError("");
    try {
      // Anyone not marked is left out.
      const records = data.trainees.flatMap((t) => {
        const { status, note } = marks[t.id];
        return status ? { traineeId: t.id, status, note } : [];
      });
      const result = await api<{ message: string }>("/attendance/register", { method: "PUT", body: { cohortId, unitId: unit.id, date, start, end, records } });
      show(await api<RegisterData>(`/attendance/register${search}`));
      setMessage(result.message);
    } catch (err) {
      setError(errorText(err, "Could not save the register."));
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!window.confirm("Delete this register? It will no longer count in anyone's attendance.")) return;
    setError("");
    try {
      const result = await api<{ message: string }>(`/attendance/registers/${data.registerId}`, { method: "DELETE" });
      navigate(dayPath, { state: { message: result.message } });
    } catch (err) {
      setError(errorText(err, "Could not delete the register."));
    }
  };

  return (
    <div>
      {back}
      <div className="portal-heading"><h2>Register: {unit.name}</h2></div>
      <p>{data.cohortName} · {dayName(date)} · {start}–{end}</p>
      {data.registerId ? (
        <p className="portal-muted">
          Taken{data.takenByName && ` by ${data.takenByName}`}, {formatDateTime(data.takenAt)}.{canTake && " You can correct it and save again."}
        </p>
      ) : canTake ? (
        <p className="portal-notice">Not taken yet. Everyone starts as present: mark those who were late, absent or excused, then save.{data.trainees.some((t) => t.onAttachment) && " Leave those on attachment unmarked."}</p>
      ) : (
        <p className="portal-muted">This register has not been taken.</p>
      )}

      {data.trainees.length === 0 ? (
        <p className="portal-muted">There are no active trainees in this cohort.</p>
      ) : (
        (canTake || data.registerId) && (
          <>
            <p>
              {attendanceStatuses.map((s) => `${count(s.value)} ${s.label.toLowerCase()}`).join(" · ")}
              {count(undefined) > 0 && ` · ${count(undefined)} not marked`}
            </p>
            <div className="portal-table-wrap">
              <table className="portal-table register">
                <thead>
                  <tr>
                    <th>Trainee</th>
                    <th>Attendance</th>
                    <th>Note (she can see it)</th>
                  </tr>
                </thead>
                <tbody>
                  {data.trainees.map((t) => (
                    <tr key={t.id}>
                      <td>
                        {t.name}
                        <br />
                        <small className="portal-muted">{t.admissionNo}{t.onAttachment && " · on attachment"}</small>
                      </td>
                      <td>
                        <div className="attendance-choice" role="group" aria-label={`Attendance of ${t.name}`}>
                          {attendanceStatuses.map((s) => (
                            <button
                              key={s.value}
                              type="button"
                              className={`attendance-choice__${s.value}`}
                              aria-pressed={marks[t.id].status === s.value}
                              disabled={!canTake}
                              onClick={() => setMark(t.id, { status: s.value })}
                            >
                              {s.label}
                            </button>
                          ))}
                        </div>
                      </td>
                      <td>
                        <input aria-label={`Note for ${t.name}`} value={marks[t.id].note} maxLength={200} placeholder={canTake ? "Note, e.g. Sick" : ""} disabled={!canTake} onChange={(e) => setMark(t.id, { note: e.target.value })} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )
      )}

      {error && <p className="portal-error" role="alert">{error}</p>}
      {message && <p className="portal-success" role="status">{message}</p>}
      {canTake && data.trainees.length > 0 && (
        <div className="portal-form__actions portal-page-end">
          <button type="button" className="portal-button" onClick={save} disabled={saving}>{saving ? "Saving…" : "Save register"}</button>
          {data.registerId && <button type="button" className="portal-button portal-button--light" onClick={remove} disabled={saving}>Delete this register</button>}
        </div>
      )}
    </div>
  );
};

export default TakeRegister;
