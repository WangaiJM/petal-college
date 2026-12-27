// One tool or material: how many there are, a form to move it, and its history.
import { useCallback, useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router";
import { api } from "../../api/client";
import type { StoreItemData } from "../../api/types";
import { errorText } from "../../utils/errors";
import StoreItemForm from "./StoreItemForm";
import StoreMoveForm from "./StoreMoveForm";
import StoreMoves from "./StoreMoves";
import { kindNames } from "./storeOptions";

const StoreItemPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [data, setData] = useState<StoreItemData | null>(null);
  const [editing, setEditing] = useState(false);
  const [message, setMessage] = useState((useLocation().state as { message?: string } | null)?.message ?? "");
  const [error, setError] = useState("");
  const [version, setVersion] = useState(0); // an empty form after each save

  const load = useCallback(async () => setData(await api<StoreItemData>(`/store/items/${id}`)), [id]);
  useEffect(() => {
    load().catch((err) => setError(errorText(err, "Could not load the item.")));
  }, [load]);

  const changed = (text: string) => {
    setEditing(false);
    setMessage(text);
    setError("");
    load()
      .then(() => setVersion((v) => v + 1))
      .catch((err) => setError(errorText(err, "Saved, but the page could not be reloaded.")));
  };

  const remove = async () => {
    if (!data || !window.confirm(`Delete ${data.item.name}?`)) return;
    try {
      await api(`/store/items/${id}`, { method: "DELETE" });
      navigate("/portal/store");
    } catch (err) {
      setError(errorText(err, "Could not delete the item."));
    }
  };

  const item = data?.item;
  return (
    <div>
      <p><Link to="/portal/store">← Tools and materials</Link></p>
      {error && <p className="portal-error" role="alert">{error}</p>}
      {message && <p className="portal-success" role="status">{message}</p>}
      {!data || !item ? (
        !error && <p className="portal-muted">Loading the item…</p>
      ) : (
        <>
          <div className="portal-heading">
            <h2>{item.name}</h2>
            {!editing && <button type="button" className="portal-button portal-button--light" onClick={() => { setEditing(true); setMessage(""); }}>Edit</button>}
          </div>
          {editing ? (
            <StoreItemForm item={item} onSaved={changed} onCancel={() => setEditing(false)} />
          ) : (
            <section className="portal-card">
              <p className="store-stock">
                <strong>{item.inStore} {item.unit}</strong> in the store{item.kind === "tool" && item.out > 0 && `, ${item.out} out`}{" "}
                {item.low && <span className="portal-status portal-status--scheduled">To buy: below {item.minimum}</span>}
                {!item.isActive && <span className="portal-status">No longer used</span>}
              </p>
              <p className="portal-muted">{[kindNames[item.kind], item.place, item.note].filter(Boolean).join(" · ")}</p>
            </section>
          )}
          {item.isActive && !editing && <StoreMoveForm key={version} data={data} onSaved={changed} />}
          <StoreMoves data={data} onDone={changed} />
          {data.moves.length === 0 && <p className="portal-page-end"><button type="button" className="portal-button portal-button--light" onClick={remove}>Delete this item</button></p>}
        </>
      )}
    </div>
  );
};

export default StoreItemPage;
