"use client";

import { EmptyState } from "@/components/ui/empty-state";
import {
  actionIconButtonClass,
  MobileDataCard,
  MobileDataField,
  MobileDataFooter,
  MobileDataHeader,
  MobileDataList,
  MobileDataSection,
  SearchFilterBar,
  SectionTabSwitch,
} from "@/features/admin/management/shared/section-ui";
import { KpiCard } from "@/features/admin/dashboard/widgets/kpi-card";
import { StudentShell } from "@/features/student/components/shell";
import { ExportImportActions } from "@/components/ui/export-import-actions";
import { Tabs, TabsContent } from "@/components/ui/tabs";
import dynamic from "@/lib/dynamic";
import { formatPersonName } from "@/lib/format-person-name";
import {
  AttendanceStatusChangeNotice,
  hasAttendanceStatusChange,
} from "@/features/attendance/components/attendance-status-change-notice";
import {
  effectiveAttendanceStatus,
  formatAttendanceStatus,
} from "@/features/attendance-correction/format";
import {
  formatStudentDate,
  formatStudentDateTime,
  formatStudentTime,
  StudentStatusPill,
  StudentSubmissionPill,
} from "@/features/student/components/common";
import { RadixSelectField } from "@/components/ui/radix-select";
import { getStudentHistory } from "@/services/student.service";
import type { StaffAttendanceRecord } from "@/types/staff";
import type {
  StudentProfile,
  StudentStats,
  StudentSubmission,
} from "@/types/student";
import { useQuery } from "@tanstack/react-query";
import {
  CalendarCheck,
  ChartLine,
  CheckCircle2,
  FileImage,
  FileText,
  History,
  LayoutPanelTop,
  List,
  ShieldAlert,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { HistoryPageSkeleton } from "@/components/loading/loading-system";
import { Link } from "react-router-dom";

const statusOptions = [
  { value: "Semua", label: "Semua status" },
  { value: "hadir", label: "Hadir" },
  { value: "izin", label: "Izin" },
  { value: "sakit", label: "Sakit" },
  { value: "alfa", label: "Alfa" },
];

const StudentHistoryReportModal = dynamic(() =>
  import("@/features/reports/student/student-history-report-modal").then(
    (module) => module.StudentHistoryReportModal,
  ),
);

const AttendanceEvidenceModal = dynamic(() =>
  import("@/features/attendance/components/attendance-evidence-modal").then(
    (module) => ({ default: module.AttendanceEvidenceModal }),
  ),
);

const StudentSubmissionEvidenceModal = dynamic(() =>
  import("@/features/student/components/submission-evidence-modal").then(
    (module) => ({ default: module.StudentSubmissionEvidenceModal }),
  ),
);

type StudentHistoryTab = "overview" | "history";

type MonthlyAttendanceSummary = {
  key: string;
  label: string;
  total: number;
  present: number;
  permission: number;
  sick: number;
  alpha: number;
  attendanceRate: number;
};

export function StudentHistoryPage() {
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("Semua");
  const [activityFilter, setActivityFilter] = useState("Semua");
  const [activeTab, setActiveTab] = useState<StudentHistoryTab>("overview");
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [mountedModals, setMountedModals] = useState({
    attendance: false,
    submission: false,
    report: false,
  });
  const [attendanceEvidence, setAttendanceEvidence] =
    useState<StaffAttendanceRecord | null>(null);
  const [submissionEvidence, setSubmissionEvidence] =
    useState<StudentSubmission | null>(null);

  useEffect(() => {
    const nextKey = attendanceEvidence
      ? "attendance"
      : submissionEvidence
        ? "submission"
        : reportModalOpen
          ? "report"
          : null;
    if (!nextKey) return;
    setMountedModals((current) =>
      current[nextKey] ? current : { ...current, [nextKey]: true },
    );
  }, [attendanceEvidence, reportModalOpen, submissionEvidence]);

  const historyQuery = useQuery({
    queryKey: ["student-history"],
    queryFn: getStudentHistory,
    staleTime: 0,
  });

  const history = historyQuery.data;
  const stats = history?.stats;
  const attendanceRate = stats?.total_attendance
    ? Math.round((stats.present / stats.total_attendance) * 100)
    : 0;
  const monthlySummary = useMemo(
    () => getMonthlyAttendanceSummary(history?.attendance ?? []),
    [history?.attendance],
  );
  const records = useMemo(() => {
    const attendanceItems = (history?.attendance ?? []).map((item) => ({
      kind: "attendance" as const,
      id: `attendance-${item.id}`,
      date: item.attendance_date,
      status: effectiveAttendanceStatus(item),
      title: formatStudentDate(item.attendance_date),
      description: item.notes || item.verification_note || "Data absensi siswa",
      record: item,
    }));

    const submissionItems = (history?.submissions ?? []).map((item) => ({
      kind: "submission" as const,
      id: `submission-${item.id}`,
      date: item.created_at ?? "",
      status: item.type.toLowerCase(),
      title: item.type,
      description: item.reason,
      submission: item,
    }));

    const normalizedQuery = query.trim().toLowerCase();
    return [...attendanceItems, ...submissionItems]
      .filter((item) => {
        const statusMatch =
          statusFilter === "Semua" ||
          item.status.toLowerCase() === statusFilter;
        const activityMatch =
          activityFilter === "Semua" || item.kind === activityFilter;
        const queryMatch =
          normalizedQuery === "" ||
          item.title.toLowerCase().includes(normalizedQuery) ||
          item.description.toLowerCase().includes(normalizedQuery) ||
          item.status.toLowerCase().includes(normalizedQuery);
        return statusMatch && activityMatch && queryMatch;
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [activityFilter, history?.attendance, history?.submissions, query, statusFilter]);

  return (
    <StudentShell>
      {() =>
        historyQuery.isLoading && !history ? (
          <HistoryPageSkeleton />
        ) : (
          <div className="space-y-5">
            <section className="rounded-[1.6rem] border border-white/82 bg-[linear-gradient(135deg,#ffffff_0%,#f8fbf8_58%,#eaf8f1_100%)] p-4 shadow-[0_24px_70px_rgba(15,23,42,0.08)] sm:rounded-[2rem] sm:p-5">
              <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
                <div className="max-w-3xl">
                  <span className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-white/78 px-4 py-2 text-xs font-semibold uppercase tracking-[0.22em] text-emerald-700 shadow-[0_12px_28px_rgba(16,185,129,0.08)]">
                    <History className="size-4" />
                    Riwayat Absensi Siswa
                  </span>
                  <h1 className="mt-5 text-[clamp(2rem,10vw,2.45rem)] font-semibold leading-tight tracking-[-0.04em] text-slate-950 sm:mt-7">
                    Histori Absen
                  </h1>
                  <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-600 min-[380px]:text-base min-[380px]:leading-8">
                    Riwayat absensi, izin, sakit, bukti foto, dan hasil validasi
                    walas dalam satu tempat.
                  </p>
                </div>
                <div className="flex w-full flex-col gap-3 sm:w-auto sm:items-end">
                  <Link to="/dashboard/student/attendance/corrections" className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 text-sm font-semibold text-emerald-900 hover:bg-emerald-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 dark:border-emerald-900 dark:bg-emerald-950/35 dark:text-emerald-200">
                    <FileText className="size-4" aria-hidden="true" /> Ajukan koreksi absensi
                  </Link>
                  <div className="w-full rounded-[1.4rem] border border-slate-200 bg-white/82 px-5 py-4 shadow-[0_18px_44px_rgba(15,23,42,0.06)] sm:w-auto sm:min-w-[220px]">
                    <p className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-700">
                      Kelas Aktif
                    </p>
                    <p className="mt-2 text-lg font-semibold text-slate-950">
                      {history?.profile.class_name ?? "-"}
                    </p>
                    <p className="text-sm text-slate-500">
                      {history?.profile.school_year_name ?? "-"}
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-6 rounded-[1.35rem] border border-slate-200 bg-white/65 p-3 dark:border-slate-700 dark:bg-slate-950/25 sm:mt-7 md:rounded-none md:border-0 md:bg-transparent md:p-0">
                <div className="grid grid-cols-2 items-start gap-3 sm:gap-4 xl:grid-cols-4">
                  <KpiCard
                    label="Total Absensi"
                    value={String(stats?.total_attendance ?? 0)}
                    icon={CalendarCheck}
                    accentClass="bg-emerald-100 text-emerald-700"
                  />
                  <KpiCard
                    label="Hadir"
                    value={String(stats?.present ?? 0)}
                    icon={CheckCircle2}
                    accentClass="bg-sky-100 text-sky-700"
                  />
                  <KpiCard
                    label="Alfa"
                    value={String(stats?.alpha ?? 0)}
                    icon={ShieldAlert}
                    accentClass="bg-rose-100 text-rose-700"
                  />
                  <KpiCard
                    label="Pengajuan"
                    value={String((stats?.permission ?? 0) + (stats?.sick ?? 0))}
                    icon={FileText}
                    accentClass="bg-amber-100 text-amber-700"
                  />
                  <div className="col-start-2 flex justify-end md:hidden">
                    <ExportImportActions
                      className="w-auto [&>button]:h-10 [&>button]:flex-none [&>button]:gap-2 [&>button]:rounded-xl [&>button]:px-3 [&>button]:text-xs [&>button>span]:size-7"
                      exportAction={{
                        onClick: () => setReportModalOpen(true),
                        label: "Export Laporan",
                        disabled: (history?.attendance.length ?? 0) === 0,
                      }}
                    />
                  </div>
                </div>
              </div>
            </section>

            <Tabs
              value={activeTab}
              onValueChange={(value) =>
                setActiveTab(value as StudentHistoryTab)
              }
              className="gap-0"
            >
              <div className="flex flex-wrap items-center gap-3">
                <SectionTabSwitch
                  hugContent
                  tabs={[
                    {
                      value: "overview",
                      label: "Ringkasan",
                      icon: LayoutPanelTop,
                    },
                    { value: "history", label: "Histori Absensi", icon: List },
                  ]}
                />
                <ExportImportActions
                  className="ml-auto hidden [&>button]:h-10 [&>button]:flex-none [&>button]:gap-2 [&>button]:rounded-xl [&>button]:px-3 [&>button]:text-xs [&>button>span]:size-7 md:flex sm:[&>button]:h-14 sm:[&>button]:rounded-[22px] sm:[&>button]:px-5 sm:[&>button]:text-sm"
                  exportAction={{
                    onClick: () => setReportModalOpen(true),
                    label: "Export Laporan",
                    disabled: (history?.attendance.length ?? 0) === 0,
                  }}
                />
              </div>

              <TabsContent value="overview" className="mt-5">
                <StudentHistoryOverview
                  profile={history?.profile}
                  stats={stats}
                  attendanceRate={attendanceRate}
                  monthlySummary={monthlySummary}
                />
              </TabsContent>

              <TabsContent value="history" className="mt-5">
                <section className="rounded-[1.6rem] border border-white/90 bg-[radial-gradient(circle_at_100%_0%,rgba(167,243,208,0.52),transparent_31%),linear-gradient(135deg,#ffffff_0%,#f8fbf8_58%,#edf9f3_100%)] p-4 shadow-[0_18px_48px_rgba(15,23,42,0.08)] dark:border-slate-800 dark:bg-slate-950 dark:bg-none dark:shadow-none sm:rounded-[2rem] sm:p-5">
                  <div className="flex flex-col gap-4 border-b border-slate-200/70 pb-5 dark:border-slate-700 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <p className="text-sm font-semibold text-slate-900">
                        Daftar Aktivitas
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        Cari dan filter riwayat absensi kamu.
                      </p>
                    </div>

                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-end">
                      <div className="mobile-filter-grid gap-3 sm:flex sm:items-center">
                        <div className="w-full shrink-0 sm:w-[220px]">
                          <RadixSelectField
                            value={statusFilter}
                            onValueChange={setStatusFilter}
                            placeholder="Semua status"
                            options={statusOptions}
                            triggerClassName="min-w-0"
                          />
                        </div>
                        <div className="w-full shrink-0 sm:w-[200px]">
                          <RadixSelectField
                            value={activityFilter}
                            onValueChange={setActivityFilter}
                            placeholder="Semua aktivitas"
                            options={[
                              { value: "Semua", label: "Semua aktivitas" },
                              { value: "attendance", label: "Absensi" },
                              { value: "submission", label: "Pengajuan" },
                            ]}
                            triggerClassName="min-w-0"
                          />
                        </div>
                      </div>
                      <SearchFilterBar
                        value={query}
                        onChange={setQuery}
                        placeholder="Cari status, catatan, tanggal"
                        className="sm:min-w-[360px] xl:min-w-[430px]"
                      />
                    </div>
                  </div>

                  {records.length > 0 ? (
                    <>
                      <div className="mt-5 hidden overflow-x-auto rounded-[1.45rem] border border-emerald-100 md:block dark:!border-slate-700">
                        <div className="min-w-[560px]">
                          <div className="grid grid-cols-[1fr_0.72fr_0.62fr_0.84fr_0.4fr] gap-4 bg-emerald-50 px-5 py-4 text-sm font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                            <span>Aktivitas</span>
                            <span>Waktu</span>
                            <span>Status</span>
                            <span>Validasi</span>
                            <span className="text-center">Bukti</span>
                          </div>
                          {records.map((item) =>
                            item.kind === "attendance" ? (
                              <AttendanceRow
                                key={item.id}
                                record={item.record}
                                onOpen={setAttendanceEvidence}
                              />
                            ) : (
                              <SubmissionRow
                                key={item.id}
                                submission={item.submission}
                                onOpen={setSubmissionEvidence}
                              />
                            ),
                          )}
                        </div>
                      </div>
                      <div className="mt-5 overflow-hidden rounded-[1.45rem] border border-emerald-100 dark:!border-slate-700">
                        <MobileDataList>
                          {records.map((item) =>
                            item.kind === "attendance" ? (
                              <MobileAttendanceCard
                                key={item.id}
                                record={item.record}
                                onOpen={setAttendanceEvidence}
                              />
                            ) : (
                              <MobileSubmissionCard
                                key={item.id}
                                submission={item.submission}
                                onOpen={setSubmissionEvidence}
                              />
                            ),
                          )}
                        </MobileDataList>
                      </div>
                    </>
                  ) : (
                    <div className="mt-5 rounded-[1.45rem] border border-emerald-100 p-5 dark:border-slate-700">
                      <EmptyState
                        icon={History}
                        title="Histori belum ditemukan"
                        description="Coba ubah filter atau lakukan absensi terlebih dahulu."
                      />
                    </div>
                  )}
                </section>
              </TabsContent>
            </Tabs>

            {attendanceEvidence || mountedModals.attendance ? (
              <AttendanceEvidenceModal
                record={attendanceEvidence}
                onOpenChange={(open) => !open && setAttendanceEvidence(null)}
              />
            ) : null}
            {submissionEvidence || mountedModals.submission ? (
              <StudentSubmissionEvidenceModal
                submission={submissionEvidence}
                onOpenChange={(open) => !open && setSubmissionEvidence(null)}
              />
            ) : null}
            {reportModalOpen || mountedModals.report ? (
              <StudentHistoryReportModal
                open={reportModalOpen}
                onOpenChange={setReportModalOpen}
                profile={history?.profile}
                stats={stats}
                attendance={history?.attendance ?? []}
              />
            ) : null}
          </div>
        )
      }
    </StudentShell>
  );
}

function StudentHistoryOverview({
  profile,
  stats,
  attendanceRate,
  monthlySummary,
}: {
  profile?: StudentProfile;
  stats?: StudentStats;
  attendanceRate: number;
  monthlySummary: MonthlyAttendanceSummary[];
}) {
  return (
    <div className="space-y-5">
      <section className="grid gap-5 lg:grid-cols-[1.06fr_0.94fr]">
        <article className="rounded-[1.6rem] border border-slate-200/80 bg-[linear-gradient(135deg,#f7fffb_0%,#ecfdf5_58%,#ffffff_100%)] p-4 shadow-[0_18px_48px_rgba(5,120,91,0.08)] dark:border-slate-700 dark:bg-slate-900 dark:bg-none dark:shadow-none sm:rounded-[2rem] sm:p-5">
          <div className="flex items-center gap-3">
            <span className="flex size-11 items-center justify-center rounded-2xl bg-emerald-600 text-white shadow-[0_10px_22px_rgba(5,150,105,0.22)]">
              <LayoutPanelTop className="size-5" />
            </span>
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-700">
                Profil laporan
              </p>
              <h2 className="mt-1 text-xl font-semibold tracking-[-0.03em] text-slate-950 dark:text-slate-100">
                Data Siswa
              </h2>
            </div>
          </div>

          <div className="mt-5 grid gap-3 min-[420px]:grid-cols-2">
            <OverviewField
              label="Nama lengkap"
              value={profile?.name ? formatPersonName(profile.name) : "-"}
            />
            <OverviewField label="NIS" value={profile?.nis ?? "-"} />
            <OverviewField
              label="Kelas aktif"
              value={profile?.class_name ?? "-"}
            />
            <OverviewField
              label="Tahun ajaran"
              value={profile?.school_year_name ?? "-"}
            />
          </div>
        </article>

        <article className="rounded-[1.6rem] border border-slate-200/80 bg-white/92 p-4 shadow-[0_18px_48px_rgba(15,23,42,0.06)] dark:border-slate-700 dark:bg-slate-900 dark:shadow-none sm:rounded-[2rem] sm:p-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-700">
                Kehadiran
              </p>
              <p className="mt-3 text-5xl font-semibold tracking-[-0.06em] text-slate-950 dark:text-slate-100">
                {attendanceRate}%
              </p>
              <p className="mt-2 text-sm leading-6 text-slate-500 dark:text-slate-400">
                Persentase hadir dari seluruh data absensi yang tercatat.
              </p>
            </div>
            <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-amber-50 text-amber-700">
              <ChartLine className="size-5" />
            </span>
          </div>
          <div className="mt-5 h-3 overflow-hidden rounded-full bg-slate-300/85 ring-1 ring-inset ring-slate-400/25 dark:bg-slate-700 dark:ring-slate-600/40">
            <div
              className="h-full rounded-full bg-[linear-gradient(90deg,#059669,#34d399)] transition-[width] duration-500 dark:!bg-emerald-500 dark:bg-none"
              style={{ width: `${attendanceRate}%` }}
            />
          </div>
          <div className="mt-5 grid grid-cols-4 gap-2 text-center">
            <OverviewStat
              label="Hadir"
              value={stats?.present ?? 0}
              tone="text-emerald-700"
            />
            <OverviewStat
              label="Izin"
              value={stats?.permission ?? 0}
              tone="text-sky-700"
            />
            <OverviewStat
              label="Sakit"
              value={stats?.sick ?? 0}
              tone="text-violet-700"
            />
            <OverviewStat
              label="Alfa"
              value={stats?.alpha ?? 0}
              tone="text-rose-700"
            />
          </div>
        </article>
      </section>

      <section className="rounded-[2rem] border border-white/82 bg-white/90 p-5 shadow-[0_20px_60px_rgba(15,23,42,0.08)]">
        <div className="flex flex-col gap-2 border-b border-slate-200/70 pb-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-sm font-semibold text-slate-900">
              Ringkasan per bulan
            </p>
            <p className="mt-1 text-xs leading-5 text-slate-500">
              Pantau pola kehadiran dari bulan ke bulan sebelum membuka histori
              lengkap.
            </p>
          </div>
          <p className="text-xs font-medium text-emerald-700">
            {monthlySummary.length} periode tercatat
          </p>
        </div>

        {monthlySummary.length > 0 ? (
          <div className="mt-5 grid gap-3 min-[520px]:grid-cols-2 xl:grid-cols-3">
            {monthlySummary.map((month) => (
              <article
                key={month.key}
                className="rounded-[1.35rem] border border-slate-200/80 bg-slate-50/72 p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold text-slate-900">
                      {month.label}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      {month.total} data absensi
                    </p>
                  </div>
                  <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-semibold text-emerald-700">
                    {month.attendanceRate}% hadir
                  </span>
                </div>
                <div className="mt-4 grid grid-cols-4 gap-2 text-center text-xs">
                  <OverviewStat
                    label="H"
                    value={month.present}
                    tone="text-emerald-700"
                    compact
                  />
                  <OverviewStat
                    label="I"
                    value={month.permission}
                    tone="text-sky-700"
                    compact
                  />
                  <OverviewStat
                    label="S"
                    value={month.sick}
                    tone="text-violet-700"
                    compact
                  />
                  <OverviewStat
                    label="A"
                    value={month.alpha}
                    tone="text-rose-700"
                    compact
                  />
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="mt-5">
            <EmptyState
              icon={CalendarCheck}
              title="Belum ada ringkasan bulanan"
              description="Ringkasan akan terbentuk setelah histori absensi tersedia."
              compact
            />
          </div>
        )}
      </section>
    </div>
  );
}

function OverviewField({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0 rounded-[1.1rem] border border-white bg-white/84 px-3.5 py-3 shadow-[0_8px_18px_rgba(15,23,42,0.035)] dark:border-slate-700 dark:bg-slate-800 dark:shadow-none">
      <p className="text-[0.66rem] font-semibold uppercase tracking-[0.15em] text-slate-400 dark:text-slate-500">
        {label}
      </p>
      <p className="mt-1 truncate text-sm font-semibold text-slate-800 dark:text-slate-100">
        {value}
      </p>
    </div>
  );
}

function OverviewStat({
  label,
  value,
  tone,
  compact = false,
}: {
  label: string;
  value: number;
  tone: string;
  compact?: boolean;
}) {
  return (
    <div
      className={`rounded-[0.9rem] bg-white px-2 shadow-[0_6px_14px_rgba(15,23,42,0.03)] dark:bg-slate-800 dark:shadow-none ${compact ? "py-2.5" : "py-3"}`}
    >
      <p className="text-[0.64rem] font-semibold uppercase tracking-[0.12em] text-slate-400 dark:text-slate-500">
        {label}
      </p>
      <p className={`mt-1 text-lg font-semibold ${tone}`}>{value}</p>
    </div>
  );
}

function getHistoryValidationLabel(record: StaffAttendanceRecord) {
  if (record.verified_at) {
    return record.verified_by_role?.trim().toUpperCase() === "TEACHER"
      ? "Sudah direview walas"
      : "Sudah direview";
  }
  if (effectiveAttendanceStatus(record).toLowerCase() === "hadir") return "Terkirim";

  const [year, month, day] = record.attendance_date.split("-").map(Number);
  if (!year || !month || !day) return "Menunggu";

  const today = new Date();
  const attendanceDate = new Date(year, month - 1, day);
  const currentDate = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate(),
  );

  return attendanceDate < currentDate ? "Terkirim" : "Menunggu";
}

function RaporAttendanceCorrectionNotice({
  record,
  compact = false,
}: {
  record: StaffAttendanceRecord;
  compact?: boolean;
}) {
  const correction = record.rapor_correction;
  if (!correction) return null;
  const appliedAt = new Date(correction.applied_at);
  const appliedLabel = Number.isNaN(appliedAt.getTime())
    ? correction.applied_at
    : new Intl.DateTimeFormat("id-ID", {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone: "Asia/Jakarta",
      }).format(appliedAt);
  const statusTextTone = (status: string) => {
    const tones: Record<string, string> = {
      hadir: "!text-emerald-700 dark:!text-emerald-300",
      izin: "!text-sky-700 dark:!text-sky-300",
      sakit: "!text-amber-700 dark:!text-amber-300",
      alfa: "!text-rose-700 dark:!text-rose-300",
      telat: "!text-orange-700 dark:!text-orange-300",
    };
    return `${tones[status.trim().toLowerCase()] ?? "!text-slate-700 dark:!text-slate-200"} font-bold`;
  };

  return (
    <div className={`${compact ? "inline-flex max-w-full rounded-full border border-slate-300 bg-slate-100 px-3 py-1.5 text-[11px] font-semibold leading-4 text-slate-700 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200" : "rounded-xl border border-emerald-100 bg-emerald-50/60 p-3 dark:border-emerald-900 dark:bg-emerald-950/25 text-emerald-800 dark:text-emerald-200"} text-xs`}>
      <p className="font-semibold">Dikoreksi Walas · <span className={compact ? statusTextTone(correction.source_status) : undefined}>{formatAttendanceStatus(correction.source_status)}</span> → <span className={compact ? statusTextTone(correction.effective_status) : undefined}>{formatAttendanceStatus(correction.effective_status)}</span></p>
      {correction.digital_conflict ? (
        <p className="mt-1 font-semibold text-amber-700 dark:text-amber-300">
          Konflik data: absensi digital {formatAttendanceStatus(record.status)};
          status efektif tetap mengikuti koreksi Walas.
        </p>
      ) : null}
      {!compact ? <p className="mt-1 text-slate-600 dark:text-slate-300">{correction.actor_name ? `${correction.actor_name} · ` : ""}{appliedLabel}</p> : null}
    </div>
  );
}

function HistoryValidationCell({
  record,
}: {
  record: StaffAttendanceRecord;
}) {
  const label = getHistoryValidationLabel(record);

  if (label === "Terkirim") {
    return (
      <div className="flex min-h-12 items-center">
        <p className="font-medium text-slate-800">{label}</p>
      </div>
    );
  }

  return (
    <div>
      <p className="font-medium text-slate-800">{label}</p>
      <p className="mt-1 line-clamp-1 text-slate-500">
        {record.verification_note || record.verified_by || "-"}
      </p>
    </div>
  );
}

function AttendanceRow({
  record,
  onOpen,
}: {
  record: StaffAttendanceRecord;
  onOpen: (record: StaffAttendanceRecord) => void;
}) {
  return (
    <div className="grid grid-cols-[1fr_0.72fr_0.62fr_0.84fr_0.4fr] gap-4 border-t border-slate-100 px-5 py-4 text-sm dark:border-slate-700/80">
      <div>
        <p className="font-semibold text-slate-950">Absensi Harian</p>
        <p className="mt-1 line-clamp-2 text-slate-500">
          {record.rapor_correction ? "Pengajuan Koreksi" : record.notes || record.verification_note || "Data absensi siswa"}
        </p>
      </div>
      <div>
        <p className="font-medium text-slate-800">
          {formatStudentDate(record.attendance_date)}
        </p>
        <p className="mt-1 text-slate-500">
          {formatHistoryCheckIn(record)}
        </p>
      </div>
      <div className="flex h-full items-center">
        {record.rapor_correction ? (
          <RaporAttendanceCorrectionNotice record={record} compact />
        ) : (
          <div>
            <StudentStatusPill status={effectiveAttendanceStatus(record)} />
            <AttendanceStatusChangeNotice record={record} compact />
          </div>
        )}
      </div>
      <HistoryValidationCell record={record} />
      <div className="flex justify-center">
        {record.photo_url ? (
          <button
            type="button"
            onClick={() => onOpen(record)}
            className={`inline-flex items-center justify-center ${actionIconButtonClass("emerald")}`}
            aria-label="Buka bukti absensi"
          >
            <FileImage className="size-4.5" />
          </button>
        ) : (
          <span className="text-slate-300">-</span>
        )}
      </div>
    </div>
  );
}

function MobileAttendanceCard({
  record,
  onOpen,
}: {
  record: StaffAttendanceRecord;
  onOpen: (record: StaffAttendanceRecord) => void;
}) {
  return (
    <MobileDataCard>
      <MobileDataHeader
        title="Absensi Harian"
        subtitle={formatStudentDate(record.attendance_date)}
        badge={<StudentStatusPill status={effectiveAttendanceStatus(record)} />}
      />
      <div className="mt-4 grid gap-3">
        <RaporAttendanceCorrectionNotice record={record} />
        <AttendanceStatusChangeNotice record={record} />
        <MobileDataField
          label="Waktu"
          value={formatHistoryCheckIn(record)}
        />
        <MobileDataField
          label="Validasi"
          value={getHistoryValidationLabel(record)}
        />
      </div>
      <MobileDataSection label="Catatan">
        <p className="text-sm leading-6 text-slate-600">
          {record.rapor_correction?.reason || record.notes || record.verification_note || "Data absensi siswa"}
        </p>
      </MobileDataSection>
      {record.photo_url ? (
        <MobileDataFooter>
          <button
            type="button"
            onClick={() => onOpen(record)}
            className="inline-flex h-10 items-center gap-2 rounded-2xl border border-emerald-200 bg-white px-3 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-50 dark:border-emerald-500/60 dark:bg-slate-900 dark:!text-emerald-300 dark:hover:bg-emerald-950/60 dark:hover:!text-emerald-200"
            aria-label="Buka bukti absensi"
          >
            <FileImage className="size-4.5" />
            Bukti
          </button>
        </MobileDataFooter>
      ) : null}
    </MobileDataCard>
  );
}

function SubmissionRow({
  submission,
  onOpen,
}: {
  submission: StudentSubmission;
  onOpen: (submission: StudentSubmission) => void;
}) {
  return (
    <div className="grid grid-cols-[1fr_0.72fr_0.62fr_0.84fr_0.4fr] gap-4 border-t border-slate-100 px-5 py-4 text-sm dark:border-slate-700/80">
      <div>
        <div className="flex items-center gap-2">
          <StudentSubmissionPill value={submission.type} />
          <p className="font-semibold text-slate-950">Pengajuan</p>
        </div>
        <p className="mt-2 line-clamp-2 text-slate-500">{submission.reason}</p>
      </div>
      <div>
        <p className="font-medium text-slate-800">
          {formatStudentDateTime(submission.created_at)}
        </p>
      </div>
      <div>
        <StudentSubmissionPill value={submission.type} />
      </div>
      <div>
        <StudentSubmissionPill value={submission.status} />
        <p className="mt-1 line-clamp-1 text-slate-500">
          {submission.review_note || submission.reviewed_by_name || "-"}
        </p>
      </div>
      <div className="flex justify-center">
        {submission.attachment ? (
          <button
            type="button"
            onClick={() => onOpen(submission)}
            className={`inline-flex items-center justify-center ${actionIconButtonClass("emerald")}`}
            aria-label="Buka lampiran pengajuan"
          >
            <FileImage className="size-4.5" />
          </button>
        ) : (
          <span className="text-slate-300">-</span>
        )}
      </div>
    </div>
  );
}

function MobileSubmissionCard({
  submission,
  onOpen,
}: {
  submission: StudentSubmission;
  onOpen: (submission: StudentSubmission) => void;
}) {
  return (
    <MobileDataCard>
      <MobileDataHeader
        title="Pengajuan"
        subtitle={formatStudentDateTime(submission.created_at)}
        badge={<StudentSubmissionPill value={submission.status} />}
      />
      <div className="mt-4 grid gap-3">
        <MobileDataField
          label="Tipe"
          value={<StudentSubmissionPill value={submission.type} />}
        />
        <MobileDataField
          label="Validasi"
          value={submission.review_note || submission.reviewed_by_name || "-"}
        />
      </div>
      <MobileDataSection label="Alasan">
        <p className="text-sm leading-6 text-slate-600">{submission.reason}</p>
      </MobileDataSection>
      {submission.attachment ? (
        <MobileDataFooter>
          <button
            type="button"
            onClick={() => onOpen(submission)}
            className="inline-flex h-10 items-center gap-2 rounded-2xl border border-emerald-200 bg-white px-3 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-50 dark:border-emerald-500/60 dark:bg-slate-900 dark:!text-emerald-300 dark:hover:bg-emerald-950/60 dark:hover:!text-emerald-200"
            aria-label="Buka lampiran pengajuan"
          >
            <FileImage className="size-4.5" />
            Lampiran
          </button>
        </MobileDataFooter>
      ) : null}
    </MobileDataCard>
  );
}

function getMonthlyAttendanceSummary(
  attendance: StaffAttendanceRecord[],
): MonthlyAttendanceSummary[] {
  const summaries = new Map<
    string,
    Omit<MonthlyAttendanceSummary, "label" | "attendanceRate">
  >();

  attendance.forEach((record) => {
    const key = record.attendance_date.slice(0, 7);
    if (!/^\d{4}-\d{2}$/.test(key)) return;
    const current = summaries.get(key) ?? {
      key,
      total: 0,
      present: 0,
      permission: 0,
      sick: 0,
      alpha: 0,
    };
    current.total += 1;
    const status = effectiveAttendanceStatus(record).toLowerCase();
    if (status === "hadir") current.present += 1;
    if (status === "izin") current.permission += 1;
    if (status === "sakit") current.sick += 1;
    if (status === "alfa") current.alpha += 1;
    summaries.set(key, current);
  });

  return [...summaries.values()]
    .sort((first, second) => second.key.localeCompare(first.key))
    .map((item) => ({
      ...item,
      label: new Date(`${item.key}-01T00:00:00`).toLocaleDateString("id-ID", {
        month: "long",
        year: "numeric",
      }),
      attendanceRate: item.total
        ? Math.round((item.present / item.total) * 100)
        : 0,
    }));
}

function formatHistoryCheckIn(record: StaffAttendanceRecord) {
  if (!record.check_in_at && hasAttendanceStatusChange(record)) {
    return "Status absen kamu sudah dikoreksi oleh walas";
  }
  return formatStudentTime(record.check_in_at, "Tidak ada waktu");
}
