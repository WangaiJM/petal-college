// The store: what there is of every tool and material, and which tools are out.
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router";
import { api } from "../../api/client";
import type { StoreData } from "../../api/types";
import { errorText } from "../../utils/errors";
import StoreItemForm from "./StoreItemForm";
import ToolsOut from "./ToolsOut";
import { kindNames } from "./storeOptions";

const Store = () => {
  const navigate = useNavigate();
  const [data, setData] = useState<StoreData | null>(null);
  const [view, setView] = useState<"items" | "out">("items");
  const [adding, setAdding] = useState(false);
  const [search, setSearch] = useState("");
  const [show, setShow] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    api<StoreData>("/store")
      .then(setData)
      .catch((err) => setError(errorText(err, "Could not load the store.")));
  }, []);

  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  const shown = (data?.items ?? []).filter(
    (i) =>
      (show === "unused" ? !i.isActive : i.isActive && (!show || (show === "low" ? i.low : i.kind === show))) &&
      words.every((w) => `${i.name} ${i.place ?? ""}`.toLowerCase().includes(w)),
  );
  const low = (data?.items ?? []).filter((i) => i.low).length;
  const late = (data?.out ?? []).filter((o) => o.late).length;

  return (
    <div>
      <div className="portal-heading">
        <h2>Tools and Materials</h2>
        {data?.canManage && !adding && <button type="button" className="portal-button" onClick={() => setAdding(true)}>Add an item</button>}
      </div>
      {adding && <StoreItemForm onSaved={(message, id) => navigate(`/portal/store/${id}`, { state: { message } })} onCancel={() => setAdding(false)} />}
      {error && <p className="portal-error" role="alert">{error}</p>}
      {!data ? (
        !error && <p className="portal-muted">Loading the store…</p>
      ) : (
        <>
          {data.canManage && (
            <div className="filter-pills">
              <button type="button" className={view === "items" ? "is-active" : undefined} aria-pressed={view === "items"} onClick={() => setView("items")}>In the store</button>
              <button type="button" className={view === "out" ? "is-active" : undefined} aria-pressed={view === "out"} onClick={() => setView("out")}>
                Tools out ({data.out.length}{late > 0 && `, ${late} late`})
              </button>
            </div>
          )}
          {view === "out" ? (
            <ToolsOut out={data.out} />
          ) : data.items.length === 0 ? (
            <p className="portal-muted">Nothing in the store yet.</p>
          ) : (
            <>
              <div className="portal-toolbar">
                <input type="search" aria-label="Search the store" placeholder="Name or place" value={search} onChange={(e) => setSearch(e.target.value)} />
                <select aria-label="Show" value={show} onChange={(e) => setShow(e.target.value)}>
                  <option value="">Tools and materials</option>
                  <option value="tool">Tools</option>
                  <option value="material">Materials</option>
                  <option value="low">To buy ({low})</option>
                  <option value="unused">No longer used</option>
                </select>
              </div>
              <div className="portal-table-wrap">
                <table className="portal-table">
                  <thead><tr><th>Item</th><th>Kind</th><th>Place</th><th>In the store</th><th>Out</th></tr></thead>
                  <tbody>
                    {shown.map((i) => (
                      <tr key={i.id}>
                        <td>{data.canManage ? <Link to={`/portal/store/${i.id}`}>{i.name}</Link> : i.name}{i.note && <><br /><small className="portal-muted">{i.note}</small></>}</td>
                        <td>{kindNames[i.kind]}</td>
                        <td>{i.place || "–"}</td>
                        <td>{i.inStore} {i.unit}{i.low && <> <span className="portal-status portal-status--scheduled nowrap">To buy</span></>}</td>
                        <td>{i.kind === "tool" ? i.out : "–"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {shown.length === 0 && <p className="portal-muted">Nothing matches.</p>}
            </>
          )}
        </>
      )}
    </div>
  );
};

export default Store;
