// A trainee's own evidence, unit by unit, or how far a guardian's trainees have come.
import { useCallback, useEffect, useState } from "react";
import { api } from "../../api/client";
import type { MyPortfolioData } from "../../api/types";
import { useAuth } from "../../auth/authContext";
import { errorText } from "../../utils/errors";
import { moduleName } from "../programmes/programmeOptions";
import EvidenceItems from "./EvidenceItems";

const MyPortfolio = () => {
  const { user } = useAuth();
  const isTrainee = user?.role === "trainee";
  const [data, setData] = useState<MyPortfolioData | null>(null);
  const [module, setModule] = useState<number | null>(null); // null until picked: then her current one
  const [error, setError] = useState("");

  const load = useCallback(async () => setData(await api<MyPortfolioData>("/portfolio/mine")), []);
  useEffect(() => {
    load().catch((err) => setError(errorText(err, "Could not load the portfolio.")));
  }, [load]);

  return (
    <div>
      <div className="portal-heading">
        <h2>{isTrainee ? "My Portfolio" : "Portfolios"}</h2>
      </div>
      {isTrainee && data?.uploadsOpen && (
        <p className="portal-muted">Add a clear photo or a PDF for each item. Your trainer accepts it, or returns it and says what to put right.</p>
      )}
      {isTrainee && data && !data.uploadsOpen && data.portfolios.length > 0 && (
        <p className="portal-notice">Uploading is not open to trainees yet. Give your evidence to your trainer, who can add it here.</p>
      )}
      {error ? (
        <p className="portal-error" role="alert">{error}</p>
      ) : !data ? (
        <p className="portal-muted">Loading portfolio…</p>
      ) : data.portfolios.length === 0 ? (
        <p className="portal-muted">
          {isTrainee
            ? "Your college record is not linked to this login yet. Please contact the college office."
            : "No trainee is linked to your account yet. Please contact the college office."}
        </p>
      ) : (
        data.portfolios.map((p) => {
          const shown = module ?? p.currentModule; // 0 is all modules
          const units = p.units.filter((u) => shown === 0 || u.unit.moduleNumber === shown);
          return (
            <section key={p.traineeId}>
              {!isTrainee && <h3>{p.name} <small className="portal-muted">{p.admissionNo}</small></h3>}
              {p.modules.length > 1 && (
                <div className="portal-toolbar">
                  <select aria-label="Module" value={shown} onChange={(e) => setModule(Number(e.target.value))}>
                    {p.modules.map((_, i) => <option key={i} value={i + 1}>{moduleName(p.modules, i + 1)}</option>)}
                    <option value={0}>All modules</option>
                  </select>
                </div>
              )}
              {units.length === 0 && <p className="portal-muted">No evidence is asked for {shown === 0 ? "yet" : "in this module yet"}.</p>}
              {units.map((u) => (
                <div key={u.unit.id} className="portal-card">
                  <h3>{u.unit.name}</h3>
                  <p className="portal-muted">
                    {u.unit.code} · {u.summary.accepted} of {u.summary.needed} required {u.summary.needed === 1 ? "item" : "items"} accepted
                    {u.locked && " · Signed off, so it can't be changed"}
                  </p>
                  <EvidenceItems traineeId={p.traineeId} unitId={u.unit.id} items={u.items} canUpload={u.canUpload} canDecide={false} onChange={load} />
                </div>
              ))}
            </section>
          );
        })
      )}
    </div>
  );
};

export default MyPortfolio;
