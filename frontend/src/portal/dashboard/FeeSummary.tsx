// The fees of all active trainees in four figures, with a bar for the share that is covered.
import { Link } from "react-router";
import type { DashboardFees } from "../../api/types";
import { kes } from "../fees/feeOptions";

type Props = { fees: DashboardFees };

const FeeSummary = ({ fees }: Props) => {
  // What is billed and no longer owed. Rounded down, so that 100% means everyone has paid.
  const covered = fees.billed === 0 ? 0 : Math.floor(((fees.billed - fees.owed) * 100) / fees.billed);
  return (
    <section className="dash-card">
      <div className="dash-card__head">
        <h3>Fee summary</h3>
        <Link to="/portal/fees">Fee balances</Link>
      </div>
      {fees.billed === 0 && fees.paid === 0 ? (
        <p className="portal-muted">Nobody has been billed yet.</p>
      ) : (
        <>
          <dl className="fee-figures">
            <div>
              <dt>Billed</dt>
              <dd>{kes(fees.billed)}</dd>
            </div>
            <div>
              <dt>Paid</dt>
              <dd>{kes(fees.paid)}</dd>
            </div>
            <div>
              <dt>Still owed</dt>
              <dd>{kes(fees.owed)}</dd>
            </div>
            <div>
              <dt>Trainees who owe</dt>
              <dd>{fees.owing}</dd>
            </div>
          </dl>
          <div className="fee-meter" aria-hidden="true">
            <span style={{ width: `${covered}%` }} />
          </div>
          <p className="portal-muted">
            {covered}% of what was billed is covered.{fees.credit > 0 && ` ${kes(fees.credit)} was paid ahead.`} Active trainees only.
          </p>
        </>
      )}
    </section>
  );
};

export default FeeSummary;
