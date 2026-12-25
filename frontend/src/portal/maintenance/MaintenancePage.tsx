// The page everyone but the super admin sees while the portal is closed for maintenance.
// `children` lets the login page add the super admin's own login below it.
import "../portal.scss";
import type { ReactNode } from "react";
import { Link } from "react-router";
import { COLLEGE_PHONE, COLLEGE_PHONE_LINK } from "../../utils/college";
import { formatUntil, type MaintenanceStatus } from "./maintenanceOptions";

type Props = { status: MaintenanceStatus; children?: ReactNode };

const MaintenancePage = ({ status, children }: Props) => {
  const until = formatUntil(status.until);

  return (
    <div className="maintenance-page">
      <div className="maintenance-card" role="status">
        <img className="maintenance-card__logo" src="/images/logo.png" alt="" />
        <p className="maintenance-card__college">Petal Ladies VTC · College Portal</p>
        <span className="maintenance-card__icon" aria-hidden="true">🛠</span>
        <h1>We'll be back soon</h1>
        <p className="maintenance-card__lead">The college portal is closed for maintenance.</p>
        {until && (
          <p className="maintenance-card__until">
            Expected back: <strong>{until}</strong>
          </p>
        )}
        <p className="maintenance-card__message">{status.message}</p>
        <div className="maintenance-card__actions">
          <button type="button" className="portal-button" onClick={() => window.location.reload()}>
            Try again
          </button>
          <Link to="/" className="portal-button portal-button--light">
            Go to the college website
          </Link>
        </div>
        <p className="portal-muted maintenance-card__contact">
          Something urgent? Call the college office on <a href={COLLEGE_PHONE_LINK}>{COLLEGE_PHONE}</a>.
        </p>
        {children}
      </div>
    </div>
  );
};

export default MaintenancePage;
