// One cohort's weekly timetable. Admins change it here; other staff can look.
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router";
import { api } from "../../api/client";
import type { CohortTimetableData, Period } from "../../api/types";
import { useAuth } from "../../auth/authContext";
import { errorText } from "../../utils/errors";
import ClashList from "./ClashList";
import LessonEditor from "./LessonEditor";
import TimetableGrid from "./TimetableGrid";
import { cohortTimetableUrl, days } from "./timetableOptions";

const CohortTimetable = () => {
  const { id } = useParams();
  const isAdmin = useAuth().user?.role === "admin";
  const [data, setData] = useState<CohortTimetableData | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    api<CohortTimetableData>(`/timetable/cohorts/${id}`)
      .then(setData)
      .catch((err) => setError(errorText(err, "Could not load the timetable.")));
  }, [id]);

  const change = async (method: "PUT" | "DELETE", body?: { day: number; periodId: string; unitId: string; roomId: string }) => {
    setSaving(true);
    setMessage("");
    setError("");
    try {
      const result = await api<{ message: string }>(`/timetable/cohorts/${id}/lessons`, { method, body });
      setData(await api<CohortTimetableData>(`/timetable/cohorts/${id}`));
      setMessage(result.message);
    } catch (err) {
      setError(errorText(err, "Could not save the timetable."));
    } finally {
      setSaving(false);
    }
  };

  const back = <p><Link to={`/portal/cohorts/${id}`}>← {data?.cohortName ?? "Cohort"}</Link></p>;
  if (!data) {
    return (
      <div>
        {back}
        {error ? <p className="portal-error" role="alert">{error}</p> : <p className="portal-muted">Loading the timetable…</p>}
      </div>
    );
  }

  const canEdit = isAdmin && data.isActive;
  const renderCell = (day: number, period: Period) => {
    const lesson = data.lessons.find((l) => l.day === day && l.periodId === period.id);
    if (canEdit) {
      return (
        <LessonEditor
          data={data}
          lesson={lesson}
          label={`${days[day - 1].name}, ${period.name}`}
          disabled={saving}
          onChange={(unitId, roomId) => change("PUT", { day, periodId: period.id, unitId, roomId })}
        />
      );
    }
    return lesson && (
      <div className="timetable__lesson">
        <strong>{lesson.unitName}</strong>
        <small>{[lesson.trainerName ?? "No trainer yet", lesson.roomName].filter(Boolean).join(" · ")}</small>
      </div>
    );
  };

  return (
    <div>
      {back}
      <div className="portal-heading">
        <h2>Timetable: {data.cohortName}</h2>
        {data.lessons.length > 0 && <a className="portal-button" href={cohortTimetableUrl(data.cohortId)} target="_blank" rel="noreferrer">Print (PDF)</a>}
      </div>
      {canEdit && (
        <p className="portal-muted">
          Pick a unit for each session; every change is saved at once. Trainers come from <Link to={`/portal/cohorts/${id}`}>the cohort's page</Link>, and
          times and rooms from <Link to="/portal/timetable-settings">Periods and Rooms</Link>.
        </p>
      )}
      {error && <p className="portal-error" role="alert">{error}</p>}
      {message && <p className="portal-success" role="status">{message}</p>}
      <ClashList clashes={data.clashes} />
      {data.units.length === 0 && <p className="portal-notice">This cohort's programme has no units yet.</p>}
      <TimetableGrid periods={data.periods} renderCell={renderCell} />
      {canEdit && data.lessons.length > 0 && (
        <p className="portal-page-end">
          <button
            type="button"
            className="portal-button portal-button--light"
            disabled={saving}
            onClick={() => window.confirm(`Clear every lesson of ${data.cohortName}?`) && change("DELETE")}
          >
            Clear the whole timetable
          </button>
        </p>
      )}
    </div>
  );
};

export default CohortTimetable;
