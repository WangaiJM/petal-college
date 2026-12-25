// The organisations that take trainees for attachment.
import { useEffect, useState } from "react";
import { api } from "../../api/client";
import type { AttachmentHost } from "../../api/types";
import { errorText } from "../../utils/errors";
import HostForm from "./HostForm";

const Hosts = () => {
  const [hosts, setHosts] = useState<AttachmentHost[] | null>(null);
  const [form, setForm] = useState<{ host?: AttachmentHost } | null>(null); // open when set
  const [search, setSearch] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [reloads, setReloads] = useState(0);

  useEffect(() => {
    api<{ hosts: AttachmentHost[] }>("/attachments/hosts")
      .then((data) => setHosts(data.hosts))
      .catch((err) => setError(errorText(err, "Could not load the organisations.")));
  }, [reloads]);

  const open = (next: { host?: AttachmentHost } | null) => {
    setForm(next);
    setMessage("");
    setError("");
  };
  const done = (text: string) => {
    open(null);
    setMessage(text);
    setReloads(reloads + 1);
  };

  const remove = async (host: AttachmentHost) => {
    if (!window.confirm(`Delete ${host.name}?`)) return;
    open(null);
    try {
      done((await api<{ message: string }>(`/attachments/hosts/${host.id}`, { method: "DELETE" })).message);
    } catch (err) {
      setError(errorText(err, "Could not delete the organisation."));
    }
  };

  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  const shown = (hosts ?? []).filter((h) => words.every((w) => `${h.name} ${h.town}`.toLowerCase().includes(w)));

  return (
    <div>
      <div className="portal-heading">
        <h2>Host Organisations</h2>
        {!form && <button type="button" className="portal-button" onClick={() => open({})}>Add an organisation</button>}
      </div>
      {form && <HostForm key={form.host?.id ?? "new"} host={form.host} onSaved={done} onCancel={() => open(null)} />}
      {error && <p className="portal-error" role="alert">{error}</p>}
      {message && <p className="portal-success" role="status">{message}</p>}
      {!hosts ? (
        !error && <p className="portal-muted">Loading organisations…</p>
      ) : hosts.length === 0 ? (
        <p className="portal-muted">No organisations yet. Add the salons, hotels, offices and others that take the college's trainees.</p>
      ) : (
        <>
          <div className="portal-toolbar">
            <input type="search" aria-label="Search" placeholder="Name or town" value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <div className="portal-table-wrap">
            <table className="portal-table">
              <thead><tr><th>Organisation</th><th>Contact</th><th>Attachments</th><th>Actions</th></tr></thead>
              <tbody>
                {shown.map((h) => (
                  <tr key={h.id}>
                    <td>{h.name}<br /><small className="portal-muted">{h.town}{h.note && ` · ${h.note}`}</small></td>
                    <td>{[h.contactName, h.phone, h.email].filter(Boolean).join(" · ") || "–"}</td>
                    <td>{h.attachmentCount}</td>
                    <td className="portal-table__actions">
                      <button type="button" onClick={() => { open({ host: h }); window.scrollTo({ top: 0 }); }}>Edit</button>
                      {h.attachmentCount === 0 && <button type="button" className="danger" onClick={() => remove(h)}>Delete</button>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {shown.length === 0 && <p className="portal-muted">Nothing matches.</p>}
        </>
      )}
    </div>
  );
};

export default Hosts;
