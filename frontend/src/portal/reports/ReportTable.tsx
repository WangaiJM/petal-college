// One table of a report, with its total and a button to open it in Excel.
import type { ReportTableData } from "../../api/types";
import { cellText, downloadTable } from "./reportOptions";

type Props = { table: ReportTableData; year: number };

const ReportTable = ({ table, year }: Props) => (
  <section className="report-section">
    <div className="portal-heading portal-heading--section">
      <h3>{table.title}</h3>
      {table.rows.length > 0 && (
        <button type="button" className="portal-button portal-button--light" onClick={() => downloadTable(table, year)} aria-label={`Download ${table.title} as CSV`}>
          Download CSV
        </button>
      )}
    </div>
    {table.rows.length === 0 ? (
      <p className="portal-muted">Nothing recorded for {year}.</p>
    ) : (
      <div className="portal-table-wrap">
        <table className="portal-table report-table">
          <thead>
            <tr><th>{table.first}</th>{table.columns.map((c) => <th key={c}>{c}</th>)}</tr>
          </thead>
          <tbody>
            {table.rows.map((row) => (
              <tr key={row.label + row.small}>
                <td>{row.label}{row.small && <><br /><small className="portal-muted">{row.small}</small></>}</td>
                {row.cells.map((cell, i) => <td key={table.columns[i]}>{cellText(cell)}</td>)}
              </tr>
            ))}
          </tbody>
          {table.total && (
            <tfoot>
              <tr><th>Total</th>{table.total.map((cell, i) => <th key={table.columns[i]}>{cellText(cell)}</th>)}</tr>
            </tfoot>
          )}
        </table>
      </div>
    )}
    {table.note && <p className="portal-muted report-section__note">{table.note}</p>}
  </section>
);

export default ReportTable;
