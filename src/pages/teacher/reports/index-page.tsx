import { WalasShell } from "@/features/staff/components/homeroom-shell";
import { ErrorPanel, RAPOR_KELAS } from "@/features/staff/reports/shared";
import { getTeacherRaporOptions } from "@/services/reports.service";
import { useQuery } from "@tanstack/react-query";
import { Navigate, useLocation } from "react-router-dom";

export function RaporHomePage() {
  const { search, hash } = useLocation();
  const optionsQuery = useQuery({
    queryKey: ["teacher-rapor-options"],
    queryFn: getTeacherRaporOptions,
    staleTime: 5 * 60_000,
    retry: false,
  });

  return (
    <WalasShell>
      {() => {
        if (optionsQuery.isLoading) {
          return (
            <div
              className="h-40 animate-pulse rounded-[30px] bg-white/70 dark:bg-slate-900/70"
              role="status"
              aria-label="Memuat akses Rapor Kelas"
            />
          );
        }

        if (optionsQuery.isError) {
          return <ErrorPanel message={optionsQuery.error.message} />;
        }

        if (!optionsQuery.data?.homeroom_scopes.length) {
          return (
            <ErrorPanel message="Rapor Kelas hanya tersedia untuk Wali Kelas dengan penugasan yang dapat diverifikasi." />
          );
        }

        return (
          <Navigate
            replace
            to={{ pathname: RAPOR_KELAS, search, hash }}
          />
        );
      }}
    </WalasShell>
  );
}
