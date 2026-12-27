// The figures the government's annual return asks for, and what is missing from them.
import { useEffect, useState } from "react";
import { Link } from "react-router";
import { api } from "../../api/client";
import type { AnnualReturnData } from "../../api/types";
import { useAuth } from "../../auth/authContext";
import { formatDate } from "../../utils/date";
import { errorText } from "../../utils/errors";
import ReportTable from "./ReportTable";
import YearPicker from "./YearPicker";
import { returnPdfUrl } from "./reportOptions";

const AnnualReturn = () => {
  const isAdmin = useAuth().user?.role === "admin";
  const [year, setYear] = useState(new Date().getFullYear());
  const [report, setReport] = useState<AnnualReturnData | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let current = true; // a slow answer for another year must not replace this one
    api<AnnualReturnData>(`/reports/return?year=${year}`)
      .then((data) => current && setReport(data))
      .catch((err) => current && setError(errorText(err, "Could not load the annual return.")));
    return () => { current = false; };
  }, [year]);

  const loaded = report?.year === year ? report : null;
  return (
    <div>
      <div className="portal-heading">
        <h2>Annual Return</h2>
        <a className="portal-button" href={returnPdfUrl(year)} target="_blank" rel="noreferrer">PDF</a>
      </div>
      <p>The figures the government asks colleges for each year. Copy them into its own form; nothing is sent from here. All trainees are women.</p>
      {error && <p className="portal-error" role="alert">{error}</p>}
      {report && <YearPicker years={report.years} year={year} onChange={(y) => { setYear(y); setError(""); }} />}
      {!loaded ? (
        !error && <p className="portal-muted">Loading the annual return…</p>
      ) : (
        <>
          {(loaded.gaps.length > 0 || loaded.staffGaps > 0) && (
            <section className="portal-card">
              <h3>Put right first</h3>
              {loaded.gaps.map((gap) => (
                <details key={gap.text} className="report-gap">
                  <summary>{gap.text}: {gap.people.length}</summary>
                  <ul>{gap.people.map((p) => <li key={p.id}><Link to={`/portal/trainees/${p.id}`}>{p.name}</Link></li>)}</ul>
                </details>
              ))}
              {loaded.staffGaps > 0 && (
                <p>Staff with something not known: {loaded.staffGaps}. {isAdmin && <Link to="/portal/reports/staff">Fill in staff details</Link>}</p>
              )}
            </section>
          )}
          <p className="portal-muted">Up to {formatDate(loaded.asOf)}.</p>
          {loaded.tables.map((table) => <ReportTable key={table.id} table={table} year={year} />)}
        </>
      )}
    </div>
  );
};

export default AnnualReturn;
