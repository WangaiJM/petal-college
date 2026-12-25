import { lazy, Suspense } from "react";
import { Routes, Route } from "react-router";

import HomePage from "../pages/Home/HomePage";
import About from "../pages/About/About";
import Contacts from "../pages/Contacts/Contacts";
import Admissions from "../pages/Admissions/Admissions";
import Gallery from "../pages/Gallery/Gallery";
import Programs from "../pages/Programs/Programs";
import Donate from "../pages/Donate/Donate";
import ProtectedRoute from "../portal/ProtectedRoute";

// The portal is loaded only when it is opened, so website visitors don't download it.
const Login = lazy(() => import("../portal/Login"));
const ForgotPassword = lazy(() => import("../portal/ForgotPassword"));
const ResetPassword = lazy(() => import("../portal/ResetPassword"));
const PortalLayout = lazy(() => import("../portal/PortalLayout"));
const Dashboard = lazy(() => import("../portal/Dashboard"));
const ChangePassword = lazy(() => import("../portal/ChangePassword"));
const Announcements = lazy(() => import("../portal/announcements/Announcements"));
const ManageAnnouncements = lazy(() => import("../portal/announcements/ManageAnnouncements"));
const Messages = lazy(() => import("../portal/admin/Messages"));
const EmailLog = lazy(() => import("../portal/admin/EmailLog"));
const Users = lazy(() => import("../portal/admin/Users"));
const AuditLog = lazy(() => import("../portal/admin/AuditLog"));
const MaintenanceSettings = lazy(() => import("../portal/maintenance/MaintenanceSettings"));

const AppRoutes = () => {
  return (
    <Suspense fallback={<p className="portal-loading">Loading…</p>}>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/about" element={<About />} />
        <Route path="/admissions" element={<Admissions />} />
        <Route path="/programs" element={<Programs />} />
        <Route path="/gallery" element={<Gallery />} />
        <Route path="/donate" element={<Donate />} />
        <Route path="/contacts" element={<Contacts />} />

        <Route path="/login" element={<Login />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />

        {/* Portal pages. Each one says who may open it; the backend checks again. */}
        <Route path="/portal" element={<ProtectedRoute><PortalLayout /></ProtectedRoute>}>
          <Route index element={<Dashboard />} />
          <Route path="change-password" element={<ChangePassword />} />
          <Route path="announcements" element={<Announcements />} />
          <Route path="announcements/manage" element={<ProtectedRoute roles={["admin", "staff"]}><ManageAnnouncements /></ProtectedRoute>} />
          <Route path="messages" element={<ProtectedRoute roles={["admin"]}><Messages /></ProtectedRoute>} />
          <Route path="users" element={<ProtectedRoute roles={["admin"]}><Users /></ProtectedRoute>} />
          <Route path="email-log" element={<ProtectedRoute superAdmin><EmailLog /></ProtectedRoute>} />
          <Route path="audit-log" element={<ProtectedRoute superAdmin><AuditLog /></ProtectedRoute>} />
          <Route path="maintenance" element={<ProtectedRoute superAdmin><MaintenanceSettings /></ProtectedRoute>} />
        </Route>
      </Routes>
    </Suspense>
  );
};
export default AppRoutes;
