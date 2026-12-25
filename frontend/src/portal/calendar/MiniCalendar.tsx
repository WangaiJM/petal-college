// A small month calendar on the dashboard: today in a filled circle, a dot on days with events.
import { useEffect, useState } from "react";
import { Link } from "react-router";
import { api } from "../../api/client";
import type { CalendarEvent } from "../../api/types";
import { ChevronLeftIcon, ChevronRightIcon } from "../icons";
import { eventsOn, monthGrid, monthOf, monthTitle, moveMonth, todayKey, weekdayNames } from "./calendarOptions";

const MiniCalendar = () => {
  const today = todayKey();
  const [month, setMonth] = useState(monthOf(today)); // "2027-02"
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const days = monthGrid(month);
  const from = days[0];
  const to = days[days.length - 1];

  // If this fails the month still shows, without dots; Coming up says what went wrong.
  useEffect(() => {
    api<{ events: CalendarEvent[] }>(`/events?from=${from}&to=${to}`)
      .then((data) => setEvents(data.events))
      .catch(() => setEvents([]));
  }, [from, to]);

  return (
    <section className="dash-side-card">
      <div className="mini-cal__head">
        <button type="button" aria-label="Previous month" onClick={() => setMonth(moveMonth(month, -1))}>
          <ChevronLeftIcon />
        </button>
        <Link to="/portal/calendar">{monthTitle(month)}</Link>
        <button type="button" aria-label="Next month" onClick={() => setMonth(moveMonth(month, 1))}>
          <ChevronRightIcon />
        </button>
      </div>
      <div className="mini-cal__grid">
        {weekdayNames.map((name) => <span key={name} className="mini-cal__weekday">{name.slice(0, 2)}</span>)}
        {days.map((day) => {
          const here = eventsOn(events, day);
          const classes = ["mini-cal__day", monthOf(day) !== month && "is-other", day === today && "is-today", here.length > 0 && "has-events"];
          return (
            <span key={day} className={classes.filter(Boolean).join(" ")} title={here.map((e) => e.title).join(", ") || undefined}>
              {Number(day.slice(8))}
            </span>
          );
        })}
      </div>
    </section>
  );
};

export default MiniCalendar;
