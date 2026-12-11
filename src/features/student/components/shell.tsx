"use client";

import { StaffShell } from "@/features/staff/components/shell";
import { studentSidebarItems } from "@/features/staff/components/sidebar";
import type { AuthSession } from "@/types/auth";
import type { ReactNode } from "react";

type StudentShellProps = {
  children: (session: AuthSession) => ReactNode;
};

export function StudentShell({ children }: StudentShellProps) {
  return (
    <StaffShell
      expectedRole="siswa"
      sidebarItems={studentSidebarItems}
      userLabel="Siswa"
      eyebrow="Portal Siswa"
      resolveTitle={(pathname) => {
        if (pathname.includes("/support")) return "Pusat Bantuan";
        if (pathname.includes("/history")) return "Histori Absen";
        if (pathname.includes("/announcements")) return "Pengumuman";
        if (pathname.includes("/profile")) return "Profil Siswa";
        return "Dashboard Siswa";
      }}
    >
      {children}
    </StaffShell>
  );
}
