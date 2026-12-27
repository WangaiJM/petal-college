// Every certificate issued: printing, handing over, and cancelling one with a mistake.
import { useState } from "react";
import { Link } from "react-router";
import { API_BASE, api } from "../../api/client";
import type { CollegeCertificate } from "../../api/types";
import { formatDate } from "../../utils/date";
import { errorText } from "../../utils/errors";

type Props = { certificates: CollegeCertificate[]; today: string; onDone: (message: string) => void };

const printUrl = (ids: string[]) => `${API_BASE}/certificates/print.pdf?ids=${ids.join(",")}`;
const MAX_PRINT = 200;

const IssuedCertificates = ({ certificates, today, onDone }: Props) => {
  const [search, setSearch] = useState("");
  const [show, setShow] = useState<"all" | "waiting" | "cancelled">("all");
  const [open, setOpen] = useState<{ id: string; what: "collect" | "cancel" } | null>(null);
  const [date, setDate] = useState(today);
  const [text, setText] = useState(""); // who collected it, or why it is cancelled
  const [error, setError] = useState("");

  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  const shown = certificates.filter(
    (c) =>
      (show === "all" || (show === "cancelled" ? c.cancelled : !c.cancelled && !c.collectedOn)) &&
      words.every((w) => `${c.name} ${c.admissionNo} ${c.number} ${c.course}`.toLowerCase().includes(w)),
  );
  const valid = shown.filter((c) => !c.cancelled).slice(0, MAX_PRINT);

  const start = (id: string, what: "collect" | "cancel") => {
    setOpen({ id, what });
    setDate(today);
    setText("");
    setError("");
  };

  const send = async (path: string, method: "PUT" | "POST", body: unknown) => {
    setError("");
    try {
      const { message } = await api<{ message: string }>(`/certificates/${path}`, { method, body });
      setOpen(null);
      onDone(message);
    } catch (err) {
      setError(errorText(err, "Could not save."));
    }
  };

  const actions = (c: CollegeCertificate) => {
    if (c.cancelled) return null;
    if (open?.id !== c.id) {
      return (
        <>
          <a href={printUrl([c.id])} target="_blank" rel="noreferrer">PDF</a>{" "}
          {c.collectedOn ? (
            <button type="button" onClick={() => send(`${c.id}/collected`, "PUT", { collectedOn: "", collectedBy: "" })}>Not collected</button>
          ) : (
            <button type="button" onClick={() => start(c.id, "collect")}>Collected</button>
          )}
          <button type="button" className="danger" onClick={() => start(c.id, "cancel")}>Cancel it</button>
        </>
      );
    }
    const collecting = open.what === "collect";
    return (
      <form
        className="certificate-action"
        onSubmit={(e) => {
          e.preventDefault();
          if (collecting) send(`${c.id}/collected`, "PUT", { collectedOn: date, collectedBy: text });
          else send(`${c.id}/cancel`, "POST", { reason: text });
        }}
      >
        {collecting && <input type="date" aria-label="Collected on" value={date} min={c.issuedOn} max={today} onChange={(e) => setDate(e.target.value)} required />}
        <input
          aria-label={collecting ? "Collected by" : "Reason"}
          placeholder={collecting ? "By whom, if not herself" : "Why is it cancelled?"}
          value={text}
          maxLength={collecting ? 100 : 300}
          onChange={(e) => setText(e.target.value)}
          required={!collecting}
        />
        <button type="submit" className={collecting ? undefined : "danger"}>{collecting ? "Save" : "Cancel the certificate"}</button>
        <button type="button" onClick={() => setOpen(null)}>Back</button>
      </form>
    );
  };

  return (
    <section>
      <div className="portal-heading portal-heading--section">
        <h3>Issued</h3>
        {valid.length > 1 && <a className="portal-button portal-button--light" href={printUrl(valid.map((c) => c.id))} target="_blank" rel="noreferrer">Print these {valid.length}</a>}
      </div>
      {certificates.length === 0 ? (
        <p className="portal-muted">None yet.</p>
      ) : (
        <>
          <div className="portal-toolbar">
            <input type="search" aria-label="Search certificates" placeholder="Name, number or course" value={search} onChange={(e) => setSearch(e.target.value)} />
            <select aria-label="Show" value={show} onChange={(e) => setShow(e.target.value as typeof show)}>
              <option value="all">All</option>
              <option value="waiting">To be collected</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </div>
          {error && <p className="portal-error" role="alert">{error}</p>}
          <div className="portal-table-wrap">
            <table className="portal-table">
              <thead><tr><th>Number</th><th>Trainee</th><th>Course</th><th>Issued</th><th>Collected</th><th>Actions</th></tr></thead>
              <tbody>
                {shown.map((c) => (
                  <tr key={c.id}>
                    <td className="nowrap">{c.number}</td>
                    <td><Link to={`/portal/trainees/${c.traineeId}`}>{c.name}</Link><br /><small className="portal-muted">{c.admissionNo}</small></td>
                    <td>{c.course}</td>
                    <td className="nowrap">{formatDate(c.issuedOn)}</td>
                    <td>{c.cancelled ? <span className="portal-status portal-status--failed">Cancelled</span> : c.collectedOn ? formatDate(c.collectedOn) : "Not yet"}<br /><small className="portal-muted">{c.cancelled ? c.cancelReason : c.collectedBy && `by ${c.collectedBy}`}</small></td>
                    <td className="portal-table__actions">{actions(c)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {shown.length === 0 && <p className="portal-muted">Nothing matches.</p>}
        </>
      )}
    </section>
  );
};

export default IssuedCertificates;
