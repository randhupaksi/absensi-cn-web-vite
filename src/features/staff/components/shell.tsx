"use client";

import {
  clearAuthSession,
  canAccessDashboardRole,
  getAuthSession,
  getDashboardPathForUser,
  getLoginPathForCurrentContext,
  subscribeAuthSession,
} from "@/lib/auth";
import type { AuthSession, DashboardRole } from "@/types/auth";
import { usePathname, useRouter } from "@/lib/router";
import {
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { useQuery } from "@tanstack/react-query";
import { getTeacherMe } from "@/services/staff.service";
import {
  buildTeacherWorkspaceSidebarItems,
  StaffSidebar,
  type StaffSidebarItem,
} from "./sidebar";
import { StaffTopbar } from "./topbar";
import { MobileBottomNavigation } from "./mobile-bottom-navigation";
import { DashboardRouteSkeleton } from "@/components/loading/loading-system";
import { AppErrorBoundary } from "@/components/errors/app-error-boundary";

type StaffShellProps = {
  expectedRole: DashboardRole;
  sidebarItems: StaffSidebarItem[];
  userLabel: string;
  resolveTitle: (pathname: string) => string;
  eyebrow?: string;
  surfaceClassName?: string;
  children: (session: AuthSession) => ReactNode;
};

export function StaffShell({
  expectedRole,
  sidebarItems,
  userLabel,
  resolveTitle,
  eyebrow,
  surfaceClassName,
  children,
}: StaffShellProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const session = useSyncExternalStore(
    subscribeAuthSession,
    getAuthSession,
    () => null,
  );

  const teacherMeQuery = useQuery({
    queryKey: ["teacher-me"],
    queryFn: getTeacherMe,
    staleTime: 60_000,
    enabled: Boolean(session?.user.role === "TEACHER"),
  });
  const isExpectedRole =
    session && canAccessDashboardRole(session.user, expectedRole);
  const visibleSidebarItems = useMemo(() => {
    if (!session || session.user.role !== "TEACHER") {
      return sidebarItems;
    }

    return buildTeacherWorkspaceSidebarItems({
      isHomeroomTeacher: teacherMeQuery.data?.is_homeroom_teacher ?? false,
      hasSubjectAssignments:
        teacherMeQuery.data?.has_subject_assignments ?? false,
      hasBKScope: session.user.has_bk_scope,
    });
  }, [session, sidebarItems, teacherMeQuery.data]);

  useEffect(() => {
    if (!session) {
      router.replace(getLoginPathForCurrentContext(pathname));
      return;
    }

    if (!isExpectedRole) {
      router.replace(getDashboardPathForUser(session.user));
    }
  }, [isExpectedRole, pathname, router, session]);

  useEffect(() => {
    const desktopQuery = window.matchMedia("(min-width: 1024px)");
    const syncSidebarState = () => {
      // Do not carry an open mobile drawer into the desktop layout while the
      // viewport crosses the responsive breakpoint during a resize.
      if (desktopQuery.matches) setMobileSidebarOpen(false);
    };

    syncSidebarState();
    desktopQuery.addEventListener("change", syncSidebarState);
    return () => desktopQuery.removeEventListener("change", syncSidebarState);
  }, []);

  if (!session || !isExpectedRole) {
    return <StaffShellFallback />;
  }

  const handleLogout = () => {
    const loginPath = getLoginPathForCurrentContext(pathname);
    clearAuthSession();
    router.replace(loginPath);
  };

  return (
    <div
      className={`staff-workspace ${surfaceClassName ?? ""} min-h-[100svh] overflow-x-clip bg-[radial-gradient(circle_at_top_left,rgba(126,182,155,0.22),transparent_26%),radial-gradient(circle_at_top_right,rgba(111,166,208,0.12),transparent_18%),linear-gradient(180deg,#f7f5ee_0%,#f2f0e8_100%)] text-slate-800 dark:bg-[radial-gradient(circle_at_top_left,rgba(16,185,129,0.13),transparent_28%),radial-gradient(circle_at_top_right,rgba(59,130,246,0.1),transparent_20%),linear-gradient(180deg,#101b2a_0%,#0b1220_100%)] dark:text-slate-100 supports-[min-height:100dvh]:min-h-[100dvh]`}
    >
      <div className="min-h-[100svh] min-w-0 overflow-x-clip lg:pl-[272px] supports-[min-height:100dvh]:min-h-[100dvh]">
        <StaffSidebar
          items={visibleSidebarItems}
          activePath={pathname}
          isOpen={mobileSidebarOpen}
          onClose={() => setMobileSidebarOpen(false)}
          onLogout={handleLogout}
        />

        <main
          id="staff-main-content"
          tabIndex={-1}
          className="staff-main-with-bottom-nav min-w-0 space-y-4 px-3 py-3 min-[380px]:px-4 min-[380px]:py-4 md:space-y-5 md:p-5"
        >
          <StaffTopbar
            userName={session.user.name}
            userLabel={userLabel}
            title={resolveTitle(pathname)}
            eyebrow={eyebrow ?? getDashboardEyebrow(expectedRole)}
            onToggleSidebar={() => setMobileSidebarOpen(true)}
          />

          <AppErrorBoundary key={pathname}>
            {children(session)}
          </AppErrorBoundary>
        </main>
        <MobileBottomNavigation
          role={expectedRole}
          items={visibleSidebarItems}
          pathname={pathname}
          isDrawerOpen={mobileSidebarOpen}
        />
      </div>
    </div>
  );
}

function StaffShellFallback() {
  return <DashboardRouteSkeleton variant="dashboard" />;
}

function getDashboardEyebrow(role: DashboardRole) {
  switch (role) {
    case "admin":
      return "Portal Admin";
    case "walas":
      return "Portal Guru";
    case "bk":
      return "Portal BK";
    case "siswa":
      return "Portal Siswa";
    default:
      return "Portal";
  }
}
