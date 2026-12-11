"use client";

import dynamic from "@/lib/dynamic";
import {
  AttendanceHero,
  AttendanceTableSection,
  type AttendanceKpi,
} from "@/features/teacher/homeroom/components/attendance-sections";
import { WalasShell } from "@/features/staff/components/homeroom-shell";
import {
  AttendanceProofModal,
  AttendanceReviewModal,
} from "@/features/teacher/homeroom/components/attendance-modals";
import {
  createTeacherHomeroomManualAttendance,
  getTeacherHomeroomAttendanceOverview,
  reviewTeacherHomeroomAttendance,
} from "@/services/staff.service";
import type {
  StaffAttendanceRecord,
  StaffAttendanceReviewPayload,
  StaffHomeroomAttendanceOverview,
} from "@/types/staff";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import {
  BadgeCheck,
  CheckCheck,
  NotebookText,
  ShieldAlert,
} from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { effectiveAttendanceStatus } from "@/features/attendance-correction/format";

const WalasAbsensiReportModal = dynamic(
  () =>
    import("@/features/reports/homeroom/attendance-report-modal").then(
      (module) => module.WalasAbsensiReportModal,
    ),
  { ssr: false },
);

const fallbackOverview: StaffHomeroomAttendanceOverview = {
  homeroom: {
    assignment_id: "",
    teacher_id: "",
    class_id: "",
    class_name: "Belum ada kelas walas",
    school_year_id: "",
    school_year_name: "Tahun ajaran belum tersedia",
    is_active: false,
  },
  date: "",
  status_filter: "",
  query: "",
  summary: {
    present: 0,
    permission: 0,
    sick: 0,
    alpha: 0,
    repeated_alpha: [],
  },
  records: [],
};

export function WalasAttendancePage() {
  const queryClient = useQueryClient();
  const [query, setQuery] = useState("");
  const debouncedQuery = useDebouncedValue(query);
  const [statusFilter, setStatusFilter] = useState("Semua");
  const [reviewFilter, setReviewFilter] = useState("Semua");
  const [selectedDate, setSelectedDate] = useState<Date | undefined>(
    new Date(),
  );
  const [reviewTarget, setReviewTarget] =
    useState<StaffAttendanceRecord | null>(null);
  const [proofTarget, setProofTarget] = useState<StaffAttendanceRecord | null>(
    null,
  );
  const [reportModalOpen, setReportModalOpen] = useState(false);

  const dateValue = selectedDate ? format(selectedDate, "yyyy-MM-dd") : "";
  const overviewQuery = useQuery({
    queryKey: [
      "teacher-homeroom-attendance-overview",
      dateValue,
      statusFilter,
      debouncedQuery,
    ],
    queryFn: () =>
      getTeacherHomeroomAttendanceOverview({
        date: dateValue,
        status: statusFilter === "Semua" ? "" : statusFilter,
        query: debouncedQuery.trim(),
      }),
    refetchInterval: 30_000,
    staleTime: 0,
    placeholderData: (previousData) => previousData,
  });

  const reviewMutation = useMutation({
    mutationFn: async (payload: StaffAttendanceReviewPayload) => {
      if (!reviewTarget) throw new Error("Record absensi tidak ditemukan.");
      if (!reviewTarget.id) {
        return createTeacherHomeroomManualAttendance({
          ...payload,
          student_id: reviewTarget.student_id,
          attendance_date: reviewTarget.attendance_date,
        });
      }
      return reviewTeacherHomeroomAttendance(reviewTarget.id, payload);
    },
    onSuccess: () => {
      toast.success("Status absensi berhasil diperbarui.");
      void Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["teacher-homeroom-attendance-overview"],
        }),
        queryClient.invalidateQueries({
          queryKey: ["teacher-homeroom-dashboard"],
        }),
        queryClient.invalidateQueries({
          queryKey: ["teacher-homeroom-students"],
        }),
      ]);
      setReviewTarget(null);
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const overview = useMemo(
    () => normalizeOverview(overviewQuery.data ?? fallbackOverview),
    [overviewQuery.data],
  );
  const { summary, records } = overview;
  const totalAttendance =
    summary.present + summary.permission + summary.sick + summary.alpha;
  const reviewMetrics = useMemo(() => {
    let reviewed = 0;
    let pending = 0;

    for (const record of records) {
      if (record.verified_at) reviewed += 1;
      if (
        effectiveAttendanceStatus(record).toLowerCase() === "alfa" &&
        !record.verified_at &&
        !record.rapor_correction
      )
        pending += 1;
    }

    return { reviewed, pending };
  }, [records]);

  const kpiCards: AttendanceKpi[] = [
    {
      label: "Total Data",
      value: String(records.length),
      subtitle: "Absensi tanggal ini",
      icon: NotebookText,
      accentClass: "bg-emerald-100 text-emerald-700",
    },
    {
      label: "Hadir",
      value: String(summary.present),
      subtitle: "Masuk tepat waktu",
      icon: BadgeCheck,
      accentClass: "bg-teal-100 text-teal-700",
    },
    {
      label: "Alfa",
      value: String(reviewMetrics.pending),
      subtitle: "Perlu dicek saat absensi kelas",
      icon: ShieldAlert,
      accentClass: "bg-amber-100 text-amber-700",
    },
    {
      label: "Dikoreksi",
      value: String(reviewMetrics.reviewed),
      subtitle: "Status pernah diperbarui walas",
      icon: CheckCheck,
      accentClass: "bg-sky-100 text-sky-700",
    },
  ];

  const sortedRecords = useMemo(() => {
    return [...records].sort((first, second) => {
      const comparison = first.student_name.localeCompare(
        second.student_name,
        "id",
        { sensitivity: "base" },
      );
      return comparison;
    });
  }, [records]);

  return (
    <WalasShell>
      {() => (
        <>
          <AttendanceHero
            overview={overview}
            kpiCards={kpiCards}
            totalAttendance={totalAttendance}
            pendingReviewCount={reviewMetrics.pending}
          />
          <AttendanceTableSection
            overview={overview}
            records={sortedRecords}
            isLoading={overviewQuery.isLoading}
            error={overviewQuery.error}
            query={query}
            statusFilter={statusFilter}
            reviewFilter={reviewFilter}
            selectedDate={selectedDate}
            onQueryChange={setQuery}
            onStatusChange={setStatusFilter}
            onReviewChange={setReviewFilter}
            onDateChange={setSelectedDate}
            onOpenReport={() => setReportModalOpen(true)}
            onOpenProof={setProofTarget}
            onOpenReview={setReviewTarget}
          />

          {reviewTarget && (
            <AttendanceReviewModal
              key={`${reviewTarget.id || "pending"}-${reviewTarget.student_id}`}
              record={reviewTarget}
              onOpenChange={(open) => {
                if (!open) setReviewTarget(null);
              }}
              onSubmit={(payload) => reviewMutation.mutate(payload)}
              isPending={reviewMutation.isPending}
            />
          )}
          {proofTarget && (
            <AttendanceProofModal
              record={proofTarget}
              onOpenChange={(open) => {
                if (!open) setProofTarget(null);
              }}
            />
          )}
          {reportModalOpen && (
            <WalasAbsensiReportModal
              open={reportModalOpen}
              onOpenChange={setReportModalOpen}
              homeroom={overview.homeroom}
            />
          )}
        </>
      )}
    </WalasShell>
  );
}

function normalizeOverview(
  overview: StaffHomeroomAttendanceOverview,
): StaffHomeroomAttendanceOverview {
  return {
    ...overview,
    summary: {
      ...overview.summary,
      repeated_alpha: overview.summary?.repeated_alpha ?? [],
    },
    records: overview.records ?? [],
  };
}
