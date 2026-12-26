// Portal home page: for admins and staff four figures, the fee summary and two graphs; for everyone
// quick links, a small calendar, what is coming up, and the latest announcements.
// The figures come from GET /api/dashboard/stats.
import { useEffect, useState, type ComponentType, type SVGProps } from "react";
import { Link } from "react-router";
import { api } from "../api/client";
import type { Announcement, DashboardStats } from "../api/types";
import { useAuth } from "../auth/authContext";
import { formatDate } from "../utils/date";
import Avatar from "./Avatar";
import { photoUrl } from "./profile/photo";
import { AlertIcon, AwardIcon, BookIcon, BriefcaseIcon, CalendarIcon, CapIcon, CheckCircleIcon, FolderIcon, KeyIcon, MailIcon, MegaphoneIcon, PenIcon, UserIcon, UsersIcon, WalletIcon } from "./icons";
import ComingUp from "./calendar/ComingUp";
import MiniCalendar from "./calendar/MiniCalendar";
import FeeSummary from "./dashboard/FeeSummary";
import FeesByMonth from "./dashboard/FeesByMonth";
import TraineesByProgramme from "./dashboard/TraineesByProgramme";
import { managesFees } from "./fees/feeOptions";

type Icon = ComponentType<SVGProps<SVGSVGElement>>;
type Tile = { label: string; value: number; icon: Icon; colour: "lavender" | "green" | "blue" | "peach" };
type QuickLink = { to: string; label: string; icon: Icon };

const Dashboard = () => {
  const { user } = useAuth();
  const showStats = user?.role === "admin" || user?.role === "staff";
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [statsFailed, setStatsFailed] = useState(false);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [noticesFailed, setNoticesFailed] = useState(false);

  useEffect(() => {
    if (!showStats) return;
    api<DashboardStats>("/dashboard/stats").then(setStats).catch(() => setStatsFailed(true));
  }, [showStats]);

  useEffect(() => {
    api<{ announcements: Announcement[] }>("/announcements")
      .then((data) => setAnnouncements(data.announcements.slice(0, 5)))
      .catch(() => setNoticesFailed(true));
  }, []);

  if (!user) return null;

  const tiles: Tile[] = [];
  if (stats) {
    tiles.push(
      { label: "Trainees", value: stats.trainees, icon: CapIcon, colour: "green" },
      { label: "Running cohorts", value: stats.cohorts, icon: UsersIcon, colour: "lavender" },
      { label: "Programmes", value: stats.programmes, icon: BookIcon, colour: "peach" },
    );
    if (stats.newApplications !== null) {
      tiles.push({ label: "New applications", value: stats.newApplications, icon: UserIcon, colour: "blue" });
    }
  }

  const quickLinks: QuickLink[] = [{ to: "/portal/announcements", label: "Announcements", icon: MegaphoneIcon }];
  const isLearner = user.role === "trainee" || user.role === "guardian";
  quickLinks.unshift(
    { to: "/portal/my-timetable", label: user.role === "guardian" ? "Timetables" : "My timetable", icon: CalendarIcon },
    { to: isLearner ? "/portal/my-attendance" : "/portal/attendance", label: user.role === "trainee" ? "My attendance" : "Attendance", icon: CheckCircleIcon },
  );
  quickLinks.push({ to: isLearner ? "/portal/my-attachment" : "/portal/attachments", label: user.role === "trainee" ? "My attachment" : isLearner ? "Attachment" : "Attachments", icon: BriefcaseIcon });
  if (user.role === "trainee") quickLinks.unshift({ to: "/portal/my-details", label: "My details", icon: UserIcon });
  if (user.role === "guardian") quickLinks.unshift({ to: "/portal/my-details", label: "My trainees", icon: UserIcon });
  if (user.role === "trainee") quickLinks.unshift({ to: "/portal/my-cdacc", label: "My CDACC results", icon: AwardIcon });
  if (user.role === "guardian") quickLinks.unshift({ to: "/portal/my-cdacc", label: "CDACC results", icon: AwardIcon });
  if (user.role === "trainee") quickLinks.unshift({ to: "/portal/my-portfolio", label: "My portfolio", icon: FolderIcon });
  if (user.role === "guardian") quickLinks.unshift({ to: "/portal/my-portfolio", label: "Portfolios", icon: FolderIcon });
  if (user.role === "trainee") quickLinks.unshift({ to: "/portal/my-results", label: "My results", icon: PenIcon });
  if (user.role === "guardian") quickLinks.unshift({ to: "/portal/my-results", label: "Results", icon: PenIcon });
  if (showStats) quickLinks.unshift({ to: "/portal/trainees", label: "Trainees", icon: CapIcon });
  if (user.role === "staff") quickLinks.unshift({ to: "/portal/my-units", label: "My units", icon: BookIcon });
  if (user.role === "admin") quickLinks.unshift({ to: "/portal/cohorts", label: "Cohorts", icon: BookIcon });
  if (user.role === "trainee") quickLinks.push({ to: "/portal/my-fees", label: "My fees", icon: WalletIcon });
  if (user.role === "guardian") quickLinks.push({ to: "/portal/my-fees", label: "Fees", icon: WalletIcon });
  if (managesFees(user)) quickLinks.push({ to: "/portal/fees", label: "Fee balances", icon: WalletIcon });
  if (managesFees(user)) quickLinks.push({ to: "/portal/applications", label: "Applications", icon: UserIcon });
  if (showStats) quickLinks.push({ to: "/portal/evidence-to-check", label: "Evidence to check", icon: FolderIcon });
  if (showStats) quickLinks.push({ to: "/portal/announcements/manage", label: "Post an announcement", icon: PenIcon });
  if (user.role === "admin") {
    quickLinks.push(
      { to: "/portal/results-to-release", label: "Results to release", icon: PenIcon },
      { to: "/portal/cdacc", label: "CDACC registration", icon: AwardIcon },
      { to: "/portal/messages", label: "Website messages", icon: MailIcon },
      { to: "/portal/users", label: "Manage users", icon: UsersIcon },
    );
  }
  quickLinks.push({ to: "/portal/change-password", label: "Change password", icon: KeyIcon });

  return (
    <div className="dash">
      <div className="dash__main">
        <div className="dash__title">
          <Link to="/portal/profile" title="My Profile" aria-label="My Profile">
            <Avatar name={`${user.firstName} ${user.lastName}`} className="dash__avatar" photoUrl={photoUrl(user.photo)} />
          </Link>
          <div>
            <h2>Dashboard</h2>
            <p className="portal-muted">
              Welcome, {user.firstName} ·{" "}
              {new Date().toLocaleDateString("en-KE", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
            </p>
          </div>
        </div>

        {statsFailed && <p className="portal-error" role="alert">Could not load the dashboard figures. Try reloading the page.</p>}

        {tiles.length > 0 && (
          <div className="dash-tiles">
            {tiles.map(({ label, value, icon: TileIcon, colour }) => (
              <div key={label} className={`dash-tile dash-tile--${colour}`}>
                <span className="dash-tile__badge">
                  <TileIcon />
                </span>
                <span className="dash-tile__label">{label}</span>
                <strong className="dash-tile__value">{value}</strong>
              </div>
            ))}
          </div>
        )}

        {stats?.fees && <FeeSummary fees={stats.fees} />}
        {stats && (
          <div className="dash-charts">
            {stats.fees && <FeesByMonth months={stats.fees.months} />}
            <TraineesByProgramme programmes={stats.byProgramme} />
          </div>
        )}

        <section className="dash-card">
          <div className="dash-card__head">
            <h3>Quick links</h3>
          </div>
          <div className="quick-links">
            {quickLinks.map(({ to, label, icon: LinkIcon }) => (
              <Link key={to} to={to} className="quick-link">
                <LinkIcon />
                {label}
              </Link>
            ))}
          </div>
        </section>
      </div>

      <aside className="dash__side">
        <MiniCalendar />
        <ComingUp />
        <section className="dash-side-card">
          <div className="dash-card__head">
            <h3>Notice board</h3>
            <Link to="/portal/announcements">See all</Link>
          </div>
          {announcements.length === 0 ? (
            <p className="portal-muted">
              {noticesFailed ? "Could not load the announcements." : "There are no announcements right now."}
            </p>
          ) : (
            <ul className="notices">
              {announcements.map((item) => (
                <li key={item.id}>
                  <Link to="/portal/announcements" className="notice">
                    <span className={`notice__thumb${item.pinned ? " is-pinned" : ""}`} aria-hidden="true">
                      {item.pinned ? <AlertIcon /> : <MegaphoneIcon />}
                    </span>
                    <span className="notice__text">
                      <strong>{item.title}</strong>
                      <small>
                        {item.authorName ? `By ${item.authorName} · ` : ""}
                        {formatDate(item.publishAt)}
                      </small>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </aside>
    </div>
  );
};

export default Dashboard;
