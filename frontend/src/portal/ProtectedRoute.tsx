// Wrap portal pages with this so only logged-in users (optionally with certain roles) can see them.
import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router";
import { useAuth, type Role, type User } from "../auth/authContext";
import { managesAttachments } from "./attachment/attachmentOptions";
import { managesFees } from "./fees/feeOptions";

type Props = {
  children: ReactNode;
  roles?: Role[]; // leave out to allow any logged-in user
  superAdmin?: boolean; // only the super admin
  fees?: boolean; // only admins and the bursar
  hosts?: boolean; // only admins and the industrial liaison officer
  allow?: (user: User) => boolean; // any other rule
};

const ProtectedRoute = ({ children, roles, superAdmin, fees, hosts, allow }: Props) => {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) return <p className="portal-loading">Loading…</p>;

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  // New accounts and reset passwords must pick their own password first.
  if (user.mustChangePassword && location.pathname !== "/portal/change-password") {
    return <Navigate to="/portal/change-password" replace />;
  }

  const refused = (roles && !roles.includes(user.role)) || (superAdmin && !user.isSuperAdmin) || (fees && !managesFees(user)) || (hosts && !managesAttachments(user)) || (allow && !allow(user));
  if (refused) {
    return (
      <div className="portal-card">
        <h2>Not allowed</h2>
        <p>You do not have permission to view this page.</p>
      </div>
    );
  }

  return children;
};

export default ProtectedRoute;
