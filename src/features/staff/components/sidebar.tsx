"use client";

/* oxlint-disable react/only-export-components -- The sidebar component and role-aware navigation builders are one public module. */

import { AppImage as Image } from "@/components/media/app-image";
import { AppLink as Link } from "@/components/router/app-link";
import { useLayoutEffect, useRef } from "react";
import {
  BookOpenCheck,
  BellRing,
  ClipboardList,
  Building2,
  ChartColumnBig,
  CalendarDays,
  Blocks,
  FileClock,
  GraduationCap,
  History,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  ShieldCheck,
  UserRound,
  UserCog,
  Users,
  FileSpreadsheet,
} from "lucide-react";

export type StaffSidebarItem = {
  label: string;
  href: string;
  icon: typeof LayoutDashboard;
};

type StaffSidebarProps = {
  items: StaffSidebarItem[];
  activePath: string;
  isOpen: boolean;
  onClose: () => void;
  onLogout: () => void;
};

let staffSidebarScrollTop = 0;

export function StaffSidebar({
  items,
  activePath,
  isOpen,
  onClose,
  onLogout,
}: StaffSidebarProps) {
  const navigationRef = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    if (navigationRef.current) {
      navigationRef.current.scrollTop = staffSidebarScrollTop;
    }
  }, []);

  return (
    <>
      <div
        aria-hidden={!isOpen}
        onClick={onClose}
        className={`fixed inset-0 z-30 bg-slate-950/35 backdrop-blur-sm transition-opacity duration-300 lg:hidden lg:transition-none ${
          isOpen
            ? "pointer-events-auto opacity-100"
            : "pointer-events-none opacity-0"
        }`}
      />
      <aside
        className={`app-sidebar fixed inset-y-0 left-0 z-40 flex w-[278px] flex-col rounded-tr-[20px] rounded-br-[20px] bg-[linear-gradient(180deg,#1f7a65_0%,#176655_54%,#154f44_100%)] p-5 text-white shadow-[0_24px_64px_rgba(15,74,59,0.28)] transition-transform duration-300 ease-in-out will-change-transform lg:w-[272px] lg:translate-x-0 lg:transition-none ${
          isOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="px-2 pb-1">
            <div className="flex items-center gap-3">
              <div className="flex size-16 items-center justify-center">
                <Image
                  src="/images/optimized/logo-sma-smk-yatkj-ui.png"
                  alt="Logo Sekolah Citra Negara"
                  width={52}
                  height={52}
                  priority
                  className="object-contain"
                  style={{ width: "auto", height: "auto" }}
                />
              </div>
              <div className="min-w-0">
                <p className="truncate text-[15px] font-semibold text-white">
                  Sekolah Citra Negara
                </p>
                <p className="mt-1 text-sm leading-5 text-emerald-50/78">
                  Pusat kendali absensi dan data sekolah
                </p>
              </div>
            </div>
            <div className="staff-sidebar-divider mt-5 w-full" />
          </div>

          <nav
            ref={navigationRef}
            onScroll={(event) => {
              staffSidebarScrollTop = event.currentTarget.scrollTop;
            }}
            className="mt-3 flex-1 space-y-2 overflow-y-auto [scrollbar-color:rgba(110,231,183,0.5)_transparent] [scrollbar-width:thin] [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-emerald-300/50 [&::-webkit-scrollbar-track]:bg-transparent hover:[&::-webkit-scrollbar-thumb]:bg-emerald-300/70"
          >
            {items.map((item) => {
              const Icon = item.icon;
              const isActive =
                resolveStaffSidebarActivePath(activePath) === item.href;

              return (
                <Link
                  key={item.label}
                  href={item.href}
                  onClick={onClose}
                  className={`group flex items-center gap-3 rounded-[22px] px-3 py-3.5 transition-[color,background-color,box-shadow,transform] duration-150 ease-out active:scale-[0.985] active:bg-white/20 active:duration-75 ${
                    isActive
                      ? "bg-white/16 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]"
                      : "text-white/78 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <span
                    className={`flex size-11 shrink-0 items-center justify-center rounded-[18px] transition ${
                      isActive
                        ? "bg-white/18 text-white"
                        : "bg-white/8 text-white/85 group-hover:bg-white/14"
                    }`}
                  >
                    <Icon className="size-4.5" />
                  </span>
                  <span className="text-sm font-medium">{item.label}</span>
                </Link>
              );
            })}
          </nav>

          <div className="mt-auto shrink-0 pt-4">
            <div className="staff-sidebar-divider mb-4 w-full" />
            <button
              type="button"
              onClick={onLogout}
              className="staff-logout-button group flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[#ffd3c1] px-5 text-sm font-semibold text-[#6d3a2d] transition-transform duration-200 hover:scale-[1.03] active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-300/70"
            >
              <LogOut className="size-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-rotate-6" />
              Keluar
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}

function resolveStaffSidebarActivePath(pathname: string) {
  if (pathname.startsWith("/dashboard/student/attendance/corrections")) {
    return "/dashboard/student/history";
  }
  if (pathname.startsWith("/dashboard/teacher/announcements/")) {
    return "/dashboard/teacher/announcements";
  }
  if (pathname.startsWith("/dashboard/student/announcements/")) {
    return "/dashboard/student/announcements";
  }
  if (
    pathname.startsWith("/dashboard/teacher/subject/session") ||
    pathname.startsWith("/dashboard/teacher/subject/schedule")
  ) {
    return "/dashboard/teacher/subject/history";
  }
  if (pathname.startsWith("/dashboard/teacher/reports/")) {
    return "/dashboard/teacher/reports";
  }
  return pathname;
}

export const adminSidebarItems = [
  { label: "Dashboard", href: "/dashboard/admin", icon: LayoutDashboard },
  {
    label: "Analitik Kehadiran",
    href: "/dashboard/admin/analytics",
    icon: ChartColumnBig,
  },
  { label: "Pusat Bantuan", href: "/dashboard/admin/support", icon: LifeBuoy },
  { label: "Pengumuman", href: "/dashboard/admin/announcements", icon: BellRing },
  {
    label: "Component System",
    href: "/dashboard/admin/component-system",
    icon: Blocks,
  },
  { label: "Guru", href: "/dashboard/admin/teachers", icon: GraduationCap },
  {
    label: "Manajemen Mapel",
    href: "/dashboard/admin/subjects",
    icon: BookOpenCheck,
  },
  { label: "Siswa", href: "/dashboard/admin/students", icon: Users },
  {
    label: "Struktur Akademik",
    href: "/dashboard/admin/classes",
    icon: Building2,
  },
  {
    label: "Kalender Libur",
    href: "/dashboard/admin/holidays",
    icon: CalendarDays,
  },
  { label: "Admin", href: "/dashboard/admin/admins", icon: ShieldCheck },
  { label: "Manajemen Peran", href: "/dashboard/admin/users", icon: UserCog },
] satisfies StaffSidebarItem[];

export const walasSidebarItems = [
  { label: "Dashboard", href: "/dashboard/teacher", icon: LayoutDashboard },
  {
    label: "Daftar Siswa",
    href: "/dashboard/teacher/homeroom/students",
    icon: Users,
  },
  {
    label: "Absensi Kelas",
    href: "/dashboard/teacher/homeroom/attendance",
    icon: ClipboardList,
  },
  {
    label: "Pengajuan",
    href: "/dashboard/teacher/homeroom/submissions",
    icon: FileClock,
  },
] satisfies StaffSidebarItem[];

export const guruMapelSidebarItems = [
  // Daftar Hadir intentionally hidden from sidebar while the route remains available.
  // { label: "Daftar Hadir", href: "/dashboard/teacher/subject/session", icon: BookOpenCheck },
  {
    label: "Sesi Mapel",
    href: "/dashboard/teacher/subject/history",
    icon: History,
  },
  {
    label: "Rekap Mapel",
    href: "/dashboard/teacher/subject/recap",
    icon: ChartColumnBig,
  },
] satisfies StaffSidebarItem[];

export function buildWalasSidebarItems(opts: {
  isHomeroomTeacher: boolean;
  hasSubjectAssignments: boolean;
}): StaffSidebarItem[] {
  const items: StaffSidebarItem[] = [];
  if (opts.isHomeroomTeacher) {
    items.push(
      { label: "Dashboard", href: "/dashboard/teacher", icon: LayoutDashboard },
      {
        label: "Daftar Siswa",
        href: "/dashboard/teacher/homeroom/students",
        icon: Users,
      },
      {
        label: "Absensi Kelas",
        href: "/dashboard/teacher/homeroom/attendance",
        icon: ClipboardList,
      },
      {
        label: "Pengajuan",
        href: "/dashboard/teacher/homeroom/submissions",
        icon: FileClock,
      },
    );
  }
  if (opts.hasSubjectAssignments) {
    items.push(...guruMapelSidebarItems);
  }
  if (items.length === 0) {
    items.push({
      label: "Dashboard",
      href: "/dashboard/teacher",
      icon: LayoutDashboard,
    });
  }
  return items;
}

export function buildTeacherWorkspaceSidebarItems(opts: {
  isHomeroomTeacher: boolean;
  hasSubjectAssignments: boolean;
  hasBKScope: boolean;
}): StaffSidebarItem[] {
  const items: StaffSidebarItem[] = [
    {
      label: "Dashboard Guru",
      href: "/dashboard/teacher",
      icon: LayoutDashboard,
    },
  ];

  if (opts.isHomeroomTeacher) {
    items.push(
      {
        label: "Daftar Siswa",
        href: "/dashboard/teacher/homeroom/students",
        icon: Users,
      },
      {
        label: "Absensi Kelas",
        href: "/dashboard/teacher/homeroom/attendance",
        icon: ClipboardList,
      },
      {
        label: "Pengajuan Kelas",
        href: "/dashboard/teacher/homeroom/submissions",
        icon: FileClock,
      },
    );
  }

  if (opts.hasSubjectAssignments) {
    items.push(...guruMapelSidebarItems);
  }

  if (opts.isHomeroomTeacher) {
    items.push({
      label: "Rapor",
      href: "/dashboard/teacher/reports",
      icon: FileSpreadsheet,
    });
  }

  if (opts.hasBKScope) {
    items.push(
      {
        label: "Pemantauan Siswa",
        href: "/dashboard/teacher/bk/students",
        icon: Users,
      },
      {
        label: "Tinjauan Absensi",
        href: "/dashboard/teacher/bk/attendance",
        icon: BookOpenCheck,
      },
      {
        label: "Konseling",
        href: "/dashboard/teacher/bk/counseling",
        icon: FileClock,
      },
      {
        label: "Pengajuan BK",
        href: "/dashboard/teacher/bk/submissions",
        icon: ClipboardList,
      },
    );
  }

  items.push({
    label: "Pusat Bantuan",
    href: "/dashboard/teacher/support",
    icon: LifeBuoy,
  });

  items.push({
    label: "Pengumuman",
    href: "/dashboard/teacher/announcements",
    icon: BellRing,
  });

  return items;
}

export const bkSidebarItems = [
  { label: "Dashboard", href: "/dashboard/teacher", icon: LayoutDashboard },
  { label: "Siswa", href: "/dashboard/teacher/bk/students", icon: Users },
  {
    label: "Absensi",
    href: "/dashboard/teacher/bk/attendance",
    icon: BookOpenCheck,
  },
  {
    label: "Konseling",
    href: "/dashboard/teacher/bk/counseling",
    icon: FileClock,
  },
  {
    label: "Pengajuan",
    href: "/dashboard/teacher/bk/submissions",
    icon: ClipboardList,
  },
] satisfies StaffSidebarItem[];

export const studentSidebarItems = [
  { label: "Dashboard", href: "/dashboard/student", icon: LayoutDashboard },
  { label: "Histori Absen", href: "/dashboard/student/history", icon: History },
  {
    label: "Pusat Bantuan",
    href: "/dashboard/student/support",
    icon: LifeBuoy,
  },
  { label: "Pengumuman", href: "/dashboard/student/announcements", icon: BellRing },
  { label: "Profil", href: "/dashboard/student/profile", icon: UserRound },
] satisfies StaffSidebarItem[];
