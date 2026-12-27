// Everyone who has completed, and what she does now.
import { useEffect, useState } from "react";
import { Link } from "react-router";
import { api } from "../../api/client";
import type { Graduate } from "../../api/types";
import { formatDate } from "../../utils/date";
import { errorText } from "../../utils/errors";
import { isBusy, situationNames, situations, workText } from "./graduateOptions";

const Graduates = () => {
  const [graduates, setGraduates] = useState<Graduate[] | null>(null);
  const [search, setSearch] = useState("");
  const [year, setYear] = useState("");
  const [programme, setProgramme] = useState("");
  const [show, setShow] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    api<{ graduates: Graduate[] }>("/graduates")
      .then((data) => setGraduates(data.graduates))
      .catch((err) => setError(errorText(err, "Could not load the graduates.")));
  }, []);

  const heading = <div className="portal-heading"><h2>Graduates</h2></div>;
  if (error) return <div>{heading}<p className="portal-error" role="alert">{error}</p></div>;
  if (!graduates) return <div>{heading}<p className="portal-muted">Loading graduates…</p></div>;
  if (graduates.length === 0) return <div>{heading}<p className="portal-muted">Nobody has completed yet. Trainees show here once they are marked as completed, under Progression.</p></div>;

  const years = [...new Set(graduates.flatMap((g) => g.completedOn?.slice(0, 4) ?? []))].sort().reverse();
  const programmes = [...new Set(graduates.flatMap((g) => g.programmeName ?? []))].sort();
  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  const group = graduates.filter((g) => (!year || g.completedOn?.startsWith(year)) && (!programme || g.programmeName === programme));
  const shown = group.filter(
    (g) =>
      (!show || (show === "due" ? g.due : show === "unknown" ? !g.latest : g.latest?.situation === show)) &&
      words.every((w) => `${g.name} ${g.admissionNo} ${g.latest?.place ?? ""}`.toLowerCase().includes(w)),
  );
  const reached = group.filter((g) => g.latest);
  const busy = reached.filter((g) => isBusy(g.latest!.situation));

  return (
    <div>
      {heading}
      <p>Ask each graduate about every six months what she does now, and write it down on her page.</p>
      <div className="portal-toolbar">
        <input type="search" aria-label="Search graduates" placeholder="Name, number or workplace" value={search} onChange={(e) => setSearch(e.target.value)} />
        <select aria-label="Year completed" value={year} onChange={(e) => setYear(e.target.value)}>
          <option value="">All years</option>
          {years.map((y) => <option key={y} value={y}>{y}</option>)}
        </select>
        <select aria-label="Programme" value={programme} onChange={(e) => setProgramme(e.target.value)}>
          <option value="">All programmes</option>
          {programmes.map((p) => <option key={p} value={p}>{p}</option>)}
        </select>
        <select aria-label="What she does" value={show} onChange={(e) => setShow(e.target.value)}>
          <option value="">Everyone</option>
          <option value="due">Time to ask</option>
          <option value="unknown">Not known yet</option>
          {situations.filter((s) => s !== "not-reached").map((s) => <option key={s} value={s}>{situationNames[s]}</option>)}
        </select>
      </div>
      <p className="portal-muted">
        {group.length} completed, {reached.length} reached.
        {reached.length > 0 && ` Working or studying: ${busy.length} of those reached (${Math.floor((busy.length * 100) / reached.length)}%).`}
      </p>
      {shown.length === 0 ? (
        <p className="portal-muted">Nobody matches.</p>
      ) : (
        <div className="portal-table-wrap">
          <table className="portal-table">
            <thead><tr><th>Graduate</th><th>Programme</th><th>Completed</th><th>Phone</th><th>Now</th><th>Last asked</th></tr></thead>
            <tbody>
              {shown.map((g) => (
                <tr key={g.id}>
                  <td><Link to={`/portal/graduates/${g.id}`}>{g.name}</Link><br /><small className="portal-muted">{g.admissionNo}</small></td>
                  <td>{g.programmeName ?? "–"}</td>
                  <td className="nowrap">{formatDate(g.completedOn) || "–"}</td>
                  <td className="nowrap">{g.phone ? <a href={`tel:${g.phone.replace(/\s/g, "")}`}>{g.phone}</a> : "–"}</td>
                  <td>{g.latest ? situationNames[g.latest.situation] : "Not known yet"}{g.latest && <><br /><small className="portal-muted">{workText(g.latest)}</small></>}</td>
                  <td>{formatDate(g.lastTry) || "Never"}{g.due && <><br /><span className="portal-status portal-status--scheduled nowrap">Time to ask</span></>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export default Graduates;
