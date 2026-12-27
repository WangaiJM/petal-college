// Admin: add many trainees at once from a CSV file.
// Step 1 checks the file and shows what will happen; step 2 saves it.
import { useState, type FormEvent } from "react";
import { Link } from "react-router";
import { api } from "../../api/client";
import type { TraineeImportResult } from "../../api/types";
import { errorText } from "../../utils/errors";
import { csvValue, downloadFile } from "../../utils/files";

// The template's header row and an example row. Keep in step with backend traineeImport.ts.
const templateCsv = [
  "admission_no,first_name,middle_name,last_name,cohort,date_of_birth,id_type,id_number,kcse_grade,disability,phone,email,admission_date,cdacc_reg_no,contact_name,contact_phone,sponsor",
  "EXAMPLE/001,Jane,Wanjiru,Kamau,ICT6 Jan 2027,25/03/2006,National ID,12345678,C-,No,0712345678,jane@example.com,11/01/2027,,Mary Kamau,0722345678,",
].join("\r\n");

const actionNames = { create: "Add", skip: "Skip", error: "Problem" };

const ImportTrainees = () => {
  const [csv, setCsv] = useState("");
  const [createLogins, setCreateLogins] = useState(true);
  const [result, setResult] = useState<TraineeImportResult | null>(null);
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
      setResult(await api<TraineeImportResult>("/trainees/import", { method: "POST", body: { csv, createLogins, dryRun } }));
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
  const withPasswords = done ? result.rows.filter((row) => row.password) : [];

  const downloadPasswords = () => {
    const rows = withPasswords.map((row) => [row.admissionNo, row.name, row.cohort, row.password].map(csvValue).join(","));
    downloadFile("trainee-logins.csv", ["Admission no,Name,Cohort,Temporary password", ...rows].join("\r\n"), "text/csv");
  };

  return (
    <div>
      <p><Link to="/portal/trainees">← All trainees</Link></p>
      <h2>Import trainees</h2>

      <div className="portal-card">
        <h3>1. Fill in the template</h3>
        <p>
          One row per trainee, at most 500 at a time. Only <strong>admission_no</strong>, <strong>first_name</strong> and{" "}
          <strong>last_name</strong> are required.
        </p>
        <ul className="portal-list portal-muted">
          <li><strong>cohort</strong> is its name on the <Link to="/portal/cohorts">Cohorts</Link> page, e.g. ICT6 Jan 2027. Add the cohorts first.</li>
          <li>Dates are written DD/MM/YYYY.</li>
          <li><strong>id_type</strong> is National ID, Birth certificate or Passport (National ID if left empty).</li>
          <li>Trainees already in the system (same admission number) are skipped, not changed.</li>
          <li>In Excel, use File → Save As → “CSV UTF-8”.</li>
        </ul>
        <button
          type="button"
          className="portal-button portal-button--light"
          onClick={() => downloadFile("trainee-import-template.csv", templateCsv, "text/csv")}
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
        <label className="portal-field portal-field--inline">
          <input type="checkbox" checked={createLogins} onChange={(e) => setCreateLogins(e.target.checked)} disabled={done} />
          Make a login for each new trainee, with her own temporary password
        </label>
        {error && <p className="portal-error" role="alert">{error}</p>}
        <button className="portal-button" type="submit" disabled={working || !csv || done}>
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
            <p className="portal-muted">Rows with problems are not added. Fix them and check again, or import the rest now.</p>
          )}
          {!done && result.summary.create > 0 && (
            <p>
              <button type="button" className="portal-button" disabled={working} onClick={() => send(false)}>
                {working ? "Importing…" : `Import ${result.summary.create} ${result.summary.create === 1 ? "trainee" : "trainees"}`}
              </button>
            </p>
          )}
          {withPasswords.length > 0 && (
            <div className="portal-notice">
              <p>
                <strong>Save the temporary passwords now.</strong> They are not shown again once you leave this page. Give
                each trainee only her own, then delete the file.
              </p>
              <button type="button" className="portal-button" onClick={downloadPasswords}>Download passwords</button>
            </div>
          )}

          <div className="portal-table-wrap">
            <table className="portal-table">
              <thead>
                <tr>
                  <th>Row</th>
                  <th>Admission no.</th>
                  <th>Name</th>
                  <th>Cohort</th>
                  <th>Result</th>
                  <th>Notes</th>
                </tr>
              </thead>
              <tbody>
                {result.rows.map((row) => (
                  <tr key={row.line}>
                    <td>{row.line}</td>
                    <td>{row.admissionNo}</td>
                    <td>{row.name}</td>
                    <td>{row.cohort}</td>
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

export default ImportTrainees;
