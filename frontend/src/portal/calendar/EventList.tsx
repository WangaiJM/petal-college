// Events in full, with buttons for those who may change them.
import type { CalendarEvent } from "../../api/types";
import { audienceNames, categoryName, eventWhen, repeatText } from "./calendarOptions";

type Props = {
  events: CalendarEvent[];
  onEdit: (event: CalendarEvent, onlyDate: boolean) => void;
  onDelete: (event: CalendarEvent, onlyDate: boolean) => void;
};

const EventList = ({ events, onEdit, onDelete }: Props) => (
  <div className="event-list">
    {events.map((e) => (
      <article key={`${e.id}-${e.startDate}`} className={`event-item event-item--${e.category}`}>
        <p className="event-item__meta">
          <span className="portal-status">{categoryName(e.category)}</span> {eventWhen(e)}
          {e.location && ` · ${e.location}`}
        </p>
        <h4>{e.title}</h4>
        {e.repeat && <p className="event-item__meta">{repeatText(e)}</p>}
        {e.description && <p className="event-item__body">{e.description}</p>}
        {e.audience && (
          <p className="event-item__meta">
            For {e.audience.map((a) => audienceNames[a]).join(", ")}
            {e.authorName && ` · added by ${e.authorName}`}
          </p>
        )}
        {e.fromCdacc && <p className="event-item__meta">From the CDACC assessment series</p>}
        {e.canEdit && (
          <p className="event-item__actions">
            {e.repeat && <button type="button" className="link-button" onClick={() => onEdit(e, true)}>Change this date</button>}
            <button type="button" className="link-button" onClick={() => onEdit(e, false)}>{e.repeat ? "Change every date" : "Edit"}</button>
            {e.repeat && <button type="button" className="link-button" onClick={() => onDelete(e, true)}>Remove this date</button>}
            <button type="button" className="link-button" onClick={() => onDelete(e, false)}>{e.repeat ? "Delete every date" : "Delete"}</button>
          </p>
        )}
      </article>
    ))}
  </div>
);

export default EventList;
