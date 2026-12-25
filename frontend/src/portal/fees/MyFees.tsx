// A trainee's own fees, or those of a guardian's trainees.
import { useEffect, useState } from "react";
import { api } from "../../api/client";
import type { FeeStatement } from "../../api/types";
import { useAuth } from "../../auth/authContext";
import { formatDate } from "../../utils/date";
import { errorText } from "../../utils/errors";
import InvoiceItems from "./InvoiceItems";
import StatementTable from "./StatementTable";
import { balanceText, kes, methodName, receiptUrl, statementUrl } from "./feeOptions";

const MyFees = () => {
  const isTrainee = useAuth().user?.role === "trainee";
  const [statements, setStatements] = useState<FeeStatement[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api<{ statements: FeeStatement[] }>("/fees/mine")
      .then((data) => setStatements(data.statements))
      .catch((err) => setError(errorText(err, "Could not load the fees.")));
  }, []);

  return (
    <div>
      <div className="portal-heading">
        <h2>{isTrainee ? "My Fees" : "Fees"}</h2>
      </div>
      {error ? (
        <p className="portal-error" role="alert">{error}</p>
      ) : !statements ? (
        <p className="portal-muted">Loading fees…</p>
      ) : statements.length === 0 ? (
        <p className="portal-muted">
          {isTrainee
            ? "Your college record is not linked to this login yet. Please contact the college office."
            : "No trainee is linked to your account yet. Please contact the college office."}
        </p>
      ) : (
        statements.map((s) => (
          <section key={s.trainee.id} className="portal-card">
            <h3>{s.trainee.name}</h3>
            <p className="portal-muted">{[s.trainee.admissionNo, s.trainee.programmeName, s.trainee.cohortName].filter(Boolean).join(" · ")}</p>
            <p>
              <strong className={s.totals.balance > 0 ? "fee-due" : undefined}>{balanceText(s.totals.balance)}</strong>
              {s.lines.length > 0 && <>{" · "}<a href={statementUrl(s.trainee.id)} target="_blank" rel="noreferrer">Statement (PDF)</a></>}
            </p>
            <StatementTable lines={s.lines} />
            {s.invoices.map((invoice) => (
              <details key={invoice.id} className="fee-details">
                <summary>Term {invoice.term} {invoice.year}: {kes(invoice.total)}</summary>
                <InvoiceItems invoice={invoice} />
              </details>
            ))}
            {s.payments.length > 0 && (
              <>
                <h4 className="results-list__title">Receipts</h4>
                <ul className="fee-list">
                  {s.payments.map((p) => (
                    <li key={p.id}>
                      {formatDate(p.date)} · {kes(p.amount)} · {methodName(p.method)}
                      <a className="fee-list__link" href={receiptUrl(p.id)} target="_blank" rel="noreferrer">{p.receiptNo}</a>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>
        ))
      )}
    </div>
  );
};

export default MyFees;
