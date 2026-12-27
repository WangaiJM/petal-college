import { lazy, Suspense } from "react";
import { Routes, Route } from "react-router";

import HomePage from "../pages/Home/HomePage";
import About from "../pages/About/About";
import Contacts from "../pages/Contacts/Contacts";
import Admissions from "../pages/Admissions/Admissions";
import Gallery from "../pages/Gallery/Gallery";
import AlbumPage from "../pages/Gallery/AlbumPage";
import Programs from "../pages/Programs/Programs";
import Donate from "../pages/Donate/Donate";
import { seesGraduates } from "../portal/graduates/graduateOptions";
import { managesStore } from "../portal/store/storeOptions";
import { seesReports, seesReturn } from "../portal/reports/reportOptions";
import ProtectedRoute from "../portal/ProtectedRoute";

const Apply = lazy(() => import("../pages/Apply/Apply"));
const MyApplication = lazy(() => import("../pages/Apply/MyApplication"));

// The portal is loaded only when it is opened, so website visitors don't download it.
const Login = lazy(() => import("../portal/Login"));
const ForgotPassword = lazy(() => import("../portal/ForgotPassword"));
const ResetPassword = lazy(() => import("../portal/ResetPassword"));
const PortalLayout = lazy(() => import("../portal/PortalLayout"));
const Dashboard = lazy(() => import("../portal/Dashboard"));
const ChangePassword = lazy(() => import("../portal/ChangePassword"));
const Announcements = lazy(() => import("../portal/announcements/Announcements"));
const ManageAnnouncements = lazy(() => import("../portal/announcements/ManageAnnouncements"));
const Departments = lazy(() => import("../portal/programmes/Departments"));
const Programmes = lazy(() => import("../portal/programmes/Programmes"));
const ProgrammePage = lazy(() => import("../portal/programmes/ProgrammePage"));
const ImportUnits = lazy(() => import("../portal/programmes/ImportUnits"));
const Cohorts = lazy(() => import("../portal/cohorts/Cohorts"));
const CohortPage = lazy(() => import("../portal/cohorts/CohortPage"));
const MyUnits = lazy(() => import("../portal/cohorts/MyUnits"));
const Trainees = lazy(() => import("../portal/trainees/Trainees"));
const TraineePage = lazy(() => import("../portal/trainees/TraineePage"));
const ImportTrainees = lazy(() => import("../portal/trainees/ImportTrainees"));
const MyProfile = lazy(() => import("../portal/profile/MyProfile"));
const MyDetails = lazy(() => import("../portal/trainees/MyDetails"));
const AssessmentRulesPage = lazy(() => import("../portal/assessment/AssessmentRulesPage"));
const UnitAssessment = lazy(() => import("../portal/assessment/UnitAssessment"));
const MarkSheet = lazy(() => import("../portal/assessment/MarkSheet"));
const CompetencyGrid = lazy(() => import("../portal/assessment/CompetencyGrid"));
const ResultsToRelease = lazy(() => import("../portal/assessment/ResultsToRelease"));
const MyResults = lazy(() => import("../portal/assessment/MyResults"));
const EvidenceChecklist = lazy(() => import("../portal/portfolio/EvidenceChecklist"));
const PortfolioSettings = lazy(() => import("../portal/portfolio/PortfolioSettings"));
const EvidenceToCheck = lazy(() => import("../portal/portfolio/EvidenceToCheck"));
const CohortPortfolio = lazy(() => import("../portal/portfolio/CohortPortfolio"));
const UnitPortfolio = lazy(() => import("../portal/portfolio/UnitPortfolio"));
const TraineePortfolio = lazy(() => import("../portal/portfolio/TraineePortfolio"));
const MyPortfolio = lazy(() => import("../portal/portfolio/MyPortfolio"));
const SeriesList = lazy(() => import("../portal/cdacc/SeriesList"));
const SeriesPage = lazy(() => import("../portal/cdacc/SeriesPage"));
const CohortRegistration = lazy(() => import("../portal/cdacc/CohortRegistration"));
const RegistrationChecks = lazy(() => import("../portal/cdacc/RegistrationChecks"));
const Certificates = lazy(() => import("../portal/cdacc/Certificates"));
const MyCdacc = lazy(() => import("../portal/cdacc/MyCdacc"));
const Progression = lazy(() => import("../portal/progression/Progression"));
const CohortProgression = lazy(() => import("../portal/progression/CohortProgression"));
const FeeBalances = lazy(() => import("../portal/fees/FeeBalances"));
const FeeStructures = lazy(() => import("../portal/fees/FeeStructures"));
const BillTrainees = lazy(() => import("../portal/fees/BillTrainees"));
const Payments = lazy(() => import("../portal/fees/Payments"));
const FeeReminders = lazy(() => import("../portal/fees/FeeReminders"));
const TraineeFees = lazy(() => import("../portal/fees/TraineeFees"));
const MyFees = lazy(() => import("../portal/fees/MyFees"));
const Applications = lazy(() => import("../portal/applications/Applications"));
const ApplicationPage = lazy(() => import("../portal/applications/ApplicationPage"));
const ApplicationSettings = lazy(() => import("../portal/applications/ApplicationSettings"));
const Timetables = lazy(() => import("../portal/timetable/Timetables"));
const CohortTimetable = lazy(() => import("../portal/timetable/CohortTimetable"));
const TimetableSettings = lazy(() => import("../portal/timetable/TimetableSettings"));
const MyTimetable = lazy(() => import("../portal/timetable/MyTimetable"));
const AttendanceDay = lazy(() => import("../portal/attendance/AttendanceDay"));
const TakeRegister = lazy(() => import("../portal/attendance/TakeRegister"));
const CohortAttendance = lazy(() => import("../portal/attendance/CohortAttendance"));
const UnitAttendance = lazy(() => import("../portal/attendance/UnitAttendance"));
const MyAttendance = lazy(() => import("../portal/attendance/MyAttendance"));
const Attachments = lazy(() => import("../portal/attachment/Attachments"));
const AttachmentPage = lazy(() => import("../portal/attachment/AttachmentPage"));
const AttachmentSettings = lazy(() => import("../portal/attachment/AttachmentSettings"));
const CohortAttachments = lazy(() => import("../portal/attachment/CohortAttachments"));
const Hosts = lazy(() => import("../portal/attachment/Hosts"));
const MyAttachment = lazy(() => import("../portal/attachment/MyAttachment"));
const Calendar = lazy(() => import("../portal/calendar/Calendar"));
const SitePages = lazy(() => import("../portal/site/SitePages"));
const EditSitePage = lazy(() => import("../portal/site/EditSitePage"));
const MediaLibrary = lazy(() => import("../portal/site/MediaLibrary"));
const GalleryAlbums = lazy(() => import("../portal/site/GalleryAlbums"));
const GalleryAlbumEdit = lazy(() => import("../portal/site/GalleryAlbumEdit"));
const CollegeCertificates = lazy(() => import("../portal/certificates/CollegeCertificates"));
const Graduates = lazy(() => import("../portal/graduates/Graduates"));
const GraduatePage = lazy(() => import("../portal/graduates/GraduatePage"));
const Store = lazy(() => import("../portal/store/Store"));
const StoreItemPage = lazy(() => import("../portal/store/StoreItemPage"));
const Reports = lazy(() => import("../portal/reports/Reports"));
const AnnualReturn = lazy(() => import("../portal/reports/AnnualReturn"));
const StaffDetails = lazy(() => import("../portal/reports/StaffDetails"));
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
        <Route path="/gallery/:albumId" element={<AlbumPage />} />
        <Route path="/donate" element={<Donate />} />
        <Route path="/apply" element={<Apply />} />
        <Route path="/application" element={<MyApplication />} />
        <Route path="/contacts" element={<Contacts />} />

        <Route path="/login" element={<Login />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />

        {/* Portal pages. Each one says who may open it; the backend checks again. */}
        <Route path="/portal" element={<ProtectedRoute><PortalLayout /></ProtectedRoute>}>
          <Route index element={<Dashboard />} />
          <Route path="change-password" element={<ChangePassword />} />
          <Route path="profile" element={<MyProfile />} />
          <Route path="site" element={<ProtectedRoute roles={["admin"]}><SitePages /></ProtectedRoute>} />
          <Route path="site/:page" element={<ProtectedRoute roles={["admin"]}><EditSitePage /></ProtectedRoute>} />
          <Route path="media" element={<ProtectedRoute roles={["admin"]}><MediaLibrary /></ProtectedRoute>} />
          <Route path="gallery" element={<ProtectedRoute roles={["admin"]}><GalleryAlbums /></ProtectedRoute>} />
          <Route path="gallery/:albumId" element={<ProtectedRoute roles={["admin"]}><GalleryAlbumEdit /></ProtectedRoute>} />
          <Route path="announcements" element={<Announcements />} />
          <Route path="announcements/manage" element={<ProtectedRoute roles={["admin", "staff"]}><ManageAnnouncements /></ProtectedRoute>} />
          <Route path="departments" element={<ProtectedRoute roles={["admin"]}><Departments /></ProtectedRoute>} />
          <Route path="programmes" element={<ProtectedRoute roles={["admin", "staff"]}><Programmes /></ProtectedRoute>} />
          <Route path="programmes/import" element={<ProtectedRoute roles={["admin"]}><ImportUnits /></ProtectedRoute>} />
          <Route path="programmes/:id" element={<ProtectedRoute roles={["admin", "staff"]}><ProgrammePage /></ProtectedRoute>} />
          <Route path="cohorts" element={<ProtectedRoute roles={["admin", "staff"]}><Cohorts /></ProtectedRoute>} />
          <Route path="cohorts/:id" element={<ProtectedRoute roles={["admin", "staff"]}><CohortPage /></ProtectedRoute>} />
          <Route path="my-units" element={<ProtectedRoute roles={["admin", "staff"]}><MyUnits /></ProtectedRoute>} />
          <Route path="trainees" element={<ProtectedRoute roles={["admin", "staff"]}><Trainees /></ProtectedRoute>} />
          <Route path="trainees/import" element={<ProtectedRoute roles={["admin"]}><ImportTrainees /></ProtectedRoute>} />
          <Route path="trainees/:id" element={<ProtectedRoute roles={["admin", "staff"]}><TraineePage /></ProtectedRoute>} />
          <Route path="my-details" element={<ProtectedRoute roles={["trainee", "guardian"]}><MyDetails /></ProtectedRoute>} />
          <Route path="assessment-rules" element={<ProtectedRoute roles={["admin"]}><AssessmentRulesPage /></ProtectedRoute>} />
          <Route path="results-to-release" element={<ProtectedRoute roles={["admin"]}><ResultsToRelease /></ProtectedRoute>} />
          <Route path="units/:unitId/assessment" element={<ProtectedRoute roles={["admin", "staff"]}><UnitAssessment /></ProtectedRoute>} />
          <Route path="cohorts/:id/units/:unitId/marks" element={<ProtectedRoute roles={["admin", "staff"]}><MarkSheet /></ProtectedRoute>} />
          <Route path="cohorts/:id/results" element={<ProtectedRoute roles={["admin", "staff"]}><CompetencyGrid /></ProtectedRoute>} />
          <Route path="my-results" element={<ProtectedRoute roles={["trainee", "guardian"]}><MyResults /></ProtectedRoute>} />
          <Route path="portfolio-settings" element={<ProtectedRoute roles={["admin"]}><PortfolioSettings /></ProtectedRoute>} />
          <Route path="evidence-to-check" element={<ProtectedRoute roles={["admin", "staff"]}><EvidenceToCheck /></ProtectedRoute>} />
          <Route path="units/:unitId/evidence" element={<ProtectedRoute roles={["admin", "staff"]}><EvidenceChecklist /></ProtectedRoute>} />
          <Route path="cohorts/:id/portfolio" element={<ProtectedRoute roles={["admin", "staff"]}><CohortPortfolio /></ProtectedRoute>} />
          <Route path="cohorts/:id/units/:unitId/evidence" element={<ProtectedRoute roles={["admin", "staff"]}><UnitPortfolio /></ProtectedRoute>} />
          <Route path="trainees/:id/units/:unitId/evidence" element={<ProtectedRoute roles={["admin", "staff"]}><TraineePortfolio /></ProtectedRoute>} />
          <Route path="my-portfolio" element={<ProtectedRoute roles={["trainee", "guardian"]}><MyPortfolio /></ProtectedRoute>} />
          <Route path="cdacc" element={<ProtectedRoute roles={["admin"]}><SeriesList /></ProtectedRoute>} />
          <Route path="cdacc/checks" element={<ProtectedRoute roles={["admin"]}><RegistrationChecks /></ProtectedRoute>} />
          <Route path="cdacc/:id" element={<ProtectedRoute roles={["admin"]}><SeriesPage /></ProtectedRoute>} />
          <Route path="certificates" element={<ProtectedRoute roles={["admin"]}><Certificates /></ProtectedRoute>} />
          <Route path="cohorts/:id/cdacc" element={<ProtectedRoute roles={["admin", "staff"]}><CohortRegistration /></ProtectedRoute>} />
          <Route path="my-cdacc" element={<ProtectedRoute roles={["trainee", "guardian"]}><MyCdacc /></ProtectedRoute>} />
          <Route path="progression" element={<ProtectedRoute roles={["admin"]}><Progression /></ProtectedRoute>} />
          <Route path="cohorts/:id/progression" element={<ProtectedRoute roles={["admin", "staff"]}><CohortProgression /></ProtectedRoute>} />
          <Route path="fees" element={<ProtectedRoute fees><FeeBalances /></ProtectedRoute>} />
          <Route path="fees/structures" element={<ProtectedRoute fees><FeeStructures /></ProtectedRoute>} />
          <Route path="fees/billing" element={<ProtectedRoute fees><BillTrainees /></ProtectedRoute>} />
          <Route path="fees/payments" element={<ProtectedRoute fees><Payments /></ProtectedRoute>} />
          <Route path="fees/reminders" element={<ProtectedRoute fees><FeeReminders /></ProtectedRoute>} />
          <Route path="fees/trainees/:id" element={<ProtectedRoute fees><TraineeFees /></ProtectedRoute>} />
          <Route path="my-fees" element={<ProtectedRoute roles={["trainee", "guardian"]}><MyFees /></ProtectedRoute>} />
          <Route path="applications" element={<ProtectedRoute fees><Applications /></ProtectedRoute>} />
          <Route path="applications/settings" element={<ProtectedRoute roles={["admin"]}><ApplicationSettings /></ProtectedRoute>} />
          <Route path="applications/:id" element={<ProtectedRoute fees><ApplicationPage /></ProtectedRoute>} />
          <Route path="calendar" element={<Calendar />} />
          <Route path="my-timetable" element={<MyTimetable />} />
          <Route path="timetables" element={<ProtectedRoute roles={["admin", "staff"]}><Timetables /></ProtectedRoute>} />
          <Route path="timetable-settings" element={<ProtectedRoute roles={["admin"]}><TimetableSettings /></ProtectedRoute>} />
          <Route path="cohorts/:id/timetable" element={<ProtectedRoute roles={["admin", "staff"]}><CohortTimetable /></ProtectedRoute>} />
          <Route path="attendance" element={<ProtectedRoute roles={["admin", "staff"]}><AttendanceDay /></ProtectedRoute>} />
          <Route path="attendance/register" element={<ProtectedRoute roles={["admin", "staff"]}><TakeRegister /></ProtectedRoute>} />
          <Route path="cohorts/:id/attendance" element={<ProtectedRoute roles={["admin", "staff"]}><CohortAttendance /></ProtectedRoute>} />
          <Route path="cohorts/:id/units/:unitId/attendance" element={<ProtectedRoute roles={["admin", "staff"]}><UnitAttendance /></ProtectedRoute>} />
          <Route path="my-attendance" element={<ProtectedRoute roles={["trainee", "guardian"]}><MyAttendance /></ProtectedRoute>} />
          <Route path="attachments" element={<ProtectedRoute roles={["admin", "staff"]}><Attachments /></ProtectedRoute>} />
          <Route path="attachments/hosts" element={<ProtectedRoute hosts><Hosts /></ProtectedRoute>} />
          <Route path="attachments/settings" element={<ProtectedRoute roles={["admin"]}><AttachmentSettings /></ProtectedRoute>} />
          <Route path="attachments/:id" element={<ProtectedRoute roles={["admin", "staff"]}><AttachmentPage /></ProtectedRoute>} />
          <Route path="cohorts/:id/attachments" element={<ProtectedRoute roles={["admin", "staff"]}><CohortAttachments /></ProtectedRoute>} />
          <Route path="my-attachment" element={<ProtectedRoute roles={["trainee", "guardian"]}><MyAttachment /></ProtectedRoute>} />
          <Route path="short-certificates" element={<ProtectedRoute roles={["admin"]}><CollegeCertificates /></ProtectedRoute>} />
          <Route path="graduates" element={<ProtectedRoute allow={seesGraduates}><Graduates /></ProtectedRoute>} />
          <Route path="graduates/:id" element={<ProtectedRoute allow={seesGraduates}><GraduatePage /></ProtectedRoute>} />
          <Route path="store" element={<ProtectedRoute roles={["admin", "staff"]}><Store /></ProtectedRoute>} />
          <Route path="store/:id" element={<ProtectedRoute allow={managesStore}><StoreItemPage /></ProtectedRoute>} />
          <Route path="reports" element={<ProtectedRoute allow={seesReports}><Reports /></ProtectedRoute>} />
          <Route path="reports/return" element={<ProtectedRoute allow={seesReturn}><AnnualReturn /></ProtectedRoute>} />
          <Route path="reports/staff" element={<ProtectedRoute roles={["admin"]}><StaffDetails /></ProtectedRoute>} />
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
