// Builds the Express app: security, parsing, logging, then the routes.
import express from "express";
import cookieParser from "cookie-parser";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import { env, isProduction } from "./config/env.js";
import { errorHandler, notFound } from "./middleware/error.js";
import announcementRoutes from "./modules/announcements/announcements.routes.js";
import applicationRoutes from "./modules/applications/applications.routes.js";
import assessmentRoutes from "./modules/assessment/assessment.routes.js";
import attachmentRoutes from "./modules/attachments/attachments.routes.js";
import attendanceRoutes from "./modules/attendance/attendance.routes.js";
import { auditTrail } from "./modules/audit/audit.js";
import auditRoutes from "./modules/audit/audit.routes.js";
import authRoutes from "./modules/auth/auth.routes.js";
import cdaccRoutes from "./modules/cdacc/cdacc.routes.js";
import cohortRoutes from "./modules/cohorts/cohorts.routes.js";
import contactRoutes from "./modules/contact/contact.routes.js";
import dashboardRoutes from "./modules/dashboard/dashboard.routes.js";
import emailRoutes from "./modules/email/email.routes.js";
import eventRoutes from "./modules/events/events.routes.js";
import feeRoutes from "./modules/fees/fees.routes.js";
import galleryRoutes from "./modules/gallery/gallery.routes.js";
import certificateRoutes from "./modules/certificates/certificates.routes.js";
import graduateRoutes from "./modules/graduates/graduates.routes.js";
import { maintenanceGate } from "./modules/maintenance/maintenance.js";
import maintenanceRoutes from "./modules/maintenance/maintenance.routes.js";
import portfolioRoutes from "./modules/portfolio/portfolio.routes.js";
import profileRoutes from "./modules/profile/profile.routes.js";
import progressionRoutes from "./modules/progression/progression.routes.js";
import departmentRoutes from "./modules/programmes/departments.routes.js";
import programmeRoutes from "./modules/programmes/programmes.routes.js";
import unitRoutes from "./modules/programmes/units.routes.js";
import reportRoutes from "./modules/reports/reports.routes.js";
import mediaRoutes from "./modules/site/media.routes.js";
import siteRoutes from "./modules/site/site.routes.js";
import storeRoutes from "./modules/store/store.routes.js";
import timetableRoutes from "./modules/timetable/timetable.routes.js";
import traineeRoutes from "./modules/trainees/trainees.routes.js";
import userRoutes from "./modules/users/users.routes.js";

const app = express();

// Needed behind a hosting proxy so rate limiting sees the real visitor address.
if (isProduction) app.set("trust proxy", 1);

app.use(helmet());
app.use(cors({ origin: env.FRONTEND_URL, credentials: true }));
app.use(express.json({ limit: "2mb" }));
app.use(cookieParser());
app.use(morgan(isProduction ? "combined" : "dev"));

// Records every change made by a logged-in user, once the response is sent (see audit.ts).
app.use(auditTrail);

app.get("/api/health", (_req, res) => {
  res.json({ status: "ok", time: new Date().toISOString() });
});

// Maintenance mode: closes the portal (not the public website) for all but the super admin.
app.use(maintenanceGate);
app.use("/api/maintenance", maintenanceRoutes);

app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/profile", profileRoutes);
app.use("/api/departments", departmentRoutes);
app.use("/api/programmes", programmeRoutes);
app.use("/api/units", unitRoutes);
app.use("/api/cohorts", cohortRoutes);
app.use("/api/trainees", traineeRoutes);
app.use("/api/assessment", assessmentRoutes);
app.use("/api/portfolio", portfolioRoutes);
app.use("/api/cdacc", cdaccRoutes);
app.use("/api/progression", progressionRoutes);
app.use("/api/certificates", certificateRoutes);
app.use("/api/fees", feeRoutes);
app.use("/api/applications", applicationRoutes);
app.use("/api/timetable", timetableRoutes);
app.use("/api/attendance", attendanceRoutes);
app.use("/api/attachments", attachmentRoutes);
app.use("/api/graduates", graduateRoutes);
app.use("/api/store", storeRoutes);
app.use("/api/events", eventRoutes);
app.use("/api/site", siteRoutes);
app.use("/api/media", mediaRoutes);
app.use("/api/gallery", galleryRoutes);
app.use("/api/contact", contactRoutes);
app.use("/api/announcements", announcementRoutes);
app.use("/api/email-log", emailRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/reports", reportRoutes);
app.use("/api/audit", auditRoutes);

app.use(notFound);
app.use(errorHandler);

export default app;
