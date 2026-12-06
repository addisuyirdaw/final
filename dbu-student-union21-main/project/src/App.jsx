import React, { lazy, Suspense } from "react";
import { BrowserRouter as Router, Routes, Route, Navigate } from "react-router-dom";
import { Toaster } from "react-hot-toast";
import { AuthProvider, useAuth } from "./contexts/AuthContext";
import { NotificationProvider } from "./contexts/NotificationContext";
import { Layout } from "./components/Layout/Layout";
import { ProtectedRoute } from "./components/Auth/ProtectedRoute";
import { AdminRoute, CarouselAdminRoute } from "./components/Auth/AdminRoute";
import { FinancialRoute } from "./components/Auth/FinancialRoute";
import { IS_MAINTENANCE_MODE } from "./config/maintenance";
import { PresidentRoute } from "./components/Auth/PresidentRoute";
import "./index.css";

const lazyNamed = (loadModule, exportName) =>
  lazy(() => loadModule().then((module) => ({ default: module[exportName] })));

const LoginForm = lazyNamed(() => import("./components/Auth/LoginForm"), "LoginForm");
const ForgotPassword = lazyNamed(() => import("./components/Auth/ForgotPassword"), "ForgotPassword");
const ResetPassword = lazyNamed(() => import("./components/Auth/ResetPassword"), "ResetPassword");
const Home = lazyNamed(() => import("./components/Pages/Home"), "Home");
const MaintenanceHome = lazyNamed(() => import("./components/Pages/MaintenanceHome"), "MaintenanceHome");
const Clubs = lazyNamed(() => import("./components/Pages/Clubs"), "Clubs");
const ClubProfilePage = lazyNamed(() => import("./components/Clubs/ClubProfilePage"), "ClubProfilePage");
const ClubManagePage = lazyNamed(() => import("./components/Clubs/Manage/ClubManagePage"), "ClubManagePage");
const MyClubsPage = lazyNamed(() => import("./components/Clubs/MyClubsPage"), "MyClubsPage");
const MyCertificatesPage = lazyNamed(() => import("./components/Pages/MyCertificatesPage"), "MyCertificatesPage");
const NotificationsPage = lazyNamed(() => import("./components/Pages/NotificationsPage"), "NotificationsPage");
const Elections = lazyNamed(() => import("./components/Pages/Elections"), "Elections");
const Services = lazyNamed(() => import("./components/Pages/Services"), "Services");
const Latest = lazyNamed(() => import("./components/Pages/Latest"), "Latest");
const Complaints = lazyNamed(() => import("./components/Pages/Complaints"), "Complaints");
const Dashboard = lazyNamed(() => import("./components/Dashboard/Dashboard"), "Dashboard");
const AdminDashboard = lazyNamed(() => import("./components/Admin/AdminDashboard"), "AdminDashboard");
const About = lazyNamed(() => import("./components/Pages/About"), "About");
const Contact = lazyNamed(() => import("./components/Pages/Contact"), "Contact");
const ReportsInbox = lazyNamed(() => import("./components/Pages/ReportsInbox"), "ReportsInbox");
const CommunicationLog = lazyNamed(() => import("./components/Pages/CommunicationLog"), "CommunicationLog");
const CollaborationHub = lazyNamed(() => import("./pages/CollaborationHub"), "CollaborationHub");
const RestrictedAccess = lazyNamed(() => import("./components/Pages/RestrictedAccess"), "default");
const ChatAssistant = lazyNamed(() => import("./components/ChatAssistant"), "default");
const CarouselAdmin = lazyNamed(() => import("./components/Pages/CarouselAdmin"), "CarouselAdmin");
const LeadershipManager = lazyNamed(() => import("./components/Admin/LeadershipManager"), "LeadershipManager");
const LeadershipProfile = lazyNamed(() => import("./components/Pages/LeadershipProfile"), "LeadershipProfile");
const Executives = lazyNamed(() => import("./components/Pages/Executives"), "Executives");
const Union = lazyNamed(() => import("./components/Pages/Union"), "Union");
const ServicesDirectory = lazyNamed(() => import("./components/Pages/ServicesDirectory"), "ServicesDirectory");
const Dormitory = lazyNamed(() => import("./components/Pages/Dormitory"), "Dormitory");
const LeadershipDepartment = lazyNamed(() => import("./components/Pages/LeadershipDepartment"), "LeadershipDepartment");
const Profile = lazyNamed(() => import("./components/Pages/Profile"), "Profile");
const CrossCampusNetwork = lazyNamed(() => import("./components/Pages/CrossCampusNetwork"), "CrossCampusNetwork");
const AttendanceHub = lazyNamed(() => import("./components/Pages/AttendanceHub"), "AttendanceHub");
const CoCurricularTranscriptView = lazyNamed(
  () => import("./components/Attendance/CoCurricularTranscriptView"),
  "CoCurricularTranscriptView"
);
const UserManagement = lazyNamed(() => import("./components/Admin/UserManagement"), "UserManagement");
const VerifyPage = lazyNamed(() => import("./components/Pages/VerifyPage"), "VerifyPage");
const CertificatesAdmin = lazyNamed(() => import("./components/Admin/CertificatesAdmin"), "CertificatesAdmin");
const BudgetDashboard = lazyNamed(() => import("./components/Budget/BudgetDashboard"), "BudgetDashboard");
const MicroGrantPortal = lazyNamed(() => import("./components/Budget/MicroGrantPortal"), "MicroGrantPortal");
const EventsPage = lazyNamed(() => import("./components/Pages/EventsPage"), "EventsPage");
const PresidentPage = lazyNamed(() => import("./components/President/PresidentPage"), "PresidentPage");
const ProposalSubmission = lazyNamed(() => import("./components/Pages/ProposalSubmission"), "ProposalSubmission");
const ProposalsAdmin = lazyNamed(() => import("./components/Admin/ProposalsAdmin"), "ProposalsAdmin");

function AppContent() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-gray-600">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <Router>
      <Layout>
        <Suspense
          fallback={
            <div role="status" aria-live="polite" className="flex min-h-[40vh] items-center justify-center text-sm text-slate-600">
              Loading page…
            </div>
          }
        >
        <Routes>
          {/* Public Routes */}
          <Route path="/" element={IS_MAINTENANCE_MODE ? <MaintenanceHome /> : <Home />} />
          <Route path="/about" element={<About />} />
          <Route path="/verify" element={<VerifyPage />} />
          <Route path="/verify/:certNumber" element={<VerifyPage />} />
          <Route
            path="/contact"
            element={user?.isRestricted ? <Navigate to="/restricted" replace /> : (user ? <Navigate to="/dashboard" replace /> : <Contact />)}
          />

          {/* Auth Routes */}
          <Route
            path="/login"
            element={
              IS_MAINTENANCE_MODE ? (
                <Navigate to="/" replace />
              ) : user ? (
                <Navigate to="/dashboard" replace />
              ) : (
                <LoginForm />
              )
            }
          />
          <Route
            path="/register"
            element={
              IS_MAINTENANCE_MODE ? (
                <Navigate to="/" replace />
              ) : user ? (
                <Navigate to="/dashboard" replace />
              ) : (
                <LoginForm initialRegister={true} />
              )
            }
          />
          <Route
            path="/forgot-password"
            element={
              IS_MAINTENANCE_MODE ? (
                <Navigate to="/" replace />
              ) : user ? (
                <Navigate to="/dashboard" replace />
              ) : (
                <ForgotPassword />
              )
            }
          />
          <Route
            path="/reset-password/:resetToken"
            element={
              IS_MAINTENANCE_MODE ? (
                <Navigate to="/" replace />
              ) : user ? (
                <Navigate to="/dashboard" replace />
              ) : (
                <ResetPassword />
              )
            }
          />

          {/* Protected Routes */}
          <Route
            path="/dashboard"
            element={
              IS_MAINTENANCE_MODE ? (
                <Navigate to="/" replace />
              ) : (
                <ProtectedRoute>
                  <Dashboard />
                </ProtectedRoute>
              )
            }
          />

          <Route
            path="/clubs"
            element={IS_MAINTENANCE_MODE ? <Navigate to="/" replace /> : <Clubs />}
          />
          <Route
            path="/clubs/:id/manage/:section"
            element={
              IS_MAINTENANCE_MODE ? (
                <Navigate to="/" replace />
              ) : (
                <ProtectedRoute>
                  <ClubManagePage />
                </ProtectedRoute>
              )
            }
          />
          <Route
            path="/clubs/:id/manage"
            element={
              IS_MAINTENANCE_MODE ? (
                <Navigate to="/" replace />
              ) : (
                <ProtectedRoute>
                  <ClubManagePage />
                </ProtectedRoute>
              )
            }
          />
          <Route
            path="/clubs/:id"
            element={IS_MAINTENANCE_MODE ? <Navigate to="/" replace /> : <ClubProfilePage />}
          />
          <Route
            path="/my-clubs"
            element={
              IS_MAINTENANCE_MODE ? (
                <Navigate to="/" replace />
              ) : (
                <ProtectedRoute>
                  <MyClubsPage />
                </ProtectedRoute>
              )
            }
          />
          <Route
            path="/my-certificates"
            element={
              IS_MAINTENANCE_MODE ? (
                <Navigate to="/" replace />
              ) : (
                <ProtectedRoute>
                  <MyCertificatesPage />
                </ProtectedRoute>
              )
            }
          />
          <Route
            path="/notifications"
            element={
              IS_MAINTENANCE_MODE ? (
                <Navigate to="/" replace />
              ) : (
                <ProtectedRoute>
                  <NotificationsPage />
                </ProtectedRoute>
              )
            }
          />
          <Route
            path="/events"
            element={IS_MAINTENANCE_MODE ? <Navigate to="/" replace /> : <EventsPage />}
          />

          <Route
            path="/elections"
            element={
              IS_MAINTENANCE_MODE ? (
                <Navigate to="/" replace />
              ) : (
                <ProtectedRoute>
                  <Elections />
                </ProtectedRoute>
              )
            }
          />

          <Route
            path="/services"
            element={IS_MAINTENANCE_MODE ? <Navigate to="/" replace /> : <Services />}
          />

          <Route
            path="/latest"
            element={IS_MAINTENANCE_MODE ? <Navigate to="/" replace /> : <Latest />}
          />

          <Route path="/complaints" element={<Complaints />} />

          <Route
            path="/reports-inbox"
            element={
              <ProtectedRoute>
                <ReportsInbox />
              </ProtectedRoute>
            }
          />

          <Route
            path="/collaboration"
            element={
              <ProtectedRoute>
                <CollaborationHub />
              </ProtectedRoute>
            }
          />

          <Route
            path="/communication-log"
            element={
              <ProtectedRoute>
                <CommunicationLog />
              </ProtectedRoute>
            }
          />

          <Route
            path="/profile"
            element={
              <ProtectedRoute>
                <Profile />
              </ProtectedRoute>
            }
          />

          {/* Admin Routes */}
          <Route
            path="/admin"
            element={
              <ProtectedRoute>
                <AdminRoute>
                  <AdminDashboard />
                </AdminRoute>
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/carousel"
            element={
              <ProtectedRoute>
                <CarouselAdminRoute>
                  <CarouselAdmin />
                </CarouselAdminRoute>
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/team"
            element={
              <ProtectedRoute>
                <AdminRoute>
                  <LeadershipManager />
                </AdminRoute>
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/users"
            element={
              <ProtectedRoute>
                <AdminRoute>
                  <UserManagement />
                </AdminRoute>
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/certificates"
            element={
              <ProtectedRoute>
                <AdminRoute>
                  <CertificatesAdmin />
                </AdminRoute>
              </ProtectedRoute>
            }
          />
          <Route
            path="/president"
            element={
              <ProtectedRoute>
                <PresidentRoute>
                  <PresidentPage />
                </PresidentRoute>
              </ProtectedRoute>
            }
          />
          <Route
            path="/president/proposals"
            element={
              <ProtectedRoute>
                <PresidentRoute>
                  <PresidentPage />
                </PresidentRoute>
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/proposals"
            element={
              <ProtectedRoute>
                <PresidentRoute>
                  <Navigate to="/president" replace />
                </PresidentRoute>
              </ProtectedRoute>
            }
          />
          <Route
            path="/proposal-submission"
            element={
              user && (user.username === "dbu10101040" || user.role === "clubs_coordinator") ? (
                <Navigate to="/dashboard" replace />
              ) : (
                <ProposalSubmission />
              )
            }
          />
          <Route
            path="/submit-proposal"
            element={
              user && (user.username === "dbu10101040" || user.role === "clubs_coordinator") ? (
                <Navigate to="/dashboard" replace />
              ) : (
                <ProposalSubmission />
              )
            }
          />
          <Route path="/executives" element={<Executives />} />
          <Route path="/union" element={<Union />} />
          <Route path="/student-union" element={<Union />} />
          <Route path="/cross-campus" element={<CrossCampusNetwork />} />
          <Route path="/attendance" element={<AttendanceHub />} />
          <Route path="/transcript" element={<CoCurricularTranscriptView />} />
          <Route path="/transcript/:studentId" element={<CoCurricularTranscriptView />} />
          <Route
            path="/budget"
            element={
              <ProtectedRoute>
                <FinancialRoute>
                  <BudgetDashboard />
                </FinancialRoute>
              </ProtectedRoute>
            }
          />
          <Route
            path="/grants"
            element={
              <ProtectedRoute>
                <FinancialRoute>
                  <MicroGrantPortal />
                </FinancialRoute>
              </ProtectedRoute>
            }
          />
          <Route path="/student-services" element={<ServicesDirectory />} />
          <Route path="/dormitory-management" element={<Dormitory />} />
          <Route path="/leadership/:departmentId" element={<LeadershipDepartment />} />
          <Route path="/profile/:id" element={<LeadershipProfile />} />
          <Route path="/restricted" element={user?.isRestricted ? <RestrictedAccess /> : <Navigate to="/" replace />} />
          <Route path="/blocked" element={<RestrictedAccess />} />

          {/* Fallback Route */}
          <Route
            path="*"
            element={
              user ? <Navigate to="/dashboard" replace /> : <Navigate to="/" replace />
            }
          />
        </Routes>
        </Suspense>
      </Layout>

      <Toaster
        position="top-right"
        toastOptions={{
          duration: 4000,
          style: {
            background: "#363636",
            color: "#fff",
          },
        }}
      />
      <Suspense fallback={null}>
        <ChatAssistant />
      </Suspense>
    </Router>
  );
}

export function App() {
  return (
    <AuthProvider>
      <NotificationProvider>
        <AppContent />
      </NotificationProvider>
    </AuthProvider>
  );
}

export default App;