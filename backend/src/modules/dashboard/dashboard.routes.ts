// Figures for the top of the dashboard. Admins and staff only; more are added as modules are built.
import { Router } from "express";
import { requireAuth, requireRole } from "../../middleware/auth.js";
import { Application } from "../applications/application.model.js";
import { Cohort } from "../cohorts/cohort.model.js";
import { ContactMessage } from "../contact/contactMessage.model.js";
import { Programme } from "../programmes/programme.model.js";
import { Trainee } from "../trainees/trainee.model.js";
import { User, type Role } from "../users/user.model.js";

const router = Router();

// GET /api/dashboard/stats
router.get("/stats", requireAuth, requireRole("admin", "staff"), async (req, res) => {
  const active = (role: Role) => User.countDocuments({ role, isActive: true });
  const [staff, trainees, guardians, programmes, cohorts, unreadMessages, newApplications] = await Promise.all([
    active("staff"),
    Trainee.countDocuments({ status: "active" }),
    active("guardian"),
    Programme.countDocuments({ isActive: true }),
    Cohort.countDocuments({ isActive: true }),
    // Only admins can open website messages and decide on applications.
    req.user!.role === "admin" ? ContactMessage.countDocuments({ isRead: false }) : null,
    req.user!.role === "admin" ? Application.countDocuments({ status: "new" }) : null,
  ]);
  res.json({ staff, trainees, guardians, programmes, cohorts, unreadMessages, newApplications });
});

export default router;
