// "Upcoming Events" on the Home page: the next few public ones from the college calendar. Nothing is
// shown when there are none, or when the backend can't be reached.
import "./EventsSection.scss";
import { useEffect, useState } from "react";
import { api } from "../../api/client";
import type { CalendarEvent } from "../../api/types";
import { categoryName, eventWhen } from "../../portal/calendar/calendarOptions";

const datePart = (day: string, options: Intl.DateTimeFormatOptions) => new Date(`${day}T12:00:00`).toLocaleDateString("en-KE", options);

const EventsSection = () => {
  const [events, setEvents] = useState<CalendarEvent[]>([]);

  useEffect(() => {
    api<{ events: CalendarEvent[] }>("/events/public")
      .then((data) => setEvents(data.events))
      .catch(() => setEvents([]));
  }, []);

  if (events.length === 0) return null;
  return (
    <section className="events-section" aria-labelledby="events-heading">
      <h2 id="events-heading">Upcoming Events</h2>
      <ul className="events-section__list">
        {events.map((e) => (
          <li key={`${e.id}-${e.startDate}`} className="home-event">
            <div className="home-event__date" aria-hidden="true">
              <span>{datePart(e.startDate, { month: "short" })}</span>
              <strong>{datePart(e.startDate, { day: "numeric" })}</strong>
              <span>{datePart(e.startDate, { weekday: "short" })}</span>
            </div>
            <div className="home-event__text">
              <span className="home-event__tag">{categoryName(e.category)}</span>
              <h3>{e.title}</h3>
              <p className="home-event__when">{eventWhen(e)}</p>
              {e.location && <p className="home-event__when">{e.location}</p>}
              {e.description && <p className="home-event__body">{e.description}</p>}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
};

export default EventsSection;
