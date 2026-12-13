"use client";

import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { WalasShell } from "@/features/staff/components/homeroom-shell";
import {
  EmptyPanel,
  ErrorPanel,
  formatRaporDate,
  getJakartaToday,
  PeriodLabel,
  raporDisclosureControlClassName,
  RaporCountsSummary,
  RaporDateField,
  RaporFilterField,
  RaporHeader,
  reportCutoffMax,
  reportStatusLabel,
  semesterForToday,
  semesterBounds,
  secondaryButtonClassName,
} from "@/features/staff/reports/shared";
import {
  getTeacherMe,
  getTeacherSubjectAssignments,
} from "@/services/staff.service";
import {
  getTeacherRaporOptions,
  getTeacherRaporSubjectRecap,
} from "@/services/reports.service";
import { exportStyledExcelReport } from "@/lib/reports/excel-report-kit";
import type {
  RaporSubjectRecap,
  RaporSubjectSession,
  RaporSubjectSessionStudent,
  RaporSubjectStudent,
} from "@/types/reports";
import type { StaffSubjectAssignment } from "@/types/staff";
import {
  ArrowUpRight,
  ChevronDown,
  FileSpreadsheet,
  RefreshCw,
} from "lucide-react";
import { AppLink } from "@/components/router/app-link";
import { RadixSelectField } from "@/components/ui/radix-select";

type Semester = 1 | 2;
const EMPTY_ASSIGNMENTS: StaffSubjectAssignment[] = [];

export function RaporMapelPage() {
  const [assignmentId, setAssignmentId] = useState("");
  const [semester, setSemester] = useState<Semester>(semesterForToday());
  const [classId, setClassId] = useState("");
  const [asOfDate, setAsOfDate] = useState("");
  const teacherQuery = useQuery({
    queryKey: ["teacher-me"],
    queryFn: getTeacherMe,
    staleTime: 60_000,
  });
  const optionsQuery = useQuery({
    queryKey: ["teacher-rapor-options"],
    queryFn: getTeacherRaporOptions,
    staleTime: 5 * 60_000,
    retry: false,
  });
  const assignmentsQuery = useQuery({
    queryKey: ["teacher-subject-assignments"],
    queryFn: getTeacherSubjectAssignments,
    enabled: teacherQuery.data?.has_subject_assignments === true,
    staleTime: 60_000,
  });
  const assignments = assignmentsQuery.data ?? EMPTY_ASSIGNMENTS;

  useEffect(() => {
    if (assignmentId || assignments.length === 0 || optionsQuery.isLoading) return;
    const today = getJakartaToday();
    const matchingYear = assignments.find((item) => {
      const year = optionsQuery.data?.subject_assignments.find(
        (option) => option.assignment_id === item.id,
      );
      return Boolean(
        year &&
          today >= `${year.start_year}-07-01` &&
          today <= `${year.end_year}-06-30`,
      );
    });
    const preferred =
      matchingYear ??
      assignments.find((item) => item.is_active) ??
      assignments[0];
    setAssignmentId(preferred.id);
  }, [assignmentId, assignments, optionsQuery.data, optionsQuery.isLoading]);

  const assignment = assignments.find((item) => item.id === assignmentId);
  const classes = useMemo(() => {
    const byId = new Map<string, { id: string; name: string }>();
    for (const item of assignment?.classes ?? [])
      byId.set(item.id, { id: item.id, name: item.name });
    for (const schedule of assignment?.schedules ?? [])
      byId.set(schedule.class_id, {
        id: schedule.class_id,
        name: schedule.class_name,
      });
    return [...byId.values()].sort((a, b) =>
      a.name.localeCompare(b.name, "id"),
    );
  }, [assignment]);

  const recapQuery = useQuery({
    queryKey: [
      "teacher-rapor-mapel",
      assignmentId,
      semester,
      classId,
      asOfDate,
    ],
    queryFn: () =>
      getTeacherRaporSubjectRecap({
        assignment_id: assignmentId,
        semester,
        class_id: classId || undefined,
        as_of_date: asOfDate || undefined,
      }),
    enabled: Boolean(assignmentId && assignment),
    staleTime: 30_000,
  });

  const hasMapel = teacherQuery.data?.has_subject_assignments ?? false;
  const hasKelas =
    optionsQuery.data !== undefined
      ? optionsQuery.data.homeroom_scopes.length > 0
      : (teacherQuery.data?.is_homeroom_teacher ?? false);
  const recap = recapQuery.data;
  const assignmentYear = optionsQuery.data?.subject_assignments.find(
    (option) => option.assignment_id === assignmentId,
  );
  const assignmentBounds = assignmentYear
    ? semesterBounds(assignmentYear.start_year, assignmentYear.end_year, semester)
    : undefined;
  const studentsByID = useMemo(
    () => new Map((recap?.students ?? []).map((row) => [row.student_id, row])),
    [recap?.students],
  );
  const maxDate = recap
    ? reportCutoffMax(recap.period)
    : reportCutoffMax({ period_end: assignmentBounds?.end ?? getJakartaToday() });
  const minDate = recap?.period.period_start ?? assignmentBounds?.start;
  const defaultSemesterLabel = assignment && assignmentBounds
    ? `Semester ${semester} · ${assignmentBounds.start} – ${assignmentBounds.end}`
    : `Semester ${semester}`;

  async function exportReport() {
    if (!recap) return;
    const sessionRows = flattenSessionRows(recap.sessions, studentsByID);
    await exportStyledExcelReport({
      filename: `rapor-mapel-${slug(recap.assignment.subject_name)}-${recap.period.school_year_name.replaceAll("/", "-")}-semester-${semester}`,
      title: "Rekap Kehadiran Rapor Mapel",
      subtitle: `${recap.assignment.subject_name} · ${recap.period.school_year_name} · Semester ${semester}`,
      metadata: [
        {
          label: "Periode",
          value: `${recap.period.period_start} s.d. ${recap.period.date_to}`,
        },
        {
          label: "Rekap dibuat",
          value: new Date().toLocaleString("id-ID", {
            timeZone: "Asia/Jakarta",
          }),
        },
        {
          label: "Status periode",
          value: recap.period.is_provisional ? "Sementara" : "Semester selesai",
        },
      ],
      metrics: [
        {
          label: "Pertemuan dihitung",
          value: recap.counted_sessions,
          tone: "emerald",
        },
        { label: "Perlu dicek", value: recap.pending_sessions, tone: "amber" },
        {
          label: "Sesi dibatalkan",
          value: recap.cancelled_sessions,
          tone: "slate",
        },
      ],
      columns: studentSummaryColumns,
      rows: recap.students,
      dataSheetName: "Ringkasan Siswa",
      includeStatisticsSheet: false,
      dataNote:
        "Satu hitungan untuk setiap pertemuan mapel. Status yang belum tervalidasi tetap masuk Perlu Dicek.",
      additionalSheets: [
        {
          name: "Rincian Pertemuan",
          rows: sessionRows,
          columns: sessionDetailColumns,
          showColumnFilters: true,
        },
      ],
    });
  }

  return (
    <WalasShell>
      {() => (
        <div className="space-y-5">
          <RaporHeader
            title="Rapor Mapel"
            description="Hitung kehadiran per sesi mapel yang tervalidasi. Sesi kosong atau belum tervalidasi ditandai Perlu Dicek."
            hasMapel={hasMapel}
            hasKelas={hasKelas}
            active="mapel"
          >
            {recap && (
              <button
                type="button"
                className={secondaryButtonClassName}
                onClick={() => void exportReport()}
                disabled={
                  recapQuery.isFetching ||
                  !recap.period.is_available ||
                  (recap.students.length === 0 && recap.sessions.length === 0)
                }
              >
                <FileSpreadsheet className="size-4" /> Ekspor Excel
              </button>
            )}
          </RaporHeader>

          <section className="rounded-[28px] border border-white/75 bg-white/85 p-5 shadow-[0_18px_46px_rgba(20,83,65,0.07)] dark:border-slate-800 dark:bg-slate-900/75 md:p-6">
            <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-slate-950 dark:text-white">
                  Filter rekap
                </h2>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                  Penugasan dan rombel dibatasi pada data yang ditugaskan ke
                  akunmu.
                </p>
              </div>
              {recapQuery.isFetching && (
                <span
                  className="inline-flex items-center gap-2 text-xs font-medium text-slate-500"
                  role="status"
                >
                  <RefreshCw className="size-3.5 animate-spin" /> Memperbarui
                </span>
              )}
            </div>
            {teacherQuery.isError && (
              <ErrorPanel message={teacherQuery.error.message} />
            )}
            {assignmentsQuery.isError && (
              <ErrorPanel message={assignmentsQuery.error.message} />
            )}
            {recapQuery.isError && (
              <ErrorPanel message={recapQuery.error.message} />
            )}
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <RaporFilterField id="rapor-mapel-assignment" label="Penugasan mapel">
                <RadixSelectField
                  id="rapor-mapel-assignment"
                  value={assignmentId}
                  onValueChange={(value) => {
                    setAssignmentId(value);
                    setClassId("");
                    setAsOfDate("");
                  }}
                  disabled={!assignments.length}
                  placeholder="Pilih penugasan"
                  options={assignments.map((item) => ({
                    value: item.id,
                    label: `${item.subject_name} · ${item.school_year_name}`,
                  }))}
                />
              </RaporFilterField>
              <RaporFilterField id="rapor-mapel-semester" label="Semester">
                <RadixSelectField
                  id="rapor-mapel-semester"
                  value={String(semester)}
                  onValueChange={(value) => {
                    setSemester(Number(value) as Semester);
                    setAsOfDate("");
                  }}
                  placeholder="Pilih semester"
                  options={[
                    { value: "1", label: "Semester 1" },
                    { value: "2", label: "Semester 2" },
                  ]}
                />
              </RaporFilterField>
              <RaporFilterField id="rapor-mapel-class" label="Rombel">
                <RadixSelectField
                  id="rapor-mapel-class"
                  value={classId}
                  onValueChange={setClassId}
                  disabled={!classes.length}
                  placeholder="Semua rombel"
                  options={classes.map((item) => ({
                    value: item.id,
                    label: item.name,
                  }))}
                />
              </RaporFilterField>
              <RaporDateField
                id="rapor-mapel-as-of"
                label="Rekap sampai tanggal"
                min={minDate}
                max={maxDate}
                value={asOfDate || recap?.period.as_of_date || ""}
                onChange={setAsOfDate}
              />
            </div>
            {assignment && (
              <p className="mt-3 text-xs leading-5 text-slate-500 dark:text-slate-400">
                {defaultSemesterLabel}. Tanggal acuan tidak bisa melewati
                kemarin WIB.
              </p>
            )}
          </section>

          {teacherQuery.isLoading || assignmentsQuery.isLoading || optionsQuery.isLoading ? (
            <div
              className="h-52 animate-pulse rounded-[28px] bg-white/70 dark:bg-slate-900/70"
              role="status"
              aria-label="Memuat rekap mapel"
            />
          ) : !hasMapel ? (
            <EmptyPanel title="Rapor Mapel tidak tersedia">
              Akun ini tidak memiliki penugasan mapel.
            </EmptyPanel>
          ) : assignments.length === 0 ? (
            <EmptyPanel title="Belum ada penugasan mapel">
              Tidak ada penugasan mapel pada akun ini.
            </EmptyPanel>
          ) : recapQuery.isLoading && !recap ? (
            <div
              className="h-52 animate-pulse rounded-[28px] bg-white/70 dark:bg-slate-900/70"
              role="status"
              aria-label="Memuat rincian sesi"
            />
          ) : recap ? (
            <RaporSubjectResults recap={recap} />
          ) : null}
        </div>
      )}
    </WalasShell>
  );
}

function RaporSubjectResults({ recap }: { recap: RaporSubjectRecap }) {
  if (!recap.period.is_available)
    return (
      <section className="rounded-[28px] border border-white/75 bg-white/85 p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900/75">
        <PeriodLabel period={recap.period} />
      </section>
    );
  if (!recap.has_schedule_data && recap.sessions.length === 0)
    return (
      <EmptyPanel title="Jadwal mapel belum tercatat">
        Penugasan ini belum memiliki jadwal sesi yang bisa dipakai sebagai
        penyebut rekap. Periksa penjadwalan mapel terlebih dahulu.
      </EmptyPanel>
    );
  if (recap.sessions.length === 0 && recap.students.length === 0)
    return (
      <EmptyPanel title="Belum ada catatan sesi">
        Jadwal tersedia, tetapi belum ada pertemuan pada periode dan tanggal
        acuan yang dipilih.
      </EmptyPanel>
    );

  const studentName = new Map(
    recap.students.map((student) => [student.student_id, student.student_name]),
  );
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PeriodLabel period={recap.period} />
      </div>
      {recap.roster_history_incomplete && (
        <p
          role="status"
          className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-100"
        >
          Sebagian riwayat rombel tidak cukup untuk memastikan semua anggota
          pada periode lama. Status tersebut tidak dipastikan sebagai Alfa.
        </p>
      )}
      {recap.schedule_history_incomplete && (
        <p
          role="status"
          className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-100"
        >
          Sebagian jadwal tidak memiliki tanggal mulai yang bisa membuktikan
          kapan jadwal itu berlaku. Sesi kosong dari jadwal tersebut tidak
          dibuat; rekap historis dapat belum lengkap.
        </p>
      )}
      <div className="grid gap-3 sm:grid-cols-3">
        <Metric
          label="Pertemuan dihitung"
          value={recap.counted_sessions}
          note="Tervalidasi atau dikoreksi"
        />
        <Metric
          label="Perlu Dicek"
          value={recap.pending_sessions}
          note="Belum divalidasi atau bukti kurang"
        />
        <Metric
          label="Sesi dibatalkan"
          value={recap.cancelled_sessions}
          note="Tidak masuk penyebut"
        />
      </div>
      <RaporCountsSummary counts={recap.counts} />
      <section className="rounded-[28px] border border-white/75 bg-white/85 p-5 shadow-[0_18px_46px_rgba(20,83,65,0.07)] dark:border-slate-800 dark:bg-slate-900/75">
        <div className="mb-4">
          <h2 className="text-lg font-bold text-slate-950 dark:text-white">
            Ringkasan per siswa
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            Satu pertemuan pada tanggal yang sama tetap dihitung terpisah.
          </p>
        </div>
        <div className="overflow-x-auto rounded-2xl border border-slate-100 dark:border-slate-800">
          <table className="min-w-[760px] w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500 dark:bg-slate-800/80 dark:text-slate-300">
              <tr>
                <th className="px-4 py-3">Siswa</th>
                <th className="px-4 py-3">Rombel</th>
                <th className="px-3 py-3">Hadir</th>
                <th className="px-3 py-3">Izin</th>
                <th className="px-3 py-3">Sakit</th>
                <th className="px-3 py-3">Alfa</th>
                <th className="px-3 py-3">Perlu Dicek</th>
                <th className="px-3 py-3">Sesi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {recap.students.map((student) => (
                <tr key={`${student.class_id}:${student.student_id}`}>
                  <td className="px-4 py-3 font-semibold text-slate-900 dark:text-white">
                    {student.student_name}
                    {!student.history_verified && (
                      <span className="mt-1 block text-xs font-normal text-amber-700 dark:text-amber-300">
                        Riwayat rombel belum lengkap
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                    {student.class_name}
                  </td>
                  <td className="px-3 py-3">{student.counts.hadir}</td>
                  <td className="px-3 py-3">{student.counts.izin}</td>
                  <td className="px-3 py-3">{student.counts.sakit}</td>
                  <td className="px-3 py-3">{student.counts.alfa}</td>
                  <td className="px-3 py-3 font-semibold text-amber-700 dark:text-amber-300">
                    {student.counts.perlu_dicek}
                  </td>
                  <td className="px-3 py-3">{student.expected_sessions}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <section className="rounded-[28px] border border-white/75 bg-white/85 p-5 shadow-[0_18px_46px_rgba(20,83,65,0.07)] dark:border-slate-800 dark:bg-slate-900/75">
        <div className="mb-4">
          <h2 className="text-lg font-bold text-slate-950 dark:text-white">
            Rincian pertemuan
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            Status sumber dan tautan sesi yang sudah tercatat ditampilkan per
            pertemuan.
          </p>
        </div>
        <div className="space-y-3">
          {recap.sessions.map((session, index) => {
            const sessionCounts = countSessionStatuses(session.students);
            return (
              <details
                key={`${session.session_id ?? session.schedule_id}:${session.date}:${index}`}
                className="group/session rounded-2xl border border-slate-200 bg-white p-4 open:border-emerald-200 dark:border-slate-700 dark:bg-slate-950/40 dark:open:border-emerald-900"
              >
                <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-3 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-emerald-500/20">
                  <span>
                    <span className="block font-semibold text-slate-900 dark:text-white">
                      {formatRaporDate(session.date)} · {session.class_name}
                    </span>
                    <span className="mt-1 block text-xs text-slate-500 dark:text-slate-400">
                      {session.start_time}–{session.end_time} ·{" "}
                      {reportStatusLabel(session.status)}
                      {!session.is_recorded
                        ? " · jadwal tanpa catatan sesi"
                        : ""}
                    </span>
                  </span>
                  <span className="flex flex-wrap items-center gap-2 text-xs">
                    <SessionCount value={sessionCounts.hadir} label="H" />
                    <SessionCount value={sessionCounts.izin} label="I" />
                    <SessionCount value={sessionCounts.sakit} label="S" />
                    <SessionCount value={sessionCounts.alfa} label="A" />
                    <span className="rounded-full bg-amber-100 px-2.5 py-1 font-semibold text-amber-900 dark:bg-amber-950 dark:text-amber-200">
                      Cek {sessionCounts.perlu_dicek}
                    </span>
                  </span>
                  <span className={raporDisclosureControlClassName} aria-hidden="true">
                    <ChevronDown
                      className="size-4 transition-transform duration-200 group-open/session:rotate-180"
                      aria-hidden="true"
                    />
                  </span>
                </summary>
                {session.cancelled ? (
                  <p className="mt-3 text-sm text-slate-500">
                    Sesi dibatalkan dan tidak masuk hitungan.
                  </p>
                ) : (
                  <div className="mt-4 border-t border-slate-100 pt-3 dark:border-slate-800">
                    {session.students.length ? (
                      <div className="overflow-x-auto">
                        <table className="w-full min-w-[520px] text-left text-sm">
                          <thead className="text-xs text-slate-500">
                            <tr>
                              <th className="py-2 pr-3">Siswa</th>
                              <th className="py-2 pr-3">Status</th>
                              <th className="py-2 pr-3">Sumber</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                            {session.students.map((row) => (
                              <tr key={row.student_id}>
                                <td className="py-2 pr-3">
                                  {studentName.get(row.student_id) ??
                                    "Siswa dengan riwayat rombel belum lengkap"}
                                </td>
                                <td className="py-2 pr-3">
                                  <StatusPill status={row.status} />
                                </td>
                                <td className="py-2 pr-3 text-slate-600 dark:text-slate-300">
                                  {reportStatusLabel(row.source)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <p className="text-sm text-amber-800 dark:text-amber-200">
                        Tidak ada daftar siswa dengan riwayat keanggotaan yang
                        terverifikasi untuk sesi ini.
                      </p>
                    )}
                    {session.is_recorded && session.session_id && (
                      <AppLink
                        href={`/dashboard/teacher/subject/session?session_id=${encodeURIComponent(session.session_id)}`}
                        className="mt-3 inline-flex min-h-10 items-center gap-2 rounded-full bg-emerald-50 px-4 py-2 text-sm font-semibold text-emerald-900 hover:bg-emerald-100 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-emerald-500/20 dark:bg-emerald-950/70 dark:text-emerald-100"
                      >
                        <ArrowUpRight className="size-4" /> Buka sesi untuk
                        tinjauan
                      </AppLink>
                    )}
                  </div>
                )}
              </details>
            );
          })}
        </div>
      </section>
    </div>
  );
}

function Metric({
  label,
  value,
  note,
}: {
  label: string;
  value: number;
  note: string;
}) {
  return (
    <div className="rounded-[22px] border border-slate-100 bg-white/90 p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900/80">
      <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
        {label}
      </p>
      <p className="mt-1 text-2xl font-bold text-slate-950 dark:text-white">
        {value}
      </p>
      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{note}</p>
    </div>
  );
}

function SessionCount({ value, label }: { value: number; label: string }) {
  return (
    <span className="rounded-full bg-slate-100 px-2.5 py-1 font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
      {label} {value}
    </span>
  );
}

function StatusPill({ status }: { status: string }) {
  const tone =
    status === "hadir"
      ? "bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200"
      : status === "alfa"
        ? "bg-rose-100 text-rose-900 dark:bg-rose-950 dark:text-rose-200"
        : status === "perlu_dicek"
          ? "bg-amber-100 text-amber-950 dark:bg-amber-950 dark:text-amber-200"
          : "bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-200";
  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${tone}`}
    >
      {reportStatusLabel(status)}
    </span>
  );
}

function countSessionStatuses(rows: RaporSubjectSessionStudent[]) {
  return rows.reduce(
    (counts, row) => {
      if (row.status === "hadir") counts.hadir++;
      else if (row.status === "izin") counts.izin++;
      else if (row.status === "sakit") counts.sakit++;
      else if (row.status === "alfa") counts.alfa++;
      else counts.perlu_dicek++;
      return counts;
    },
    { hadir: 0, izin: 0, sakit: 0, alfa: 0, perlu_dicek: 0 },
  );
}

const studentSummaryColumns = [
  {
    header: "Siswa",
    value: (row: RaporSubjectStudent) => row.student_name,
    width: 28,
  },
  {
    header: "Rombel",
    value: (row: RaporSubjectStudent) => row.class_name,
    width: 22,
  },
  {
    header: "Hadir",
    value: (row: RaporSubjectStudent) => row.counts.hadir,
    kind: "number" as const,
  },
  {
    header: "Izin",
    value: (row: RaporSubjectStudent) => row.counts.izin,
    kind: "number" as const,
  },
  {
    header: "Sakit",
    value: (row: RaporSubjectStudent) => row.counts.sakit,
    kind: "number" as const,
  },
  {
    header: "Alfa",
    value: (row: RaporSubjectStudent) => row.counts.alfa,
    kind: "number" as const,
  },
  {
    header: "Perlu Dicek",
    value: (row: RaporSubjectStudent) => row.counts.perlu_dicek,
    kind: "number" as const,
  },
  {
    header: "Sesi Terdata",
    value: (row: RaporSubjectStudent) => row.expected_sessions,
    kind: "number" as const,
  },
];

type SessionExportRow = {
  date: string;
  session: string;
  className: string;
  student: string;
  status: string;
  source: string;
  sessionState: string;
};
const sessionDetailColumns = [
  { header: "Tanggal", value: (row: SessionExportRow) => row.date, width: 14 },
  { header: "Sesi", value: (row: SessionExportRow) => row.session, width: 18 },
  {
    header: "Rombel",
    value: (row: SessionExportRow) => row.className,
    width: 22,
  },
  { header: "Siswa", value: (row: SessionExportRow) => row.student, width: 28 },
  {
    header: "Status",
    value: (row: SessionExportRow) => reportStatusLabel(row.status),
    width: 24,
  },
  {
    header: "Sumber",
    value: (row: SessionExportRow) => reportStatusLabel(row.source),
    width: 30,
  },
  {
    header: "Status sesi",
    value: (row: SessionExportRow) => reportStatusLabel(row.sessionState),
    width: 24,
  },
];

function flattenSessionRows(
  sessions: RaporSubjectSession[],
  students: Map<string, RaporSubjectStudent>,
): SessionExportRow[] {
  return sessions.flatMap((session) =>
    session.students.map((row) => ({
      date: session.date,
      session: `${session.start_time}–${session.end_time}`,
      className: session.class_name,
      student:
        students.get(row.student_id)?.student_name ??
        "Riwayat rombel belum lengkap",
      status: row.status,
      source: row.source,
      sessionState: session.status,
    })),
  );
}

function slug(value: string) {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}
