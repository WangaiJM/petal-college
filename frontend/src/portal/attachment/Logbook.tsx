// The logbook, week by week. The trainee writes it; her assessor checks it.
import { useState } from "react";
import type { Attachment, LogbookWeek } from "../../api/types";
import { formatDate } from "../../utils/date";
import WeekCheck from "./WeekCheck";
import WeekForm from "./WeekForm";
import { logClass, logStatusNames, logbookUrl } from "./attachmentOptions";

type Props = {
  attachment: Attachment;
  mode: "read" | "write" | "check"; // write: the trainee. check: her assessor, who may also type in a paper logbook
  onChange: (message: string) => void;
};

const Logbook = ({ attachment, mode, onChange }: Props) => {
  const [editing, setEditing] = useState("");
  const started = attachment.weeks.filter((w) => w.started || w.entry);

  const saved = (message: string) => {
    setEditing("");
    onChange(message);
  };
  const canWrite = (w: LogbookWeek) => mode === "check" || (mode === "write" && w.entry?.status !== "checked");

  return (
    <section className="portal-card">
      <div className="portal-heading">
        <h3>Logbook</h3>
        <a href={logbookUrl(attachment.id)} target="_blank" rel="noreferrer">Print for signing (PDF)</a>
      </div>
      {mode === "write" && <p className="portal-muted">Write each week before you forget it. You can correct a week until your assessor has checked it.</p>}
      {started.length === 0 && <p className="portal-muted">The first week opens on {formatDate(attachment.weeks[0]?.week)}.</p>}
      <ol className="logbook">
        {started.map((w) => (
          <li key={w.week}>
            <div className="logbook__head">
              <strong>{formatDate(w.week)} – {formatDate(w.until)}</strong>
              {w.entry ? <span className={logClass(w.entry.status)}>{logStatusNames[w.entry.status]}</span> : <span className={w.due ? "portal-status portal-status--failed" : "portal-status"}>{w.due ? "Not written" : "This week"}</span>}
              {canWrite(w) && editing !== w.week && <button type="button" className="link-button" onClick={() => setEditing(w.week)}>{w.entry ? "Edit" : "Write"}</button>}
            </div>
            {editing === w.week ? (
              <WeekForm attachmentId={attachment.id} week={w} onSaved={saved} onCancel={() => setEditing("")} />
            ) : (
              w.entry && (
                <>
                  <p className="logbook__text">{w.entry.work}</p>
                  {w.entry.learned && <p className="logbook__text"><em>Learned:</em> {w.entry.learned}</p>}
                  <p className="portal-muted">{w.entry.days} {w.entry.days === 1 ? "day" : "days"}{w.entry.checkedByName && ` · looked at by ${w.entry.checkedByName}`}</p>
                  {w.entry.comment && <p className="logbook__comment">{w.entry.comment}</p>}
                  {mode === "check" && w.entry.status === "waiting" && <WeekCheck key={w.entry.updatedAt} attachmentId={attachment.id} week={w} onSaved={saved} />}
                </>
              )
            )}
          </li>
        ))}
      </ol>
    </section>
  );
};

export default Logbook;
