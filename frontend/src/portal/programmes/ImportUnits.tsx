// Admin: add many units at once from a CSV file, for one programme or several.
// Step 1 checks the file and shows what will happen; step 2 saves it.
import { useState, type FormEvent } from "react";
import { Link } from "react-router";
import { api } from "../../api/client";
import type { UnitImportResult } from "../../api/types";
import { errorText } from "../../utils/errors";
import { downloadFile } from "../../utils/files";

// The template's header row and example rows. Keep in step with backend unitImport.ts.
const templateCsv = [
  "programme_code,unit_code,unit_name,unit_type,module,hours",
  "ICT6,EXAMPLE-01,Communication skills,Basic,1,40",
  "ICT6,EXAMPLE-02,Set up a computer network,Core,2,120",
].join("\r\n");

const actionNames = { create: "Add", skip: "Skip", error: "Problem" };

const ImportUnits = () => {
  const [csv, setCsv] = useState("");
  const [result, setResult] = useState<UnitImportResult | null>(null);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState("");

  const chooseFile = async (file: File | undefined) => {
    setResult(null);
    setError("");
    setCsv(file ? await file.text() : "");
  };

  const send = async (dryRun: boolean) => {
    setWorking(true);
    setError("");
    try {
      setResult(await api<UnitImportResult>("/units/import", { method: "POST", body: { csv, dryRun } }));
    } catch (err) {
      setError(errorText(err, "Could not import the file."));
    } finally {
      setWorking(false);
    }
  };

  const handleCheck = (event: FormEvent) => {
    event.preventDefault();
    send(true);
  };

  const done = result !== null && !result.dryRun;

  return (
    <div>
      <p><Link to="/portal/programmes">← All programmes</Link></p>
      <h2>Import units</h2>

      <div className="portal-card">
        <h3>1. Fill in the template</h3>
        <p>One row per unit. Add the programmes first: each row names one by its short code.</p>
        <ul className="portal-list portal-muted">
          <li><strong>unit_type</strong> is Basic, Common or Core.</li>
          <li><strong>module</strong> is the module's number (1 if left empty). <strong>hours</strong> can be left empty.</li>
          <li>Units already in the system (same programme and code) are skipped, not changed.</li>
          <li>In Excel, use File → Save As → “CSV UTF-8”.</li>
        </ul>
        <button
          type="button"
          className="portal-button portal-button--light"
          onClick={() => downloadFile("unit-import-template.csv", templateCsv, "text/csv")}
        >
          Download template
        </button>
      </div>

      <form className="portal-card portal-form" onSubmit={handleCheck}>
        <h3>2. Check the file</h3>
        <label className="portal-field">
          CSV file
          <input type="file" accept=".csv,text/csv" onChange={(e) => chooseFile(e.target.files?.[0])} required />
        </label>
        {error && <p className="portal-error" role="alert">{error}</p>}
        <button className="portal-button" type="submit" disabled={working || !csv}>
          {working ? "Working…" : "Check file"}
        </button>
      </form>

      {result && (
        <div className="portal-card">
          <h3>{done ? "3. Import finished" : "3. Preview: nothing is saved yet"}</h3>
          <p>
            {done ? "Added" : "Will add"} <strong>{result.summary.create}</strong> · Skipped{" "}
            <strong>{result.summary.skip}</strong> · Problems <strong>{result.summary.error}</strong>
          </p>
          {!done && result.summary.error > 0 && (
            <p className="portal-muted">
              Rows with problems are not added. Fix them and check again, or import the rest now.
            </p>
          )}
          {!done && result.summary.create > 0 && (
            <p>
              <button type="button" className="portal-button" disabled={working} onClick={() => send(false)}>
                Import {result.summary.create} {result.summary.create === 1 ? "unit" : "units"}
              </button>
            </p>
          )}

          <div className="portal-table-wrap">
            <table className="portal-table">
              <thead>
                <tr>
                  <th>Row</th>
                  <th>Programme</th>
                  <th>Code</th>
                  <th>Unit</th>
                  <th>Result</th>
                  <th>Notes</th>
                </tr>
              </thead>
              <tbody>
                {result.rows.map((row) => (
                  <tr key={row.line}>
                    <td>{row.line}</td>
                    <td>{row.programmeCode}</td>
                    <td>{row.code}</td>
                    <td>{row.name}</td>
                    <td>
                      <span className={`portal-status${row.action === "error" ? " portal-status--failed" : row.action === "create" ? " portal-status--live" : ""}`}>
                        {done && row.action === "create" ? "Added" : actionNames[row.action]}
                      </span>
                    </td>
                    <td>{row.messages.join(" ")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

export default ImportUnits;
