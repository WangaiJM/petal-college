// The college's figures for a year, by programme.
import { useEffect, useState } from "react";
import { api } from "../../api/client";
import type { YearReport } from "../../api/types";
import { formatDate } from "../../utils/date";
import { errorText } from "../../utils/errors";
import ReportTable from "./ReportTable";
import YearPicker from "./YearPicker";
import { reportPdfUrl } from "./reportOptions";

const Reports = () => {
  const [year, setYear] = useState(new Date().getFullYear());
  const [report, setReport] = useState<YearReport | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let current = true; // a slow answer for another year must not replace this one
    api<YearReport>(`/reports?year=${year}`)
      .then((data) => current && setReport(data))
      .catch((err) => current && setError(errorText(err, "Could not load the report.")));
    return () => { current = false; };
  }, [year]);

  const loaded = report?.year === year ? report : null;
  return (
    <div>
      <div className="portal-heading">
        <h2>Reports</h2>
        <a className="portal-button" href={reportPdfUrl(year)} target="_blank" rel="noreferrer">All as PDF</a>
      </div>
      {error && <p className="portal-error" role="alert">{error}</p>}
      {report && <YearPicker years={report.years} year={year} onChange={(y) => { setYear(y); setError(""); }} />}
      {!loaded ? (
        !error && <p className="portal-muted">Loading the report…</p>
      ) : (
        <>
          <p className="portal-muted">Up to {formatDate(loaded.asOf)}.</p>
          {loaded.tables.map((table) => <ReportTable key={table.id} table={table} year={year} />)}
        </>
      )}
    </div>
  );
};

export default Reports;
