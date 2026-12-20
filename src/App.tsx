import {
  getAuthSession,
  getCurrentAuthSecurityNotice,
  getDashboardPathForUser,
  requiresInitialPasswordChange,
  subscribeAuthSession,
  subscribeAuthSecurityNotice,
} from "@/lib/auth";
import type { PortalType } from "@/lib/validations/login-schema";
import { RouteLoadingFallback } from "@/components/loading/loading-system";
import { AppErrorBoundary } from "@/components/errors/app-error-boundary";
import { LegacyRouteRedirect } from "@/components/router/legacy-route-redirect";
import { scrollWindowToInstantly } from "@/lib/scroll";
import {
  lazy,
  Suspense,
  useEffect,
  useLayoutEffect,
  useSyncExternalStore,
  useState,
  type ReactNode,
} from "react";
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
} from "react-router-dom";

const HomePage = lazy(() => import("@/pages/home/home-page"));
const AuthSecurityNoticeModal = lazy(() =>
  import("@/components/auth/auth-security-notice-modal").then((module) => ({
    default: module.AuthSecurityNoticeModal,
  })),
);
const AdminSupportNotificationBootstrap = lazy(() =>
  import("@/features/support/components/admin-support-notification-bootstrap").then(
    (module) => ({
      default: module.AdminSupportNotificationBootstrap,
    }),
  ),
);
const AnnouncementPopupGate = lazy(() =>
  import("@/features/announcements/announcement-popup-gate").then((module) => ({
    default: module.AnnouncementPopupGate,
  })),
);
const LoginPage = lazy(() => import("@/pages/auth/login-page"));
const PublicSupportPage = lazy(() => import("@/pages/support/support-page"));
const ResetPasswordPage = lazy(
  () => import("@/pages/support/reset-password-page"),
);
const ChangePasswordPage = lazy(() =>
  import("@/pages/auth/change-password-page").then((module) => ({
    default: module.ChangePasswordPage,
  })),
);
const AdminDashboardPage = lazy(() =>
  import("@/pages/admin/dashboard-page").then((module) => ({
    default: module.AdminDashboardPage,
  })),
);
const AdminAnalyticsPage = lazy(() =>
  import("@/pages/admin/analytics-page").then((module) => ({
    default: module.AdminAnalyticsPage,
  })),
);
const AdminAdminsPage = lazy(() =>
  import("@/pages/admin/admins-page").then((module) => ({
    default: module.AdminAdminsPage,
  })),
);
const AdminClassesPage = lazy(() =>
  import("@/pages/admin/classes-page").then((module) => ({
    default: module.AdminClassesPage,
  })),
);
const AdminHolidaysPage = lazy(() =>
  import("@/pages/admin/holidays-page").then((module) => ({
    default: module.AdminHolidaysPage,
  })),
);
const AdminStudentsPage = lazy(() =>
  import("@/pages/admin/students-page").then((module) => ({
    default: module.AdminStudentsPage,
  })),
);
const AdminSubjectsPage = lazy(() =>
  import("@/pages/admin/subjects-page").then((module) => ({
    default: module.AdminSubjectsPage,
  })),
);
const AdminTeachersPage = lazy(() =>
  import("@/pages/admin/teachers-page").then((module) => ({
    default: module.AdminTeachersPage,
  })),
);
const AdminUsersPage = lazy(() =>
  import("@/pages/admin/users-page").then((module) => ({
    default: module.AdminUsersPage,
  })),
);
const AdminSupportPage = lazy(() =>
  import("@/pages/admin/support-page").then((module) => ({
    default: module.AdminSupportPage,
  })),
);
const AdminAnnouncementsPage = lazy(() =>
  import("@/pages/admin/announcements-page").then((module) => ({
    default: module.AdminAnnouncementsPage,
  })),
);
const AdminComponentSystemPage = lazy(() =>
  import("@/pages/admin/component-system-page").then((module) => ({
    default: module.AdminComponentSystemPage,
  })),
);
const StudentAnnouncementsPage = lazy(() =>
  import("@/features/announcements/recipient-announcements-page").then((module) => ({
    default: module.StudentAnnouncementsPage,
  })),
);
const TeacherAnnouncementsPage = lazy(() =>
  import("@/features/announcements/recipient-announcements-page").then((module) => ({
    default: module.TeacherAnnouncementsPage,
  })),
);
const BKAttendancePage = lazy(() =>
  import("@/pages/bk/attendance-page").then((module) => ({
    default: module.BKAttendancePage,
  })),
);
const BKCounselingPage = lazy(() =>
  import("@/pages/bk/counseling-page").then((module) => ({
    default: module.BKCounselingPage,
  })),
);
const BKStudentsPage = lazy(() =>
  import("@/pages/bk/students-page").then((module) => ({
    default: module.BKStudentsPage,
  })),
);
const BKSubmissionsPage = lazy(() =>
  import("@/pages/bk/submissions-page").then((module) => ({
    default: module.BKSubmissionsPage,
  })),
);
const StudentDashboardPage = lazy(() =>
  import("@/pages/student/dashboard-page").then((module) => ({
    default: module.StudentDashboardPage,
  })),
);
const StudentHistoryPage = lazy(() =>
  import("@/pages/student/history-page").then((module) => ({
    default: module.StudentHistoryPage,
  })),
);
const StudentAttendanceCorrectionsPage = lazy(() =>
  import("@/pages/student/attendance-corrections-page").then((module) => ({
    default: module.StudentAttendanceCorrectionsPage,
  })),
);
const StudentProfilePage = lazy(() =>
  import("@/pages/student/profile-page").then((module) => ({
    default: module.StudentProfilePage,
  })),
);
const StudentSupportPage = lazy(() =>
  import("@/pages/student/support-page").then((module) => ({
    default: module.StudentSupportPage,
  })),
);
const TeacherDashboardPage = lazy(() =>
  import("@/pages/teacher/dashboard-page").then((module) => ({
    default: module.TeacherDashboardPage,
  })),
);
const TeacherSupportPage = lazy(() =>
  import("@/pages/teacher/support-page").then((module) => ({
    default: module.TeacherSupportPage,
  })),
);
const WalasAttendancePage = lazy(() =>
  import("@/pages/teacher/homeroom/attendance-page").then((module) => ({
    default: module.WalasAttendancePage,
  })),
);
const WalasStudentsPage = lazy(() =>
  import("@/pages/teacher/homeroom/students-page").then((module) => ({
    default: module.WalasStudentsPage,
  })),
);
const WalasSubmissionsPage = lazy(() =>
  import("@/pages/teacher/homeroom/submissions-page").then((module) => ({
    default: module.WalasSubmissionsPage,
  })),
);
const MapelHistoryPage = lazy(() =>
  import("@/pages/teacher/subject/history-page").then((module) => ({
    default: module.MapelHistoryPage,
  })),
);
const MapelSchedulePage = lazy(() =>
  import("@/pages/teacher/subject/schedule-page").then((module) => ({
    default: module.MapelSchedulePage,
  })),
);
const MapelRecapPage = lazy(() =>
  import("@/pages/teacher/subject/recap-page").then((module) => ({
    default: module.MapelRecapPage,
  })),
);
const RaporHomePage = lazy(() =>
  import("@/pages/teacher/reports/index-page").then((module) => ({
    default: module.RaporHomePage,
  })),
);
const RaporKelasPage = lazy(() =>
  import("@/pages/teacher/reports/class-page").then((module) => ({
    default: module.RaporKelasPage,
  })),
);
const RaporMapelPage = lazy(() =>
  import("@/pages/teacher/reports/subject-page").then((module) => ({
    default: module.RaporMapelPage,
  })),
);
const MapelSessionPage = lazy(() =>
  import("@/pages/teacher/subject/session-page").then((module) => ({
    default: module.MapelSessionPage,
  })),
);
const RandhuPage = lazy(() =>
  import("@/pages/randhu/randhu-page").then((module) => ({
    default: module.RandhuPage,
  })),
);

function PageBoundary({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();

  return (
    <AppErrorBoundary key={pathname}>
      <Suspense fallback={<RouteLoadingFallback />}>{children}</Suspense>
    </AppErrorBoundary>
  );
}

function ScrollToTopOnNavigate() {
  const { pathname, search } = useLocation();
  const routeKey = `${pathname}${search}`;

  useLayoutEffect(() => {
    const previousScrollRestoration = window.history.scrollRestoration;
    window.history.scrollRestoration = "manual";

    return () => {
      window.history.scrollRestoration = previousScrollRestoration;
    };
  }, []);

  useLayoutEffect(() => {
    scrollWindowToInstantly(0);
  }, [routeKey]);

  return null;
}

function DismissInitialLoader() {
  useLayoutEffect(() => {
    window.__absensiAppReady = true;
    if (window.__absensiInitialLoaderTimeout) {
      window.clearTimeout(window.__absensiInitialLoaderTimeout);
    }

    const loader = document.getElementById("initial-loader");
    if (!loader) return;

    loader.classList.add("is-ready");
    const timeoutId = window.setTimeout(() => loader.remove(), 240);

    return () => window.clearTimeout(timeoutId);
  }, []);

  return null;
}

function DeferredAuthSecurityNotice() {
  const [shouldMount, setShouldMount] = useState(
    () => getCurrentAuthSecurityNotice() !== null,
  );

  useEffect(() => {
    if (shouldMount) return;
    return subscribeAuthSecurityNotice(() => setShouldMount(true));
  }, [shouldMount]);

  return shouldMount ? (
    <Suspense fallback={null}>
      <AuthSecurityNoticeModal />
    </Suspense>
  ) : null;
}

function DeferredAdminSupportNotifications() {
  const { pathname } = useLocation();
  const session = getAuthSession();
  if (
    session?.user.role !== "ADMIN" ||
    !pathname.startsWith("/dashboard/admin")
  ) {
    return null;
  }

  return (
    <Suspense fallback={null}>
      <AdminSupportNotificationBootstrap />
    </Suspense>
  );
}

function AnnouncementPopupCoordinator() {
  const session = useSyncExternalStore(
    subscribeAuthSession,
    getAuthSession,
    () => null,
  );
  const { pathname } = useLocation();
  const onStudentSection = pathname.startsWith("/dashboard/student");
  const onTeacherSection = pathname.startsWith("/dashboard/teacher");

  if (!session || requiresInitialPasswordChange(session.user)) return null;

  const hasRecipientRole =
    (onStudentSection && session.user.role === "STUDENT") ||
    (onTeacherSection && session.user.role === "TEACHER");
  if (!hasRecipientRole) return null;

  return (
    <Suspense fallback={null}>
      <AnnouncementPopupGate
        userId={session.user.id}
        accessToken={session.accessToken}
        safeToPresent
      />
    </Suspense>
  );
}

function DashboardRedirect() {
  const session = getAuthSession();
  return (
    <Navigate
      replace
      to={session ? getDashboardPathForUser(session.user) : "/login/student"}
    />
  );
}

function HomeRoute() {
  const session = getAuthSession();
  return session ? (
    <Navigate replace to={getDashboardPathForUser(session.user)} />
  ) : (
    <HomePage />
  );
}

function LoginRoute({ portal }: { portal: PortalType }) {
  const session = getAuthSession();
  return session ? (
    <Navigate replace to={getDashboardPathForUser(session.user)} />
  ) : (
    <LoginPage portal={portal} />
  );
}

function ChangePasswordRoute() {
  const session = getAuthSession();
  if (!session) return <Navigate replace to="/login/student" />;
  if (!requiresInitialPasswordChange(session.user)) {
    return <Navigate replace to={getDashboardPathForUser(session.user)} />;
  }
  return <ChangePasswordPage />;
}

function StudentRoute({ children }: { children: ReactNode }) {
  const session = getAuthSession();
  if (!session) return <Navigate replace to="/login/student" />;
  if (session.user.role !== "STUDENT") {
    return <Navigate replace to={getDashboardPathForUser(session.user)} />;
  }
  if (requiresInitialPasswordChange(session.user)) {
    return <Navigate replace to="/auth/change-password" />;
  }
  return <>{children}</>;
}

function TeacherRoute({ children }: { children: ReactNode }) {
  const session = getAuthSession();
  if (!session) return <Navigate replace to="/login/staff" />;
  if (session.user.role !== "TEACHER") {
    return <Navigate replace to={getDashboardPathForUser(session.user)} />;
  }
  if (requiresInitialPasswordChange(session.user)) {
    return <Navigate replace to="/auth/change-password" />;
  }
  return <>{children}</>;
}

function AdminRoute({ children }: { children: ReactNode }) {
  const session = getAuthSession();
  if (!session) return <Navigate replace to="/login/staff" />;
  if (session.user.role !== "ADMIN") {
    return <Navigate replace to={getDashboardPathForUser(session.user)} />;
  }
  return <>{children}</>;
}

export default function App() {
  return (
    <BrowserRouter>
      <DismissInitialLoader />
      <ScrollToTopOnNavigate />
      <DeferredAuthSecurityNotice />
      <DeferredAdminSupportNotifications />
      <AnnouncementPopupCoordinator />
      <PageBoundary>
        <Routes>
          <Route path="/" element={<HomeRoute />} />
          <Route path="/randhu" element={<RandhuPage />} />
          <Route path="/support" element={<PublicSupportPage />} />
          <Route
            path="/support/reset-password"
            element={<ResetPasswordPage />}
          />
          <Route
            path="/login"
            element={<Navigate replace to="/login/student" />}
          />
          <Route
            path="/login/student"
            element={<LoginRoute portal="student" />}
          />
          <Route path="/login/staff" element={<LoginRoute portal="staff" />} />
          <Route
            path="/auth/change-password"
            element={<ChangePasswordRoute />}
          />
          <Route
            path="/admin/dashboard"
            element={
              <AdminRoute>
                <Navigate replace to="/dashboard/admin" />
              </AdminRoute>
            }
          />
          <Route path="/dashboard" element={<DashboardRedirect />} />

          <Route
            path="/component-system"
            element={
              <AdminRoute>
                <Navigate replace to="/dashboard/admin/component-system" />
              </AdminRoute>
            }
          />

          <Route
            path="/dashboard/admin"
            element={
              <AdminRoute>
                <AdminDashboardPage />
              </AdminRoute>
            }
          />
          <Route
            path="/dashboard/admin/analytics"
            element={
              <AdminRoute>
                <AdminAnalyticsPage />
              </AdminRoute>
            }
          />
          <Route
            path="/dashboard/admin/admins"
            element={
              <AdminRoute>
                <AdminAdminsPage />
              </AdminRoute>
            }
          />
          <Route
            path="/dashboard/admin/classes"
            element={
              <AdminRoute>
                <AdminClassesPage />
              </AdminRoute>
            }
          />
          <Route
            path="/dashboard/admin/holidays"
            element={
              <AdminRoute>
                <AdminHolidaysPage />
              </AdminRoute>
            }
          />
          <Route
            path="/dashboard/admin/students"
            element={
              <AdminRoute>
                <AdminStudentsPage />
              </AdminRoute>
            }
          />
          <Route
            path="/dashboard/admin/subjects"
            element={
              <AdminRoute>
                <AdminSubjectsPage />
              </AdminRoute>
            }
          />
          <Route
            path="/dashboard/admin/teachers"
            element={
              <AdminRoute>
                <AdminTeachersPage />
              </AdminRoute>
            }
          />
          <Route
            path="/dashboard/admin/users"
            element={
              <AdminRoute>
                <AdminUsersPage />
              </AdminRoute>
            }
          />
          <Route
            path="/dashboard/admin/support"
            element={
              <AdminRoute>
                <AdminSupportPage />
              </AdminRoute>
            }
          />
          <Route
            path="/dashboard/admin/announcements"
            element={
              <AdminRoute>
                <AdminAnnouncementsPage />
              </AdminRoute>
            }
          />
          <Route
            path="/dashboard/admin/component-system"
            element={
              <AdminRoute>
                <AdminComponentSystemPage />
              </AdminRoute>
            }
          />
          <Route
            path="/dashboard/teacher"
            element={
              <TeacherRoute>
                <TeacherDashboardPage />
              </TeacherRoute>
            }
          />
          <Route
            path="/dashboard/teacher/announcements"
            element={
              <TeacherRoute>
                <TeacherAnnouncementsPage />
              </TeacherRoute>
            }
          />
          <Route
            path="/dashboard/teacher/announcements/:id"
            element={
              <TeacherRoute>
                <TeacherAnnouncementsPage />
              </TeacherRoute>
            }
          />
          <Route
            path="/dashboard/teacher/support"
            element={
              <TeacherRoute>
                <TeacherSupportPage />
              </TeacherRoute>
            }
          />
          <Route
            path="/dashboard/teacher/bk/attendance"
            element={
              <TeacherRoute>
                <BKAttendancePage />
              </TeacherRoute>
            }
          />
          <Route
            path="/dashboard/teacher/bk/counseling"
            element={
              <TeacherRoute>
                <BKCounselingPage />
              </TeacherRoute>
            }
          />
          <Route
            path="/dashboard/teacher/bk/students"
            element={
              <TeacherRoute>
                <BKStudentsPage />
              </TeacherRoute>
            }
          />
          <Route
            path="/dashboard/teacher/bk/submissions"
            element={
              <TeacherRoute>
                <BKSubmissionsPage />
              </TeacherRoute>
            }
          />

          <Route
            path="/dashboard/student"
            element={
              <StudentRoute>
                <StudentDashboardPage />
              </StudentRoute>
            }
          />
          <Route
            path="/dashboard/student/announcements"
            element={
              <StudentRoute>
                <StudentAnnouncementsPage />
              </StudentRoute>
            }
          />
          <Route
            path="/dashboard/student/announcements/:id"
            element={
              <StudentRoute>
                <StudentAnnouncementsPage />
              </StudentRoute>
            }
          />
          <Route
            path="/dashboard/student/history"
            element={
              <StudentRoute>
                <StudentHistoryPage />
              </StudentRoute>
            }
          />
          <Route
            path="/dashboard/student/attendance/corrections"
            element={
              <StudentRoute>
                <StudentAttendanceCorrectionsPage />
              </StudentRoute>
            }
          />
          <Route
            path="/dashboard/student/profile"
            element={
              <StudentRoute>
                <StudentProfilePage />
              </StudentRoute>
            }
          />
          <Route
            path="/dashboard/student/support"
            element={
              <StudentRoute>
                <StudentSupportPage />
              </StudentRoute>
            }
          />

          <Route
            path="/dashboard/siswa"
            element={<Navigate replace to="/dashboard/student" />}
          />
          <Route
            path="/dashboard/siswa/history"
            element={<Navigate replace to="/dashboard/student/history" />}
          />
          <Route
            path="/dashboard/siswa/profile"
            element={<Navigate replace to="/dashboard/student/profile" />}
          />
          <Route
            path="/dashboard/siswa/support"
            element={<Navigate replace to="/dashboard/student/support" />}
          />

          <Route
            path="/dashboard/teacher/homeroom"
            element={<Navigate replace to="/dashboard/teacher" />}
          />
          <Route
            path="/dashboard/teacher/homeroom/attendance"
            element={
              <TeacherRoute>
                <WalasAttendancePage />
              </TeacherRoute>
            }
          />
          <Route
            path="/dashboard/teacher/homeroom/students"
            element={
              <TeacherRoute>
                <WalasStudentsPage />
              </TeacherRoute>
            }
          />
          <Route
            path="/dashboard/teacher/homeroom/submissions"
            element={
              <TeacherRoute>
                <WalasSubmissionsPage />
              </TeacherRoute>
            }
          />
          <Route
            path="/dashboard/teacher/subject"
            element={<Navigate replace to="/dashboard/teacher" />}
          />
          <Route
            path="/dashboard/teacher/subject/history"
            element={
              <TeacherRoute>
                <MapelHistoryPage />
              </TeacherRoute>
            }
          />
          <Route
            path="/dashboard/teacher/subject/schedule"
            element={
              <TeacherRoute>
                <MapelSchedulePage />
              </TeacherRoute>
            }
          />
          <Route
            path="/dashboard/teacher/subject/recap"
            element={
              <TeacherRoute>
                <MapelRecapPage />
              </TeacherRoute>
            }
          />
          <Route
            path="/dashboard/teacher/reports"
            element={
              <TeacherRoute>
                <RaporHomePage />
              </TeacherRoute>
            }
          />
          <Route
            path="/dashboard/teacher/reports/class"
            element={
              <TeacherRoute>
                <RaporKelasPage />
              </TeacherRoute>
            }
          />
          <Route
            path="/dashboard/teacher/reports/subject"
            element={
              <TeacherRoute>
                <RaporMapelPage />
              </TeacherRoute>
            }
          />
          <Route
            path="/dashboard/teacher/rapor"
            element={
              <TeacherRoute>
                <LegacyRouteRedirect to="/dashboard/teacher/reports" />
              </TeacherRoute>
            }
          />
          <Route
            path="/dashboard/teacher/rapor/mapel"
            element={
              <TeacherRoute>
                <LegacyRouteRedirect to="/dashboard/teacher/reports" />
              </TeacherRoute>
            }
          />
          <Route
            path="/dashboard/teacher/rapor/kelas"
            element={
              <TeacherRoute>
                <LegacyRouteRedirect to="/dashboard/teacher/reports/class" />
              </TeacherRoute>
            }
          />
          <Route
            path="/dashboard/teacher/subject/session"
            element={
              <TeacherRoute>
                <MapelSessionPage />
              </TeacherRoute>
            }
          />

          <Route
            path="/dashboard/bk/*"
            element={<Navigate replace to="/dashboard/teacher" />}
          />
          <Route
            path="/dashboard/walas/*"
            element={<Navigate replace to="/dashboard/teacher" />}
          />

          <Route path="*" element={<Navigate replace to="/" />} />
        </Routes>
      </PageBoundary>
    </BrowserRouter>
  );
}
