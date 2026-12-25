// Marks from a CSV file, on the mark sheet page. Checked first, then saved.
import { useState, type FormEvent } from "react";
import { api } from "../../api/client";
import type { MarkSheetData, MarksImportResult } from "../../api/types";
import { errorText } from "../../utils/errors";
import { csvValue, downloadFile } from "../../utils/files";
import { markText } from "./assessmentOptions";

type Props = { data: MarkSheetData; onImported: () => Promise<void>; onClose: () => void };

const actionNames = { save: "Save", skip: "Skip", error: "Problem" };

const ImportMarks = ({ data, onImported, onClose }: Props) => {
  const [csv, setCsv] = useState("");
  const [result, setResult] = useState<MarksImportResult | null>(null);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState("");
  const done = result !== null && !result.dryRun;

  // The trainees who can still be marked, with the marks they have so far.
  const downloadTemplate = () => {
    const header = ["admission_no", "name", ...data.items.map((i) => i.name), "comment"];
    const rows = data.rows
      .filter((r) => !r.released && !r.hasLeft)
      .map((r) => [r.admissionNo, r.name, ...data.items.map((i) => markText(r.marks[i.id])), r.comment]);
    const text = [header, ...rows].map((row) => row.map(csvValue).join(",")).join("\r\n");
    downloadFile(`marks-${data.cohortName}-${data.unit.code}.csv`.replace(/[^A-Za-z0-9.-]+/g, "-"), text, "text/csv");
  };

  const send = async (dryRun: boolean) => {
    setWorking(true);
    setError("");
    try {
      const path = `/assessment/cohorts/${data.cohortId}/units/${data.unit.id}/import`;
      setResult(await api<MarksImportResult>(path, { method: "POST", body: { csv, dryRun } }));
      if (!dryRun) await onImported();
    } catch (err) {
      setError(errorText(err, "Could not import the file."));
    } finally {
      setWorking(false);
    }
  };

  const chooseFile = async (file: File | undefined) => {
    setResult(null);
    setError("");
    setCsv(file ? await file.text() : "");
  };

  const handleCheck = (event: FormEvent) => {
    event.preventDefault();
    send(true);
  };

  return (
    <section className="portal-card mark-sheet__import">
      <div className="portal-heading">
        <h3>Import marks from a file</h3>
        <button type="button" className="link-button" onClick={onClose}>Close</button>
      </div>
      <p>
        <button type="button" className="link-button" onClick={downloadTemplate}>Download the mark sheet</button>, fill it in, and
        choose it here. In Excel, save it as “CSV UTF-8”. Type A for absent. Empty boxes change nothing.
      </p>
      <form className="portal-form" onSubmit={handleCheck}>
        <label className="portal-field">
          CSV file
          <input type="file" accept=".csv,text/csv" onChange={(e) => chooseFile(e.target.files?.[0])} required />
        </label>
        {error && <p className="portal-error" role="alert">{error}</p>}
        <button className="portal-button" type="submit" disabled={working || !csv || done}>{working ? "Working…" : "Check file"}</button>
      </form>

      {result && (
        <>
          <h3>{done ? "Import finished" : "Preview: nothing is saved yet"}</h3>
          <p>
            {done ? "Saved" : "Will save"} <strong>{result.summary.save}</strong> · Skipped <strong>{result.summary.skip}</strong> ·
            Problems <strong>{result.summary.error}</strong>
          </p>
          {result.unknownColumns.length > 0 && (
            <p className="portal-notice">These columns match no assessment and are ignored: {result.unknownColumns.join(", ")}.</p>
          )}
          {!done && result.summary.save > 0 && (
            <p>
              <button type="button" className="portal-button" disabled={working} onClick={() => send(false)}>
                Save marks for {result.summary.save} {result.summary.save === 1 ? "trainee" : "trainees"}
              </button>
            </p>
          )}
          <div className="portal-table-wrap">
            <table className="portal-table">
              <thead><tr><th>Row</th><th>Trainee</th><th>Result</th><th>Notes</th></tr></thead>
              <tbody>
                {result.rows.map((row) => (
                  <tr key={row.line}>
                    <td>{row.line}</td>
                    <td>{row.name}<br /><small className="portal-muted">{row.admissionNo}</small></td>
                    <td>
                      <span className={`portal-status${row.action === "error" ? " portal-status--failed" : row.action === "save" ? " portal-status--live" : ""}`}>
                        {done && row.action === "save" ? "Saved" : actionNames[row.action]}
                      </span>
                    </td>
                    <td>{row.messages.join(" ")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
};

export default ImportMarks;
