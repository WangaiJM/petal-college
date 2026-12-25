// A trainer's own lessons, a trainee's timetable, or that of each of a guardian's trainees.
import { useEffect, useState } from "react";
import { api } from "../../api/client";
import type { MyTimetables } from "../../api/types";
import { useAuth } from "../../auth/authContext";
import { errorText } from "../../utils/errors";
import TimetableGrid from "./TimetableGrid";
import { myTimetableUrl } from "./timetableOptions";

const MyTimetable = () => {
  const role = useAuth().user?.role;
  const [data, setData] = useState<MyTimetables | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api<MyTimetables>("/timetable/mine")
      .then(setData)
      .catch((err) => setError(errorText(err, "Could not load the timetable.")));
  }, []);

  const hasLessons = data?.timetables.some((t) => t.lessons.length > 0);
  return (
    <div>
      <div className="portal-heading">
        <h2>{role === "guardian" ? "Timetables" : "My Timetable"}</h2>
        {hasLessons && <a className="portal-button" href={myTimetableUrl} target="_blank" rel="noreferrer">Print (PDF)</a>}
      </div>
      {error ? (
        <p className="portal-error" role="alert">{error}</p>
      ) : !data ? (
        <p className="portal-muted">Loading the timetable…</p>
      ) : data.timetables.length === 0 ? (
        <p className="portal-muted">
          {role === "guardian" ? "None of your trainees is in a cohort right now." : "You are not in a cohort yet."} Please contact the college office.
        </p>
      ) : (
        data.timetables.map((sheet) => (
          <section key={sheet.title}>
            {!sheet.ownLessons && <div className="portal-heading portal-heading--section"><h3>{sheet.title}</h3></div>}
            {sheet.lessons.length === 0 ? (
              <p className="portal-muted">
                {sheet.ownLessons ? "You have no lessons yet. They appear here once your units are on a cohort's timetable." : "There is no timetable yet."}
              </p>
            ) : (
              <TimetableGrid
                periods={data.periods}
                renderCell={(day, period) =>
                  sheet.lessons
                    .filter((lesson) => lesson.day === day && lesson.periodId === period.id)
                    .map((lesson) => (
                      <div key={lesson.id} className="timetable__lesson">
                        <strong>{lesson.unitName}</strong>
                        <small>{[sheet.ownLessons ? lesson.cohortName : lesson.trainerName, lesson.roomName].filter(Boolean).join(" · ")}</small>
                      </div>
                    ))
                }
              />
            )}
          </section>
        ))
      )}
    </div>
  );
};

export default MyTimetable;
