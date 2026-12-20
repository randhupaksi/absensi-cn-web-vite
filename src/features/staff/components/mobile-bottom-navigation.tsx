import { useLayoutEffect, useMemo, useRef, type CSSProperties } from "react";
import { FileSpreadsheet } from "lucide-react";
import { AppLink } from "@/components/router/app-link";
import type { DashboardRole } from "@/types/auth";
import type { StaffSidebarItem } from "./sidebar";

type MobileBottomNavigationProps = {
  role: DashboardRole;
  items: StaffSidebarItem[];
  pathname: string;
  isDrawerOpen: boolean;
};

const NAVIGATION_VIEWBOX_WIDTH = 500;
const NAVIGATION_VIEWBOX_HEIGHT = 92;
const NAVIGATION_TOP_EDGE = 30;
const NAVIGATION_ACTIVE_NOTCH_DEPTH = 59;
const NAVIGATION_ACTIVE_NOTCH_HALF_WIDTH = 50;
const NAVIGATION_ACTIVE_NOTCH_CONTROL_OFFSET = 18;
const indicatorPositions = new Map<string, number>();

function animatePower3Out(
  from: number,
  to: number,
  duration: number,
  onFrame: (value: number) => void,
) {
  const startedAt = performance.now();
  let frameId = 0;

  const draw = (now: number) => {
    const progress = Math.min((now - startedAt) / duration, 1);
    const eased = 1 - Math.pow(1 - progress, 3);
    onFrame(from + (to - from) * eased);
    if (progress < 1) frameId = requestAnimationFrame(draw);
  };

  frameId = requestAnimationFrame(draw);
  return () => cancelAnimationFrame(frameId);
}

const roleNavigationPriority: Record<DashboardRole, string[]> = {
  admin: [
    "/dashboard/admin",
    "/dashboard/admin/analytics",
    "/dashboard/admin/teachers",
    "/dashboard/admin/support",
    "/dashboard/admin/announcements",
  ],
  siswa: [
    "/dashboard/student/history",
    "/dashboard/student/support",
    "/dashboard/student",
    "/dashboard/student/announcements",
    "/dashboard/student/profile",
  ],
  walas: [
    "/dashboard/teacher",
    "/dashboard/teacher/reports",
    "/dashboard/teacher/homeroom/submissions",
    "/dashboard/teacher/support",
    "/dashboard/teacher/announcements",
    "/dashboard/teacher/homeroom/attendance",
    "/dashboard/teacher/subject/history",
    "/dashboard/teacher/subject/recap",
    "/dashboard/teacher/homeroom/students",
  ],
  bk: [
    "/dashboard/teacher",
    "/dashboard/teacher/bk/attendance",
    "/dashboard/teacher/bk/counseling",
    "/dashboard/teacher/support",
    "/dashboard/teacher/announcements",
    "/dashboard/teacher/bk/students",
    "/dashboard/teacher/bk/submissions",
  ],
};

function buildNavigationFramePath(activeIndex: number, itemCount: number) {
  if (activeIndex < 0 || itemCount === 0) {
    return `M 0 ${NAVIGATION_TOP_EDGE} H ${NAVIGATION_VIEWBOX_WIDTH} V ${NAVIGATION_VIEWBOX_HEIGHT} H 0 Z`;
  }

  const slotWidth = NAVIGATION_VIEWBOX_WIDTH / itemCount;
  const activeCenter = slotWidth * (activeIndex + 0.5);
  const notchStart = activeCenter - NAVIGATION_ACTIVE_NOTCH_HALF_WIDTH;
  const notchEnd = activeCenter + NAVIGATION_ACTIVE_NOTCH_HALF_WIDTH;
  const curveControl = Math.min(26, (notchEnd - notchStart) * 0.34);

  return [
    `M 0 ${NAVIGATION_TOP_EDGE}`,
    `H ${notchStart}`,
    `C ${notchStart + NAVIGATION_ACTIVE_NOTCH_CONTROL_OFFSET} ${NAVIGATION_TOP_EDGE} ${activeCenter - curveControl} ${NAVIGATION_ACTIVE_NOTCH_DEPTH} ${activeCenter} ${NAVIGATION_ACTIVE_NOTCH_DEPTH}`,
    `C ${activeCenter + curveControl} ${NAVIGATION_ACTIVE_NOTCH_DEPTH} ${notchEnd - NAVIGATION_ACTIVE_NOTCH_CONTROL_OFFSET} ${NAVIGATION_TOP_EDGE} ${notchEnd} ${NAVIGATION_TOP_EDGE}`,
    `H ${NAVIGATION_VIEWBOX_WIDTH}`,
    `V ${NAVIGATION_VIEWBOX_HEIGHT}`,
    "H 0 Z",
  ].join(" ");
}

function normalizePath(pathname: string) {
  return pathname.replace(/\/+$/, "") || "/";
}

function isItemActive(pathname: string, item: StaffSidebarItem) {
  let activePath = normalizePath(pathname);
  const itemPath = normalizePath(item.href);

  if (activePath.startsWith("/dashboard/student/attendance/corrections")) {
    activePath = "/dashboard/student/history";
  }
  if (
    activePath.startsWith("/dashboard/teacher/subject/session") ||
    activePath.startsWith("/dashboard/teacher/subject/schedule")
  ) {
    activePath = "/dashboard/teacher/subject/history";
  }

  // A dashboard root must not look active on every nested route.
  if (
    ["/dashboard/admin", "/dashboard/student", "/dashboard/teacher"].includes(
      itemPath,
    )
  ) {
    return activePath === itemPath;
  }

  return activePath === itemPath || activePath.startsWith(`${itemPath}/`);
}

function getMobileLabel(item: StaffSidebarItem) {
  const href = item.href;
  if (href.endsWith("/analytics")) return "Analitik";
  if (href.endsWith("/teachers")) return "Guru";
  if (href.endsWith("/homeroom/students")) return "Daftar Siswa";
  if (href.endsWith("/students") || href.endsWith("/bk/students")) {
    return "Siswa";
  }
  if (href.endsWith("/subject/history")) return "Sesi Mapel";
  if (href.endsWith("/subject/recap")) return "Rekap";
  if (href.endsWith("/history")) return "Histori";
  if (href.endsWith("/profile")) return "Profil";
  if (href.endsWith("/support")) return "Bantuan";
  if (href.endsWith("/announcements")) return "Pengumuman";
  if (href.startsWith("/dashboard/teacher/reports")) return "Rapor";
  if (href.endsWith("/submissions")) return "Pengajuan";
  if (href.endsWith("/homeroom/attendance")) return "Absen Kelas";
  if (href.endsWith("/attendance")) return "Absensi";
  if (href.endsWith("/counseling")) return "Konseling";
  if (href === "/dashboard/student") return "Dashboard";
  if (
    href === "/dashboard/admin" ||
    href === "/dashboard/student" ||
    href === "/dashboard/teacher"
  ) {
    return "Beranda";
  }
  return item.label;
}

function selectNavigationItems(role: DashboardRole, items: StaffSidebarItem[]) {
  if (role === "siswa") {
    const byPath = new Map(items.map((item) => [normalizePath(item.href), item]));
    return [
      byPath.get("/dashboard/student/history"),
      byPath.get("/dashboard/student/support"),
      byPath.get("/dashboard/student"),
      byPath.get("/dashboard/student/announcements"),
      byPath.get("/dashboard/student/profile"),
    ].filter((item): item is StaffSidebarItem => Boolean(item));
  }

  if (role === "walas") {
    const teacherItems = selectTeacherPrimaryItems(items);
    if (teacherItems) return teacherItems;
  }

  const priority = roleNavigationPriority[role];
  const byPath = new Map(items.map((item) => [normalizePath(item.href), item]));
  const prioritized = priority
    .map((href) => byPath.get(normalizePath(href)))
    .filter((item): item is StaffSidebarItem => Boolean(item));
  const supportItem = items.find((item) => item.href.endsWith("/support"));
  const announcementsItem = items.find((item) =>
    item.href.endsWith("/announcements"),
  );
  const selected = prioritized
    .filter((item) => item !== supportItem && item !== announcementsItem)
    .slice(0, 3);

  for (const item of items) {
    if (selected.length >= 3) break;
    if (item === supportItem || item === announcementsItem) continue;
    if (!selected.some((selectedItem) => selectedItem.href === item.href)) {
      selected.push(item);
    }
  }

  for (const item of [supportItem, announcementsItem]) {
    if (item && !selected.some((selectedItem) => selectedItem.href === item.href)) {
      selected.push(item);
    }
  }

  for (const item of items) {
    if (selected.length >= 5) break;
    if (!selected.some((selectedItem) => selectedItem.href === item.href)) {
      selected.push(item);
    }
  }

  return selected.slice(0, 5);
}

function selectTeacherPrimaryItems(items: StaffSidebarItem[]) {
  const byPath = new Map(items.map((item) => [normalizePath(item.href), item]));
  const walasStudentsPath = "/dashboard/teacher/homeroom/students";
  const walasAttendancePath = "/dashboard/teacher/homeroom/attendance";
  const mapelHistoryPath = "/dashboard/teacher/subject/history";
  const isWalas =
    byPath.has(walasStudentsPath) && byPath.has(walasAttendancePath);
  const isMapel = byPath.has(mapelHistoryPath);

  if (!isWalas && !isMapel) return undefined;

  const item = (href: string, label: string) => {
    const existing = byPath.get(normalizePath(href));
    return existing ? { ...existing, label } : undefined;
  };
  const reportItem = isWalas
    ? item("/dashboard/teacher/reports", "Rapor")
    : {
        label: "Rapor",
        href: "/dashboard/teacher/reports/subject",
        icon: FileSpreadsheet,
      };

  const orderedItems = isWalas && isMapel
    ? [
        item(walasAttendancePath, "Absen Kelas"),
        item(mapelHistoryPath, "Sesi Mapel"),
        item("/dashboard/teacher", "Beranda"),
        item("/dashboard/teacher/homeroom/submissions", "Pengajuan"),
        reportItem,
      ]
    : isWalas
      ? [
          item(walasStudentsPath, "Daftar Siswa"),
          item(walasAttendancePath, "Absen Kelas"),
          item("/dashboard/teacher", "Beranda"),
          item("/dashboard/teacher/homeroom/submissions", "Pengajuan"),
          reportItem,
        ]
      : [
          item(mapelHistoryPath, "Sesi Mapel"),
          item("/dashboard/teacher/subject/recap", "Rekap"),
          item("/dashboard/teacher", "Beranda"),
          reportItem,
          item("/dashboard/teacher/announcements", "Pengumuman"),
        ];

  return orderedItems.filter(
    (entry): entry is StaffSidebarItem => Boolean(entry),
  );
}

export function MobileBottomNavigation({
  role,
  items,
  pathname,
  isDrawerOpen,
}: MobileBottomNavigationProps) {
  const navigationRef = useRef<HTMLElement>(null);
  const activeIndicatorRef = useRef<HTMLSpanElement>(null);
  const links = useMemo(() => selectNavigationItems(role, items), [items, role]);
  const navigationKey = `${role}:${links.map((item) => normalizePath(item.href)).join("|")}`;
  const indicatorPositionRef = useRef(indicatorPositions.get(navigationKey) ?? 0);
  const activeIndex = links.findIndex((item) => isItemActive(pathname, item));
  const itemCount = links.length;
  const slotCount = Math.max(itemCount, 1);
  const navigationFramePath = buildNavigationFramePath(activeIndex, itemCount);
  const activeItem = activeIndex >= 0 ? links[activeIndex] : undefined;
  const ActiveIcon = activeItem?.icon;

  useLayoutEffect(() => {
    const indicator = activeIndicatorRef.current;
    if (!indicator || activeIndex < 0) return;

    const targetPosition = activeIndex * 100;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      indicatorPositionRef.current = targetPosition;
      indicatorPositions.set(navigationKey, targetPosition);
      indicator.style.transform = `translate3d(${targetPosition}%, 0.1rem, 0)`;
      return;
    }

    const duration = window.matchMedia("(max-width: 767px)").matches
      ? 420
      : 560;
    return animatePower3Out(
      indicatorPositionRef.current,
      targetPosition,
      duration,
      (position) => {
        indicatorPositionRef.current = position;
        indicatorPositions.set(navigationKey, position);
        indicator.style.transform = `translate3d(${position}%, 0.1rem, 0)`;
      },
    );
  }, [activeIndex, navigationKey]);

  useLayoutEffect(() => {
    const desktopQuery = window.matchMedia("(min-width: 1024px)");
    const focusMainWhenNavigationHides = () => {
      if (
        !desktopQuery.matches ||
        !navigationRef.current?.contains(document.activeElement)
      ) {
        return;
      }
      document.getElementById("staff-main-content")?.focus({ preventScroll: true });
    };

    desktopQuery.addEventListener("change", focusMainWhenNavigationHides);
    return () => desktopQuery.removeEventListener("change", focusMainWhenNavigationHides);
  }, []);

  return (
    <nav
      ref={navigationRef}
      aria-label="Navigasi utama"
      aria-hidden={isDrawerOpen}
      inert={isDrawerOpen}
      className={`mobile-bottom-navigation${isDrawerOpen ? " is-drawer-open" : ""}`}
      style={
        {
          "--mobile-nav-item-count": slotCount,
          "--mobile-nav-slot-width": `${100 / slotCount}%`,
        } as CSSProperties
      }
    >
      <div className="mobile-bottom-navigation__frame">
        <svg
          aria-hidden="true"
          className="mobile-bottom-navigation__svg"
          viewBox={`0 0 ${NAVIGATION_VIEWBOX_WIDTH} ${NAVIGATION_VIEWBOX_HEIGHT}`}
          preserveAspectRatio="none"
        >
          <path
            d={navigationFramePath}
            fill="var(--mobile-nav-surface)"
            stroke="currentColor"
            strokeWidth="2"
            vectorEffect="non-scaling-stroke"
          />
        </svg>

        <span
          ref={activeIndicatorRef}
          aria-hidden="true"
          className="mobile-bottom-navigation__active-indicator"
          hidden={!activeItem}
          style={{ transform: `translate3d(${indicatorPositionRef.current}%, 0.1rem, 0)` }}
        >
          <span className="mobile-bottom-navigation__active-ring">
            <span className="mobile-bottom-navigation__active-disc">
              {ActiveIcon ? (
                <ActiveIcon
                  key={activeIndex}
                  size={20}
                  strokeWidth={2.35}
                  className="mobile-bottom-navigation__active-icon"
                />
              ) : null}
            </span>
          </span>
        </span>

        <div className="mobile-bottom-navigation__items">
          {links.map((item, index) => {
            const Icon = item.icon;
            const isActive = index === activeIndex;

            return (
              <AppLink
                key={item.href}
                href={item.href}
                aria-label={item.label}
                aria-current={isActive ? "page" : undefined}
                title={item.label}
                className={`mobile-bottom-navigation__item${isActive ? " is-active" : ""}`}
              >
                <Icon
                  aria-hidden="true"
                  size={20}
                  strokeWidth={2.05}
                  className="mobile-bottom-navigation__item-icon"
                />
                <span className="mobile-bottom-navigation__label">
                  {getMobileLabel(item)}
                </span>
              </AppLink>
            );
          })}
        </div>
      </div>
    </nav>
  );
}
