// The college calendar: a month at a time, with its events listed below. Picking a day shows only that
// day's. Admins and staff add events.
import { useEffect, useState } from "react";
import { api } from "../../api/client";
import type { CalendarEvent } from "../../api/types";
import { useAuth } from "../../auth/authContext";
import { errorText } from "../../utils/errors";
import EventForm from "./EventForm";
import EventList from "./EventList";
import { eventsOn, formatDay, monthGrid, monthOf, monthTitle, moveMonth, todayKey, weekdayNames } from "./calendarOptions";

type OpenForm = { event?: CalendarEvent; onlyDate: boolean };

const Calendar = () => {
  const role = useAuth().user?.role;
  const canAdd = role === "admin" || role === "staff";
  const today = todayKey();
  const [month, setMonth] = useState(monthOf(today)); // "2027-02"
  const [day, setDay] = useState(""); // the day picked, if any
  const [events, setEvents] = useState<CalendarEvent[] | null>(null);
  const [form, setForm] = useState<OpenForm | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [reloads, setReloads] = useState(0);

  const days = monthGrid(month);
  const from = days[0];
  const to = days[days.length - 1];

  useEffect(() => {
    api<{ events: CalendarEvent[] }>(`/events?from=${from}&to=${to}`)
      .then((data) => {
        setEvents(data.events);
        setError("");
      })
      .catch((err) => setError(errorText(err, "Could not load the calendar.")));
  }, [from, to, reloads]);

  const showMonth = (next: string, nextDay = "") => {
    setMonth(next);
    setDay(nextDay);
  };

  const openForm = (next: OpenForm) => {
    setForm(next);
    setMessage("");
    window.scrollTo({ top: 0 });
  };

  const done = (text: string) => {
    setForm(null);
    setMessage(text);
    setReloads(reloads + 1);
  };

  const remove = async (event: CalendarEvent, onlyDate: boolean) => {
    const question = onlyDate
      ? `Remove "${event.title}" on ${formatDay(event.startDate)}? Its other dates stay.`
      : `Delete "${event.title}"${event.repeat ? " and all its dates" : ""}?`;
    if (!window.confirm(question)) return;
    setMessage("");
    try {
      const path = onlyDate ? `/events/${event.id}/dates/${event.startDate}` : `/events/${event.id}`;
      done((await api<{ message: string }>(path, { method: "DELETE" })).message);
    } catch (err) {
      setError(errorText(err, "Could not delete the event."));
    }
  };

  const listed = !events ? [] : day ? eventsOn(events, day) : events.filter((e) => e.startDate <= `${month}-31` && e.endDate >= `${month}-01`);

  return (
    <div>
      <div className="portal-heading">
        <h2>Calendar</h2>
        {canAdd && !form && <button type="button" className="portal-button" onClick={() => openForm({ onlyDate: false })}>Add an event</button>}
      </div>
      {form && (
        <EventForm
          key={form.event ? `${form.event.id}-${form.event.startDate}-${form.onlyDate}` : "new"}
          event={form.event}
          onlyDate={form.onlyDate}
          startDate={day || (monthOf(today) === month ? today : `${month}-01`)}
          onSaved={done}
          onCancel={() => setForm(null)}
        />
      )}
      {error && <p className="portal-error" role="alert">{error}</p>}
      {message && <p className="portal-success" role="status">{message}</p>}

      <div className="calendar__nav">
        <button type="button" className="portal-button portal-button--light" aria-label="Previous month" onClick={() => showMonth(moveMonth(month, -1))}>‹</button>
        <h3>{monthTitle(month)}</h3>
        <button type="button" className="portal-button portal-button--light" aria-label="Next month" onClick={() => showMonth(moveMonth(month, 1))}>›</button>
        <button type="button" className="portal-button portal-button--light" onClick={() => showMonth(monthOf(today), today)}>Today</button>
      </div>

      <div className="calendar">
        {weekdayNames.map((name) => <div key={name} className="calendar__weekday">{name}</div>)}
        {days.map((d) => {
          const here = eventsOn(events ?? [], d);
          const classes = ["calendar__day", monthOf(d) !== month && "calendar__day--other", d === today && "calendar__day--today"];
          return (
            <button
              key={d}
              type="button"
              className={classes.filter(Boolean).join(" ")}
              aria-pressed={d === day}
              aria-label={`${formatDay(d)}, ${here.length} ${here.length === 1 ? "event" : "events"}`}
              onClick={() => setDay(d === day ? "" : d)}
            >
              <span className="calendar__date">{Number(d.slice(8))}</span>
              {here.slice(0, 3).map((e) => <span key={`${e.id}-${e.startDate}`} className={`calendar__chip calendar__chip--${e.category}`}>{e.title}</span>)}
              {here.length > 3 && <span className="calendar__more">+{here.length - 3} more</span>}
              {here.length > 0 && <span className="calendar__dot" />}
            </button>
          );
        })}
      </div>

      <div className="portal-heading portal-heading--section">
        <h3>{day ? formatDay(day) : `Events in ${monthTitle(month)}`}</h3>
        {day && <button type="button" className="link-button" onClick={() => setDay("")}>Show the whole month</button>}
      </div>
      {!events ? (
        !error && <p className="portal-muted">Loading events…</p>
      ) : listed.length === 0 ? (
        <p className="portal-muted">{day ? "No events on this day." : "No events this month."}</p>
      ) : (
        <EventList events={listed} onEdit={(event, onlyDate) => openForm({ event, onlyDate })} onDelete={remove} />
      )}
    </div>
  );
};

export default Calendar;
