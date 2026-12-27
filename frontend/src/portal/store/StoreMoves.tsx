// Everything that came in and went out of one item. Something given out can come back from here.
import { useState } from "react";
import { api } from "../../api/client";
import type { StoreItemData, StoreMove } from "../../api/types";
import { formatDate } from "../../utils/date";
import { errorText } from "../../utils/errors";
import { kes } from "../fees/feeOptions";
import { changeText, moveNames } from "./storeOptions";

type What = "returned" | "lost" | "cancel";
type Props = { data: StoreItemData; onDone: (message: string) => void };

const StoreMoves = ({ data: { item, moves, today }, onDone }: Props) => {
  const [open, setOpen] = useState<{ id: string; what: What } | null>(null);
  const [quantity, setQuantity] = useState("");
  const [text, setText] = useState(""); // a note, or why it is cancelled
  const [error, setError] = useState("");

  const start = (move: StoreMove, what: What) => {
    setOpen({ id: move.id, what });
    setQuantity(String(move.stillOut));
    setText("");
    setError("");
  };

  const send = async (move: StoreMove, what: What) => {
    setError("");
    try {
      const body = what === "cancel" ? { reason: text } : { kind: what, quantity: Number(quantity), date: today, note: text };
      onDone((await api<{ message: string }>(`/store/moves/${move.id}/${what === "cancel" ? "cancel" : "back"}`, { method: "POST", body })).message);
      setOpen(null);
    } catch (err) {
      setError(errorText(err, "Could not save."));
    }
  };

  const details = (m: StoreMove) =>
    [
      m.person,
      m.cohortName,
      m.dueOn && `due ${formatDate(m.dueOn)}`,
      m.supplier && `from ${m.supplier}`,
      m.cost !== undefined && kes(m.cost),
      m.reference,
      m.issueId && `of those given out on ${formatDate(moves.find((x) => x.id === m.issueId)?.date)}`,
      m.note,
    ].filter(Boolean).join(" · ");

  const actions = (m: StoreMove) => {
    if (m.cancelled) return null;
    if (open?.id !== m.id) {
      return (
        <>
          {m.stillOut > 0 && <button type="button" onClick={() => start(m, "returned")}>Came back</button>}
          {m.stillOut > 0 && item.kind === "tool" && <button type="button" onClick={() => start(m, "lost")}>Lost or broken</button>}
          <button type="button" className="danger" onClick={() => start(m, "cancel")}>Cancel</button>
        </>
      );
    }
    const { what } = open;
    return (
      <form className="certificate-action" onSubmit={(e) => { e.preventDefault(); send(m, what); }}>
        {what !== "cancel" && <input type="number" aria-label="How many" min={0} max={m.stillOut} step={item.kind === "tool" ? 1 : "any"} value={quantity} onChange={(e) => setQuantity(e.target.value)} required />}
        <input aria-label={what === "cancel" ? "Reason" : "Note"} placeholder={what === "cancel" ? "Why is it cancelled?" : "Note (optional)"} value={text} maxLength={300} onChange={(e) => setText(e.target.value)} required={what === "cancel"} />
        <button type="submit" className={what === "returned" ? undefined : "danger"}>{what === "cancel" ? "Cancel the entry" : what === "lost" ? "Save as lost" : "Save"}</button>
        <button type="button" onClick={() => setOpen(null)}>Back</button>
      </form>
    );
  };

  return (
    <section>
      <div className="portal-heading portal-heading--section"><h3>In and out</h3></div>
      {error && <p className="portal-error" role="alert">{error}</p>}
      {moves.length === 0 ? (
        <p className="portal-muted">Nothing recorded yet. Start with how many there are: Receive, or Correct the count.</p>
      ) : (
        <div className="portal-table-wrap">
          <table className="portal-table">
            <thead><tr><th>Date</th><th>What</th><th>Change</th><th>Details</th><th>Recorded by</th><th>Actions</th></tr></thead>
            <tbody>
              {moves.map((m) => (
                <tr key={m.id} className={m.cancelled ? "store-cancelled" : undefined}>
                  <td className="nowrap">{formatDate(m.date)}</td>
                  <td>{moveNames[m.kind]}{item.kind === "tool" && m.stillOut > 0 && <><br /><small className="portal-muted">{m.stillOut} still out</small></>}</td>
                  <td className="nowrap">{changeText(m)}</td>
                  <td>{details(m)}{m.cancelled && <><br /><span className="portal-status portal-status--failed">Cancelled</span> <small>{m.cancelReason}</small></>}</td>
                  <td>{m.recordedByName ?? "–"}</td>
                  <td className="portal-table__actions">{actions(m)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
};

export default StoreMoves;
