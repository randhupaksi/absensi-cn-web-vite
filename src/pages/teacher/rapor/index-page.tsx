import { WalasShell } from "@/features/staff/components/homeroom-shell";
import { ErrorPanel, RAPOR_KELAS } from "@/features/staff/rapor/shared";
import { getTeacherRaporOptions } from "@/services/rapor.service";
import { useQuery } from "@tanstack/react-query";
import { Navigate } from "react-router-dom";

export function RaporHomePage() {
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

        return <Navigate replace to={RAPOR_KELAS} />;
      }}
    </WalasShell>
  );
}
