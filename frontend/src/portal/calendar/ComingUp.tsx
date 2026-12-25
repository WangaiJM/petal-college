// The next few events, on the dashboard.
import { useEffect, useState } from "react";
import { Link } from "react-router";
import { api } from "../../api/client";
import type { CalendarEvent } from "../../api/types";
import { toDateInput } from "../../utils/date";
import { eventWhen, todayKey } from "./calendarOptions";

const DAYS_AHEAD = 30;

const ComingUp = () => {
  const [events, setEvents] = useState<CalendarEvent[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const until = new Date();
    until.setDate(until.getDate() + DAYS_AHEAD);
    api<{ events: CalendarEvent[] }>(`/events?from=${todayKey()}&to=${toDateInput(until.toISOString())}`)
      .then((data) => setEvents(data.events.slice(0, 5)))
      .catch(() => setFailed(true));
  }, []);

  return (
    <section className="dash-side-card">
      <div className="dash-card__head">
        <h3>Coming up</h3>
        <Link to="/portal/calendar">Calendar</Link>
      </div>
      {!events || events.length === 0 ? (
        <p className="portal-muted">{failed ? "Could not load the calendar." : events ? `Nothing in the next ${DAYS_AHEAD} days.` : "Loading events…"}</p>
      ) : (
        <ul className="coming-up">
          {events.map((e) => (
            <li key={`${e.id}-${e.startDate}`} className={`event-item event-item--${e.category}`}>
              <strong>{e.title}</strong>
              <small>{eventWhen(e)}</small>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};

export default ComingUp;
