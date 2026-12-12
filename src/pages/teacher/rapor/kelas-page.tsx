"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { WalasShell } from "@/features/staff/components/homeroom-shell";
import {
  EmptyPanel,
  ErrorPanel,
  formatRaporDate,
  formatRaporDateTime,
  getJakartaToday,
  PeriodLabel,
  raporDisclosureControlClassName,
  RaporCountsSummary,
  RaporDateField,
  RaporFilterField,
  RaporHeader,
  reportCutoffMax,
  reportStatusLabel,
  secondaryButtonClassName,
  semesterForToday,
  semesterBounds,
} from "@/features/staff/rapor/shared";
import {
  createTeacherRaporClassCorrections,
  getTeacherRaporHomeroom,
  getTeacherRaporOptions,
} from "@/services/rapor.service";
import { getTeacherMe } from "@/services/staff.service";
import { exportStyledExcelReport } from "@/lib/reports/excel-report-kit";
import {
  PremiumModal,
  premiumModalSubmitButtonClassName,
} from "@/components/modals/premium-modal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type {
  RaporClassCorrectionPayload,
  RaporClassCorrectionHistory,
  RaporClassDay,
  RaporClassPreview,
  RaporClassStudent,
  RaporHomeroomScope,
  RaporPeriod,
} from "@/types/rapor";
import {
  AlertTriangle,
  ChevronDown,
  ClipboardCheck,
  FileSpreadsheet,
  FilePenLine,
  History,
  RefreshCw,
  Save,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { Link } from "react-router-dom";
import { RadixSelectField } from "@/components/ui/radix-select";

type Semester = 1 | 2;
type CorrectionStatus = "hadir" | "izin" | "sakit" | "alfa";
type DraftCorrection = { date: string; status: CorrectionStatus | "" };
type RetryRequest = { signature: string; requestId: string };
const EMPTY_SCOPES: RaporHomeroomScope[] = [];

const STATUS_OPTIONS: Array<{ value: CorrectionStatus; label: string }> = [
  { value: "hadir", label: "Hadir" },
  { value: "izin", label: "Izin" },
  { value: "sakit", label: "Sakit" },
  { value: "alfa", label: "Alfa" },
];

export function RaporKelasPage() {
  const [schoolYearId, setSchoolYearId] = useState("");
  const [classId, setClassId] = useState("");
  const [semester, setSemester] = useState<Semester>(semesterForToday());
  const [asOfDate, setAsOfDate] = useState("");
  const [correctionStudent, setCorrectionStudent] =
    useState<RaporClassStudent | null>(null);
  const [correctionLockedDate, setCorrectionLockedDate] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<DraftCorrection[]>([]);
  const [correctionReason, setCorrectionReason] = useState("");
  const [correctionTargetStatus, setCorrectionTargetStatus] =
    useState<CorrectionStatus>("hadir");
  const [correctionTargetCount, setCorrectionTargetCount] = useState(1);
  const retryRequest = useRef<RetryRequest | null>(null);
  const queryClient = useQueryClient();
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
  const hasKelas =
    optionsQuery.data !== undefined
      ? optionsQuery.data.homeroom_scopes.length > 0
      : (teacherQuery.data?.is_homeroom_teacher ?? false);
  const scopesQuery = useQuery({
    queryKey: ["teacher-rapor-kelas-scopes"],
    queryFn: () => getTeacherRaporHomeroom(),
    enabled: hasKelas && optionsQuery.isError,
    staleTime: 60_000,
  });
  const scopes =
    optionsQuery.data?.homeroom_scopes ??
    scopesQuery.data?.scopes ??
    EMPTY_SCOPES;
  const yearOptions = useMemo(() => {
    const years = new Map<
      string,
      Pick<
        RaporHomeroomScope,
        "school_year_id" | "school_year_name" | "start_year" | "end_year"
      >
    >();
    for (const scope of scopes) years.set(scope.school_year_id, scope);
    return [...years.values()].sort((a, b) => b.start_year - a.start_year);
  }, [scopes]);
  const classOptions = useMemo(
    () => scopes.filter((scope) => scope.school_year_id === schoolYearId),
    [scopes, schoolYearId],
  );

  useEffect(() => {
    if (!schoolYearId && yearOptions.length) {
      const active = yearOptions.find((year) =>
        scopes.some(
          (scope) =>
            scope.school_year_id === year.school_year_id && scope.is_active,
        ),
      );
      setSchoolYearId(active?.school_year_id ?? yearOptions[0].school_year_id);
    }
  }, [schoolYearId, scopes, yearOptions]);

  useEffect(() => {
    if (!classId && classOptions.length) {
      const active = classOptions.find((scope) => scope.is_active);
      setClassId(active?.class_id ?? classOptions[0].class_id);
    }
    if (classId && !classOptions.some((scope) => scope.class_id === classId)) {
      setClassId(
        classOptions.find((scope) => scope.is_active)?.class_id ??
          classOptions[0]?.class_id ??
          "",
      );
    }
  }, [classId, classOptions]);

  const previewQuery = useQuery({
    queryKey: [
      "teacher-rapor-kelas",
      classId,
      schoolYearId,
      semester,
      asOfDate,
    ],
    queryFn: () =>
      getTeacherRaporHomeroom({
        class_id: classId,
        school_year_id: schoolYearId,
        semester,
        as_of_date: asOfDate || undefined,
      }),
    enabled: hasKelas && Boolean(classId && schoolYearId),
    staleTime: 30_000,
  });

  const scope = classOptions.find((item) => item.class_id === classId);
  const preview = previewQuery.data?.preview;
  const classPeriodBounds = scope
    ? semesterBounds(scope.start_year, scope.end_year, semester)
    : undefined;
  const maxDate = preview
    ? reportCutoffMax(preview.period)
    : reportCutoffMax({
        period_end: classPeriodBounds?.end ?? getJakartaToday(),
      });
  const minDate = preview?.period.period_start ?? classPeriodBounds?.start;
  const correctionMutation = useMutation({
    mutationFn: (payload: RaporClassCorrectionPayload) =>
      createTeacherRaporClassCorrections(payload),
    onSuccess: async () => {
      retryRequest.current = null;
      setCorrectionStudent(null);
      setCorrectionLockedDate(null);
      setDrafts([]);
      setCorrectionReason("");
      toast.success(
        "Koreksi absen pagi tersimpan. Histori dan rekap harian memakai status efektif; catatan asli tetap utuh.",
      );
      await queryClient.invalidateQueries({
        queryKey: ["teacher-rapor-kelas"],
      });
    },
  });

  async function exportReport() {
    if (!preview) return;
    await exportStyledExcelReport({
      filename: `rapor-kelas-${slug(preview.scope.class_name)}-${preview.period.school_year_name.replaceAll("/", "-")}-semester-${semester}`,
      title: "Rekap Kehadiran Rapor Kelas",
      subtitle: `${preview.scope.class_name} · ${preview.period.school_year_name} · Semester ${semester}`,
      metadata: [
        {
          label: "Periode",
          value: `${preview.period.period_start} s.d. ${preview.period.date_to}`,
        },
        {
          label: "Rekap dibuat",
          value: new Date().toLocaleString("id-ID", {
            timeZone: "Asia/Jakarta",
          }),
        },
        {
          label: "Status periode",
          value: preview.period.is_provisional
            ? "Sementara"
            : "Semester selesai",
        },
      ],
      metrics: [
        { label: "Hadir", value: preview.counts.hadir, tone: "emerald" },
        { label: "Izin", value: preview.counts.izin, tone: "sky" },
        { label: "Sakit", value: preview.counts.sakit, tone: "violet" },
        { label: "Alfa", value: preview.counts.alfa, tone: "rose" },
        {
          label: "Perlu Dicek",
          value: preview.counts.perlu_dicek,
          tone: "amber",
        },
      ],
      columns: classSummaryColumns,
      rows: preview.students,
      dataSheetName: "Ringkasan Siswa",
      includeStatisticsSheet: false,
      dataNote:
        "Satuan rekap adalah hari sekolah. Alasan dan rujukan koreksi khusus Rapor tidak disertakan dalam berkas ini.",
    });
  }

  function startCorrection(student: RaporClassStudent, firstDate?: string) {
    const candidates = student.days.filter((day) => day.can_correct);
    if (firstDate && !candidates.some((day) => day.date === firstDate)) return;
    setCorrectionStudent(student);
    setCorrectionLockedDate(firstDate ?? null);
    setDrafts(firstDate ? [{ date: firstDate, status: "" }] : []);
    setCorrectionReason("");
    setCorrectionTargetStatus("hadir");
    setCorrectionTargetCount(1);
    correctionMutation.reset();
  }

  function submitCorrections(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (
      !correctionStudent ||
      !scope ||
      !correctionReason.trim() ||
      drafts.length === 0 ||
      drafts.some((draft) => !draft.date || !draft.status)
    )
      return;
    const corrections = drafts.map((draft) => ({
      attendance_date: draft.date,
      status: draft.status as CorrectionStatus,
      reason: correctionReason.trim(),
    }));
    const body = {
      homeroom_assignment_id: scope.assignment_id,
      student_id: correctionStudent.student_id,
      semester,
      corrections,
    };
    const signature = JSON.stringify(body);
    if (!retryRequest.current || retryRequest.current.signature !== signature) {
      retryRequest.current = { signature, requestId: crypto.randomUUID() };
    }
    correctionMutation.mutate({
      request_id: retryRequest.current.requestId,
      ...body,
    });
  }

  return (
    <WalasShell>
      {() => (
        <div className="space-y-5">
          <RaporHeader
            title="Rapor Kelas"
            description="Rekap satu hitungan per siswa per hari sekolah. Koreksi status absen pagi tercatat di histori dan rekap harian tanpa mengubah catatan asli."
            hasKelas={hasKelas}
            active="kelas"
          >
            <Link
              to={`/dashboard/teacher/homeroom/submissions?tab=koreksi-absensi&class_id=${encodeURIComponent(classId)}&school_year_id=${encodeURIComponent(schoolYearId)}&semester=${semester}`}
              className={secondaryButtonClassName}
            >
              <ClipboardCheck className="size-4" aria-hidden="true" />
              Pengajuan Koreksi
            </Link>
            {preview && (
              <button
                type="button"
                className={secondaryButtonClassName}
                onClick={() => void exportReport()}
                disabled={
                  previewQuery.isFetching ||
                  !preview.period.is_available ||
                  preview.students.length === 0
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
                  Filter periode
                </h2>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                  Pilihan mengikuti penugasan wali kelas yang tersimpan pada
                  akunmu.
                </p>
              </div>
              {previewQuery.isFetching && (
                <span
                  className="inline-flex items-center gap-2 text-xs text-slate-500"
                  role="status"
                >
                  <RefreshCw className="size-3.5 animate-spin" /> Memperbarui
                </span>
              )}
            </div>
            {teacherQuery.isError && (
              <ErrorPanel message={teacherQuery.error.message} />
            )}
            {scopesQuery.isError && (
              <ErrorPanel message={scopesQuery.error.message} />
            )}
            {previewQuery.isError && (
              <ErrorPanel message={previewQuery.error.message} />
            )}
            <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
              <RaporFilterField id="rapor-school-year" label="Tahun ajaran">
                <RadixSelectField
                  id="rapor-school-year"
                  value={schoolYearId}
                  onValueChange={(value) => {
                    setSchoolYearId(value);
                    setClassId("");
                    setAsOfDate("");
                  }}
                  disabled={!yearOptions.length}
                  placeholder="Pilih tahun ajaran"
                  options={yearOptions.map((year) => ({
                    value: year.school_year_id,
                    label: year.school_year_name,
                  }))}
                />
              </RaporFilterField>
              <RaporFilterField id="rapor-class" label="Rombel wali">
                <RadixSelectField
                  id="rapor-class"
                  value={classId}
                  onValueChange={(value) => {
                    setClassId(value);
                    setAsOfDate("");
                  }}
                  disabled={!classOptions.length}
                  placeholder="Pilih rombel"
                  options={classOptions.map((item) => ({
                    value: item.class_id,
                    label: item.class_name,
                  }))}
                />
              </RaporFilterField>
              <RaporFilterField id="rapor-semester" label="Semester">
                <RadixSelectField
                  id="rapor-semester"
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
              <RaporDateField
                id="rapor-kelas-as-of"
                label="Rekap tanggal"
                min={minDate}
                max={maxDate}
                value={asOfDate || preview?.period.as_of_date || ""}
                onChange={setAsOfDate}
                disabled={!preview?.period.is_available}
              />
            </div>
          </section>

          {teacherQuery.isLoading || optionsQuery.isLoading || scopesQuery.isLoading ? (
            <div
              className="h-44 animate-pulse rounded-[28px] bg-white/70 dark:bg-slate-900/70"
              role="status"
              aria-label="Memuat kelas wali"
            />
          ) : !hasKelas ? (
            <EmptyPanel title="Rapor Kelas tidak tersedia">
              Akun ini tidak memiliki penugasan wali kelas.
            </EmptyPanel>
          ) : scopes.length === 0 ? (
            <EmptyPanel title="Belum ada penugasan wali kelas">
              Belum ada assignment wali kelas yang tersimpan untuk akun ini.
            </EmptyPanel>
          ) : previewQuery.isLoading && !preview ? (
            <div
              className="h-52 animate-pulse rounded-[28px] bg-white/70 dark:bg-slate-900/70"
              role="status"
              aria-label="Memuat rekap kehadiran"
            />
          ) : preview ? (
            <RaporClassResults
              key={`${preview.scope.class_id}:${preview.period.school_year_id}:${preview.period.semester}:${preview.period.as_of_date}`}
              preview={preview}
              onCorrect={startCorrection}
            />
          ) : null}

          {correctionStudent && scope && preview?.period && (
            <CorrectionDialog
              student={correctionStudent}
              scope={scope}
              period={preview.period}
              semester={semester}
              lockedDate={correctionLockedDate}
              drafts={drafts}
              setDrafts={setDrafts}
              reason={correctionReason}
              setReason={setCorrectionReason}
              targetStatus={correctionTargetStatus}
              setTargetStatus={setCorrectionTargetStatus}
              targetCount={correctionTargetCount}
              setTargetCount={setCorrectionTargetCount}
              pending={correctionMutation.isPending}
              error={correctionMutation.error?.message}
              onClose={() => {
                if (!correctionMutation.isPending) {
                  setCorrectionStudent(null);
                  setCorrectionLockedDate(null);
                  setCorrectionReason("");
                }
              }}
              onSubmit={submitCorrections}
            />
          )}
        </div>
      )}
    </WalasShell>
  );
}

function RaporClassResults({
  preview,
  onCorrect,
}: {
  preview: RaporClassPreview;
  onCorrect: (student: RaporClassStudent, date?: string) => void;
}) {
  const [expandedStudentId, setExpandedStudentId] = useState<string | null>(null);

  if (!preview.period.is_available)
    return (
      <section className="rounded-[28px] border border-white/75 bg-white/85 p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900/75">
        <PeriodLabel period={preview.period} />
      </section>
    );
  if (preview.students.length === 0)
    return (
      <EmptyPanel title="Belum ada roster yang bisa direkap">
        Tidak ditemukan membership siswa yang dapat diverifikasi untuk rombel
        ini. Data lama yang tidak lengkap tidak diisi dari roster sekarang.
      </EmptyPanel>
    );
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PeriodLabel period={preview.period} />
      </div>
      {preview.roster_history_incomplete && (
        <div
          role="status"
          className="flex gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-100"
        >
          <AlertTriangle className="mt-0.5 size-4 shrink-0" />
          <p>
            Sebagian riwayat kelas belum lengkap, sehingga beberapa catatan
            kehadiran belum masuk ke rekap.
          </p>
        </div>
      )}
      <RaporCountsSummary counts={preview.counts} />
      <section className="rounded-[28px] border border-white/75 bg-white/85 p-4 shadow-[0_18px_46px_rgba(20,83,65,0.07)] dark:border-slate-800 dark:bg-slate-900/75 sm:p-5">
        <div className="mb-4">
          <h2 className="text-lg font-bold text-slate-950 dark:text-white">
            Ringkasan per siswa
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            Buka rincian tanggal atau mulai koreksi langsung dari baris siswa.
          </p>
        </div>
        <div className="space-y-3">
          {preview.students.map((student, index) => (
            <StudentRaporWorkspace
              key={student.student_id}
              student={student}
              expanded={expandedStudentId === student.student_id}
              onToggle={() =>
                setExpandedStudentId((current) =>
                  current === student.student_id ? null : student.student_id,
                )
              }
              onCorrect={(date) => onCorrect(student, date)}
              index={index}
            />
          ))}
        </div>
      </section>
    </div>
  );
}

function StudentRaporWorkspace({
  student,
  expanded,
  onToggle,
  onCorrect,
  index,
}: {
  student: RaporClassStudent;
  expanded: boolean;
  onToggle: () => void;
  onCorrect: (date?: string) => void;
  index: number;
}) {
  const sortedDays = useMemo(
    () => [...student.days].sort((a, b) => a.date.localeCompare(b.date)),
    [student.days],
  );
  const monthGroups = useMemo(() => groupDaysByMonth(sortedDays), [sortedDays]);
  const [expandedMonth, setExpandedMonth] = useState<string | null>(null);
  const correctionHistory = useMemo(
    () =>
      student.days
        .flatMap((item) =>
          item.corrections.map((correction) => ({
            date: item.date,
            correction,
          })),
        )
        .sort(
          (a, b) =>
            b.correction.created_at.localeCompare(a.correction.created_at) ||
            b.date.localeCompare(a.date),
        ),
    [student.days],
  );
  const eligibleDateCount = student.days.filter((item) => item.can_correct).length;
  const correctionHelpId = "rapor-student-correction-help-" + index;
  const detailsId = `rapor-student-details-${index}`;

  return (
    <article className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-950/40">
      <div className="flex flex-col gap-3 p-3 sm:flex-row sm:items-start sm:justify-between sm:p-4">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <button
            type="button"
            aria-expanded={expanded}
            aria-controls={expanded ? detailsId : undefined}
            aria-label={(expanded ? "Tutup rincian " : "Buka rincian ") + student.student_name}
            onClick={onToggle}
            className={"mt-0.5 " + raporDisclosureControlClassName}
          >
            <ChevronDown
              className={"size-4 transition-transform duration-200 " + (expanded ? "rotate-180" : "")}
              aria-hidden="true"
            />
          </button>
          <div className="min-w-0 flex-1 pt-0.5">
            <p className="truncate font-semibold text-slate-950 dark:text-white">
              {student.student_name}
            </p>
            <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
              <span>{student.expected_days} hari terhitung</span>
              {!student.history_verified && (
                <span className="inline-flex items-center gap-1 font-medium text-amber-700 dark:text-amber-300">
                  <AlertTriangle className="size-3.5" aria-hidden="true" />
                  Riwayat rombel belum lengkap
                </span>
              )}
            </p>
          </div>
        </div>
        <div className="flex min-w-0 flex-col gap-2 sm:items-end">
          <div
            className="flex flex-wrap gap-1.5 text-xs"
            aria-label={`Ringkasan kehadiran ${student.student_name}`}
          >
            <Pill label="H" value={student.counts.hadir} tone="hadir" />
            <Pill label="I" value={student.counts.izin} tone="izin" />
            <Pill label="S" value={student.counts.sakit} tone="sakit" />
            <Pill label="A" value={student.counts.alfa} tone="alfa" />
            <Pill label="Cek" value={student.counts.perlu_dicek} warn />
          </div>
          <Button
            type="button"
            variant="outline"
            className="min-h-10 w-full justify-center rounded-full border-emerald-200 px-4 text-emerald-900 hover:bg-emerald-50 dark:border-emerald-900 dark:text-emerald-100 dark:hover:bg-emerald-950/50 sm:w-auto"
            onClick={() => {
              if (!expanded) onToggle();
              onCorrect();
            }}
            disabled={eligibleDateCount === 0}
            aria-describedby={eligibleDateCount === 0 ? correctionHelpId : undefined}
            aria-label={`Koreksi rekap kehadiran ${student.student_name}`}
          >
            <FilePenLine className="size-4" aria-hidden="true" />
            Koreksi
          </Button>
          {eligibleDateCount === 0 && (
            <span
              id={correctionHelpId}
              className="max-w-xs text-xs leading-5 text-slate-500 sm:text-right dark:text-slate-400"
            >
              {student.days.length === 0
                ? "Belum ada hari sekolah dengan riwayat yang dapat dibuktikan."
                : "Tidak ada tanggal dengan membership dan kewenangan Walas yang terverifikasi."}
            </span>
          )}
        </div>
      </div>

      {expanded && (
        <div
          id={detailsId}
          className="border-t border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-900/50 sm:p-4"
        >
          <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="font-semibold text-slate-950 dark:text-white">
                Rincian tanggal
              </h3>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                Setiap baris mewakili satu hari absen pagi. Tombol Koreksi di tiap baris membuka koreksi untuk tanggal tersebut.
              </p>
            </div>
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {student.days.length} hari
            </span>
          </div>

          {monthGroups.length ? (
            <div className="space-y-2">
              {monthGroups.map((group) => (
                <details
                  key={group.month}
                  className="group/month overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-950/40"
                  open={expandedMonth === group.month}
                  onToggle={(event) => {
                    const isOpen = event.currentTarget.open;
                    setExpandedMonth((current) => {
                      if (isOpen) return group.month;
                      return current === group.month ? null : current;
                    });
                  }}
                >
                  <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-2 px-3 py-3 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-inset focus-visible:ring-emerald-500/20 sm:px-4">
                    <span className="flex min-w-0 items-center gap-2">
                      <span className={raporDisclosureControlClassName} aria-hidden="true">
                        <ChevronDown
                          className="size-4 transition-transform group-open/month:rotate-180"
                          aria-hidden="true"
                        />
                      </span>
                      <span className="min-w-0">
                        <span className="block font-semibold text-slate-900 dark:text-white">
                          {monthRangeLabel(group.days)}
                        </span>
                        <span className="text-xs text-slate-500 dark:text-slate-400">
                          {group.days.length} hari ditampilkan
                        </span>
                      </span>
                    </span>
                  </summary>
                  <div className="space-y-2 border-t border-slate-100 p-2.5 dark:border-slate-800 sm:p-3">
                    {group.days.map((item) => (
                      <DayDetail
                        key={item.date}
                        day={item}
                        onCorrect={() => onCorrect(item.date)}
                      />
                    ))}
                  </div>
                </details>
              ))}
            </div>
          ) : (
            <EmptyPanel title="Belum ada rincian tanggal">
              Belum ada hari sekolah yang bisa ditampilkan untuk siswa ini.
            </EmptyPanel>
          )}

          <CorrectionHistoryDisclosure history={correctionHistory} />
        </div>
      )}
    </article>
  );
}

function DayDetail({ day, onCorrect }: { day: RaporClassDay; onCorrect: () => void }) {
  const effectiveStatus = day.effective_status || day.status || "perlu_dicek";
  const firstCorrection = day.corrections[0];
  const automaticAlpha =
    firstCorrection?.source_kind === "alfa_otomatis" ||
    (!firstCorrection &&
      (day.source === "alfa_otomatis" ||
        day.source === "fallback_pagi_alfa_otomatis"));
  const sourceLabel = firstCorrection
    ? "Koreksi Walas · " + reportStatusLabel(firstCorrection.source_kind)
    : automaticAlpha
      ? "Alfa otomatis · perlu dicek"
      : reportStatusLabel(day.source);
  const initialStatus = firstCorrection
    ? automaticAlpha
      ? "alfa_otomatis"
      : firstCorrection.previous_status ??
        firstCorrection.original_status ??
        "belum_tercatat"
    : automaticAlpha
      ? effectiveStatus
      : day.source_status;
  const changedFromSource = Boolean(initialStatus && initialStatus !== effectiveStatus);

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900/65">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-semibold text-slate-900 dark:text-white">
              {formatRaporDate(day.date)}
            </p>
            {day.corrections.length > 0 && (
              <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-semibold text-emerald-900 dark:bg-emerald-950/70 dark:text-emerald-200">
                Dikoreksi Walas
              </span>
            )}
          </div>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
            Sumber: {sourceLabel}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 sm:justify-end">
          {changedFromSource ? (
            <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-950 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-100">
              {reportStatusLabel(initialStatus ?? "belum_tercatat")} → {reportStatusLabel(effectiveStatus)}
            </span>
          ) : (
            <StatusChip status={effectiveStatus} />
          )}
          {day.can_correct && (
            <Button
              type="button"
              variant="outline"
              className="min-h-10 rounded-full border-emerald-200 px-4 text-emerald-900 hover:bg-emerald-50 dark:border-emerald-900 dark:text-emerald-100 dark:hover:bg-emerald-950/50"
              onClick={onCorrect}
              aria-label={"Koreksi absensi " + formatRaporDate(day.date)}
            >
              <FilePenLine className="size-4" aria-hidden="true" /> Koreksi
            </Button>
          )}
        </div>
      </div>
      {day.digital_conflict && (
        <p className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-amber-800 dark:text-amber-200">
          <AlertTriangle className="size-3.5" aria-hidden="true" /> Catatan
          Koreksi lama ini berbeda dari status absensi harian. Rapor menampilkan hasil koreksi; status harian lama belum diselaraskan.
        </p>
      )}
    </div>
  );
}
function groupDaysByMonth(days: RaporClassDay[]) {
  const groups = new Map<string, RaporClassDay[]>();
  for (const day of days) {
    const month = day.date.slice(0, 7);
    const current = groups.get(month) ?? [];
    current.push(day);
    groups.set(month, current);
  }
  return [...groups.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, groupedDays]) => ({ month, days: groupedDays }));
}

function monthRangeLabel(days: RaporClassDay[]) {
  const first = days[0]?.date;
  const last = days.at(-1)?.date ?? first;
  if (!first || !last) return "Tanggal tidak tersedia";
  const monthYear = new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    month: "long",
    year: "numeric",
  }).format(new Date(first + "T12:00:00+07:00"));
  const firstDay = Number(first.slice(8, 10));
  const lastDay = Number(last.slice(8, 10));
  return firstDay === lastDay
    ? String(firstDay) + " " + monthYear
    : String(firstDay) + "–" + String(lastDay) + " " + monthYear;
}

function CorrectionHistoryDisclosure({
  history,
}: {
  history: Array<{ date: string; correction: RaporClassCorrectionHistory }>;
}) {
  return (
    <details className="group/history mt-4 overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-950/40">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-3 py-3 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-inset focus-visible:ring-emerald-500/20 sm:px-4">
        <span className="flex min-w-0 items-center gap-2">
          <History className="size-4 shrink-0 text-emerald-700 dark:text-emerald-300" aria-hidden="true" />
          <span className="font-semibold text-slate-900 dark:text-white">Riwayat koreksi</span>
          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
            {history.length}
          </span>
        </span>
        <span className={raporDisclosureControlClassName} aria-hidden="true">
          <ChevronDown className="size-4 transition-transform group-open/history:rotate-180" aria-hidden="true" />
        </span>
      </summary>
      <div className="border-t border-slate-100 p-3 dark:border-slate-800 sm:p-4">
        <p className="mb-3 text-xs text-slate-500 dark:text-slate-400">
          Jejak seluruh koreksi siswa pada periode laporan ini.
        </p>
        {history.length ? (
          <ol className="space-y-2">
            {history.map(({ date, correction }) => (
              <li
                key={correction.id}
                className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-900/60"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold text-slate-900 dark:text-white">
                      {formatRaporDate(date)} · {correction.previous_status
                        ? reportStatusLabel(correction.previous_status)
                        : correction.original_status
                          ? reportStatusLabel(correction.original_status)
                          : "Belum ada catatan"}{" "}
                      → {reportStatusLabel(correction.new_status)}
                    </p>
                    <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                      {correction.reason}
                      {correction.source_reference
                        ? " · Rujukan: " + correction.source_reference
                        : ""}
                    </p>
                  </div>
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    {correction.actor_name || "Wali Kelas"} · {formatRaporDateTime(correction.created_at)}
                  </span>
                </div>
              </li>
            ))}
          </ol>
        ) : (
          <p className="text-sm text-slate-500 dark:text-slate-400">Belum ada koreksi tersimpan pada periode ini.</p>
        )}
      </div>
    </details>
  );
}

function effectiveDayStatus(day: RaporClassDay) {
  return day.effective_status || day.status || "perlu_dicek";
}

function daySourceLabel(day: RaporClassDay) {
  if (day.corrections.length > 0) return "Koreksi Walas";
  if (day.source === "alfa_otomatis" || day.source === "fallback_pagi_alfa_otomatis") {
    return "Alfa otomatis · perlu dicek";
  }
  return reportStatusLabel(day.source);
}

function projectedCounts(
  student: RaporClassStudent,
  drafts: DraftCorrection[],
) {
  const counts = { ...student.counts };
  for (const draft of drafts) {
    if (!draft.status) continue;
    const day = student.days.find((item) => item.date === draft.date);
    if (!day || !day.can_correct) continue;
    const currentStatus = effectiveDayStatus(day);
    const from = currentStatus in counts
      ? currentStatus as keyof typeof counts
      : "perlu_dicek";
    if (from === draft.status) continue;
    counts[from] = Math.max(0, counts[from] - 1);
    counts[draft.status] += 1;
  }
  return counts;
}

function CorrectionCounts({
  title,
  counts,
}: {
  title: string;
  counts: RaporClassStudent["counts"];
}) {
  return (
    <div className="min-w-0 rounded-xl border border-slate-200 bg-white/80 p-3 dark:border-slate-700 dark:bg-slate-950/40">
      <p className="mb-2 text-xs font-semibold text-slate-600 dark:text-slate-300">{title}</p>
      <div className="flex flex-wrap gap-1.5 text-xs">
        <Pill label="H" value={counts.hadir} tone="hadir" />
        <Pill label="I" value={counts.izin} tone="izin" />
        <Pill label="S" value={counts.sakit} tone="sakit" />
        <Pill label="A" value={counts.alfa} tone="alfa" />
        <Pill label="Cek" value={counts.perlu_dicek} warn />
      </div>
    </div>
  );
}

function CorrectionDialog({
  student,
  scope,
  period,
  semester,
  lockedDate,
  drafts,
  setDrafts,
  reason,
  setReason,
  targetStatus,
  setTargetStatus,
  targetCount,
  setTargetCount,
  pending,
  error,
  onClose,
  onSubmit,
}: {
  student: RaporClassStudent;
  scope: RaporHomeroomScope;
  period: RaporPeriod;
  semester: Semester;
  lockedDate: string | null;
  drafts: DraftCorrection[];
  setDrafts: (
    value:
      | DraftCorrection[]
      | ((current: DraftCorrection[]) => DraftCorrection[]),
  ) => void;
  reason: string;
  setReason: (reason: string) => void;
  targetStatus: CorrectionStatus;
  setTargetStatus: (status: CorrectionStatus) => void;
  targetCount: number;
  setTargetCount: (value: number | ((current: number) => number)) => void;
  pending: boolean;
  error?: string;
  onClose: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}) {
  const [hoverSuppressedDates, setHoverSuppressedDates] = useState<Set<string>>(
    () => new Set(),
  );
  const eligibleDays = student.days
    .filter((day) => day.can_correct)
    .sort((a, b) => a.date.localeCompare(b.date));
  const candidateDays = lockedDate
    ? eligibleDays.filter((day) => day.date === lockedDate)
    : eligibleDays.filter((day) => effectiveDayStatus(day) !== targetStatus);
  const selectedDates = new Set(drafts.map((item) => item.date));
  const uniqueDates = selectedDates.size === drafts.length;
  const datesAreEligible = drafts.every((draft) =>
    candidateDays.some((day) => day.date === draft.date),
  );
  const countMatches = lockedDate
    ? drafts.length === 1 && drafts[0]?.date === lockedDate
    : targetCount > 0 && drafts.length === targetCount;
  const canSubmit =
    drafts.length > 0 &&
    drafts.length <= 120 &&
    uniqueDates &&
    datesAreEligible &&
    countMatches &&
    Boolean(reason.trim()) &&
    reason.length <= 1000 &&
    drafts.every((item) => item.date && item.status) &&
    !pending;
  const updatedCounts = projectedCounts(student, drafts);
  const lockedDay = lockedDate
    ? eligibleDays.find((day) => day.date === lockedDate)
    : undefined;
  const formId = "rapor-class-correction-form";
  const countMessage = !candidateDays.length
    ? "Tidak ada tanggal kandidat untuk status tujuan ini."
    : targetCount < 1
      ? "Masukkan jumlah tanggal minimal 1."
      : drafts.length < targetCount
        ? "Pilih " + String(targetCount - drafts.length) + " tanggal lagi."
        : drafts.length > targetCount
          ? "Hapus " + String(drafts.length - targetCount) + " pilihan atau naikkan jumlah tanggal."
          : "Jumlah terpenuhi. Hapus pilihan atau naikkan jumlah untuk memilih tanggal lain.";

  function toggleCandidate(day: RaporClassDay, checked: boolean) {
    setDrafts((current) => {
      if (checked) {
        if (
          current.some((item) => item.date === day.date) ||
          targetCount < 1 ||
          current.length >= Math.min(targetCount, 120)
        ) {
          return current;
        }
        return [...current, { date: day.date, status: targetStatus }].sort(
          (a, b) => a.date.localeCompare(b.date),
        );
      }
      return current.filter((item) => item.date !== day.date);
    });
  }

  function clearCandidateHoverSuppression(date: string) {
    setHoverSuppressedDates((current) => {
      if (!current.has(date)) return current;
      const next = new Set(current);
      next.delete(date);
      return next;
    });
  }

  return (
    <PremiumModal
      open
      modal
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title="Koreksi absen pagi"
      description="Status efektif akan terbaca di Histori Absensi dan Rekap Harian. Catatan serta check-in asli tetap utuh."
      icon={FilePenLine}
      className="sm:!max-w-3xl"
      footerClassName="px-4 py-3 sm:px-[1.45rem] sm:py-3"
      footer={
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button
            type="button"
            variant="outline"
            className="h-12 w-full rounded-[1.1rem] border border-slate-200 bg-white px-5 text-sm font-semibold text-slate-600 shadow-none hover:bg-slate-100 sm:w-auto"
            onClick={onClose}
            disabled={pending}
          >
            Batal
          </Button>
          <Button
            type="submit"
            form={formId}
            variant="success"
            className={premiumModalSubmitButtonClassName}
            disabled={!canSubmit}
            data-modal-submit
          >
            {pending ? (
              <RefreshCw className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <Save className="size-4" aria-hidden="true" />
            )}
            {pending ? "Menyimpan…" : "Simpan " + String(drafts.length) + " koreksi"}
          </Button>
        </div>
      }
    >
      <form id={formId} className="grid gap-4" onSubmit={onSubmit}>
        <section className="rounded-2xl border border-slate-200 bg-slate-50/80 p-3 dark:border-slate-700 dark:bg-slate-900/60 sm:p-4">
          <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
            <div>
              <h3 className="font-semibold text-slate-950 dark:text-white">{student.student_name}</h3>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                {scope.class_name} · {period.school_year_name} · Semester {semester}
              </p>
            </div>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {formatRaporDate(period.date_from)} – {formatRaporDate(period.date_to)}
            </span>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            <CorrectionCounts title="Jumlah saat ini" counts={student.counts} />
            <CorrectionCounts title="Pratinjau setelah koreksi terpilih" counts={updatedCounts} />
          </div>
          <p className="mt-2 text-xs leading-5 text-slate-500 dark:text-slate-400">
            Keterangan: H = Hadir, I = Izin, S = Sakit, A = Alfa, Cek = Perlu Dicek.
          </p>
        </section>

        {lockedDate ? (
          <section className="rounded-2xl border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-950/40 sm:p-4">
            <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
              <div>
                <h3 className="font-semibold text-slate-900 dark:text-white">Tanggal yang dikoreksi</h3>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                  {formatRaporDate(lockedDate)} · {lockedDay ? daySourceLabel(lockedDay) : "Bukti tanggal"}
                </p>
              </div>
              {lockedDay && <StatusChip status={effectiveDayStatus(lockedDay)} />}
            </div>
            {drafts.map((draft, index) => (
              <RaporFilterField
                key={draft.date}
                id="rapor-correction-locked-status"
                label="Status efektif baru"
              >
                <RadixSelectField
                  id="rapor-correction-locked-status"
                  value={draft.status}
                  onValueChange={(value) =>
                    setDrafts((current) =>
                      current.map((item, itemIndex) =>
                        itemIndex === index
                          ? { ...item, status: value as CorrectionStatus | "" }
                          : item,
                      ),
                    )
                  }
                  disabled={pending}
                  placeholder="Pilih status"
                  options={STATUS_OPTIONS.filter(
                    (option) => option.value !== (lockedDay ? effectiveDayStatus(lockedDay) : ""),
                  )}
                />
              </RaporFilterField>
            ))}
          </section>
        ) : (
          <div className="grid gap-4">
            <section className="rounded-2xl border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-950/40 sm:p-4">
              <div className="mb-3">
                <h3 className="font-semibold text-slate-900 dark:text-white">Susun koreksi dari jumlah tanggal</h3>
                <p className="mt-1 text-sm leading-5 text-slate-600 dark:text-slate-300">
                  Tentukan status dan jumlah hari, lalu pilih tanggal yang benar-benar akan diubah. Tidak ada tanggal yang dipilih otomatis.
                </p>
              </div>
              <div className="grid min-w-0 grid-cols-2 gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(8rem,0.55fr)]">
                <RaporFilterField id="rapor-correction-target-status" label="Status tujuan">
                  <RadixSelectField
                    id="rapor-correction-target-status"
                    value={targetStatus}
                    onValueChange={(value) => {
                      const nextStatus = value as CorrectionStatus;
                      setTargetStatus(nextStatus);
                      setDrafts([]);
                      const availableCount = eligibleDays.filter(
                        (day) => effectiveDayStatus(day) !== nextStatus,
                      ).length;
                      setTargetCount((current) => Math.min(current, availableCount, 120));
                    }}
                    disabled={pending}
                    placeholder="Pilih status"
                    options={STATUS_OPTIONS}
                  />
                </RaporFilterField>
                <RaporFilterField id="rapor-correction-target-count" label="Jumlah tanggal">
                  <Input
                    id="rapor-correction-target-count"
                    type="number"
                    min={1}
                    max={Math.min(candidateDays.length, 120)}
                    step={1}
                    value={targetCount || ""}
                    onChange={(event) => {
                      const rawValue = event.currentTarget.value;
                      const maxCount = Math.min(candidateDays.length, 120);
                      const nextCount = rawValue
                        ? Math.min(Math.max(0, Math.floor(Number(rawValue) || 0)), maxCount)
                        : 0;
                      setTargetCount(nextCount);
                      if (nextCount > 0) {
                        setDrafts((current) =>
                          current.length > nextCount ? current.slice(0, nextCount) : current,
                        );
                      }
                    }}
                    disabled={pending || candidateDays.length === 0}
                    aria-describedby="rapor-correction-count-help"
                    className="h-14 rounded-[1.25rem] px-4 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                  />
                </RaporFilterField>
              </div>
              <p id="rapor-correction-count-help" className="mt-2 text-xs leading-5 text-slate-500 dark:text-slate-400">
                {candidateDays.length
                  ? String(candidateDays.length) + " tanggal terverifikasi memiliki status berbeda dari " + reportStatusLabel(targetStatus) + ". Maksimal 120 tanggal per simpan."
                  : "Tidak ada tanggal terverifikasi yang statusnya berbeda dari tujuan ini. Pilih status lain atau periksa riwayat membership dan penugasan Walas."}
              </p>
            </section>

            <fieldset className="min-w-0 rounded-2xl border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-950/40 sm:p-4">
              <legend className="sr-only">Tanggal kandidat</legend>
              <p aria-hidden="true" className="mb-2 px-1 font-semibold text-slate-900 dark:text-white">
                Tanggal kandidat
              </p>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm text-slate-600 dark:text-slate-300">
                  Pilih tanggal dengan status asal yang terverifikasi untuk diubah.
                </p>
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400" role="status">
                  {drafts.length} dari {targetCount || 0} dipilih
                </span>
              </div>
              {candidateDays.length ? (
                <div className="max-h-64 space-y-1 overflow-y-auto overscroll-contain rounded-xl border border-slate-100 p-1.5 dark:border-slate-800">
                  {candidateDays.map((day) => {
                    const checked = selectedDates.has(day.date);
                    const hoverSuppressed = hoverSuppressedDates.has(day.date);
                    const disabledAtLimit =
                      !checked &&
                      (targetCount < 1 || drafts.length >= targetCount || drafts.length >= 120);
                    return (
                      <label
                        key={day.date}
                        onPointerLeave={() => clearCandidateHoverSuppression(day.date)}
                        className={"flex items-start gap-3 rounded-lg border px-3 py-2.5 transition-colors " +
                          (disabledAtLimit ? "cursor-not-allowed opacity-50 " : "cursor-pointer ") +
                          (checked
                            ? "border-emerald-200 bg-emerald-50/70 dark:border-emerald-900 dark:bg-emerald-950/35 "
                            : "border-transparent ") +
                          (!hoverSuppressed && !disabledAtLimit
                            ? checked
                              ? "hover:border-emerald-300 hover:bg-emerald-100/80 dark:hover:border-emerald-800 dark:hover:bg-emerald-950/55"
                              : "hover:bg-slate-50 dark:hover:bg-slate-900"
                            : "")}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={pending || disabledAtLimit}
                          onChange={(event) => {
                            setHoverSuppressedDates((current) =>
                              new Set(current).add(day.date),
                            );
                            toggleCandidate(day, event.currentTarget.checked);
                          }}
                          className="mt-1 size-4 shrink-0 accent-emerald-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-emerald-500/30"
                          aria-label={"Pilih " + formatRaporDate(day.date) + ", status saat ini " + reportStatusLabel(effectiveDayStatus(day))}
                        />
                        <span className="min-w-0 flex-1">
                          <span className="block font-medium text-slate-900 dark:text-white">{formatRaporDate(day.date)}</span>
                          <span className="mt-0.5 block text-xs text-slate-600 dark:text-slate-300">
                            Status efektif: {reportStatusLabel(effectiveDayStatus(day))} · Sumber: {daySourceLabel(day)}
                          </span>
                        </span>
                      </label>
                    );
                  })}
                </div>
              ) : (
                <p className="rounded-xl border border-dashed border-slate-300 px-3 py-4 text-sm text-slate-600 dark:border-slate-700 dark:text-slate-300">
                  Belum ada tanggal yang dapat dipilih untuk status tujuan ini.
                </p>
              )}
              <p className={"mt-2 text-xs " + (countMatches ? "text-emerald-800 dark:text-emerald-200" : "text-amber-800 dark:text-amber-200")} role="status">
                {countMessage}
              </p>
            </fieldset>

            {drafts.length > 0 && (
              <section className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-3 dark:border-emerald-900 dark:bg-emerald-950/20 sm:p-4">
                <div className="mb-3">
                  <h3 className="font-semibold text-slate-900 dark:text-white">Pratinjau perubahan</h3>
                  <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                    Periksa setiap tanggal dan status sebelum–sesudah. Status tiap tanggal masih bisa disesuaikan.
                  </p>
                </div>
                <ol className="space-y-2">
                  {drafts.map((draft) => {
                    const day = eligibleDays.find((item) => item.date === draft.date);
                    const currentStatus = day ? effectiveDayStatus(day) : "perlu_dicek";
                    const statusOptions = STATUS_OPTIONS.filter(
                      (option) => option.value !== currentStatus,
                    );
                    return (
                      <li
                        key={draft.date}
                        className="grid min-w-0 gap-3 rounded-xl border border-emerald-200/70 bg-white p-3 dark:border-emerald-900/70 dark:bg-slate-950/55 sm:grid-cols-[minmax(0,1fr)_minmax(9rem,0.7fr)_auto] sm:items-center"
                      >
                        <div className="min-w-0">
                          <p className="font-semibold text-slate-900 dark:text-white">{formatRaporDate(draft.date)}</p>
                          <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                            {reportStatusLabel(currentStatus)} → {draft.status ? reportStatusLabel(draft.status) : "Pilih status"}
                          </p>
                        </div>
                        <RaporFilterField id={"rapor-correction-preview-status-" + draft.date} label="Status baru">
                          <RadixSelectField
                            id={"rapor-correction-preview-status-" + draft.date}
                            value={draft.status}
                            onValueChange={(value) =>
                              setDrafts((current) =>
                                current.map((item) =>
                                  item.date === draft.date
                                    ? { ...item, status: value as CorrectionStatus | "" }
                                    : item,
                                ),
                              )
                            }
                            disabled={pending}
                            placeholder="Pilih status"
                            options={statusOptions}
                          />
                        </RaporFilterField>
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          aria-label={"Hapus " + formatRaporDate(draft.date) + " dari rencana"}
                          onClick={() =>
                            setDrafts((current) => current.filter((item) => item.date !== draft.date))
                          }
                          disabled={pending}
                          className="size-11 justify-self-end rounded-xl border-rose-300 bg-white text-rose-700 shadow-none hover:border-rose-500 hover:bg-rose-50 hover:text-rose-800 active:border-rose-600 active:bg-rose-100 focus-visible:border-rose-500 focus-visible:ring-rose-200 dark:border-rose-900 dark:bg-slate-950/55 dark:text-rose-300 dark:hover:border-rose-700 dark:hover:bg-rose-950/35 dark:hover:text-rose-200 dark:active:bg-rose-950/60 sm:self-end"
                        >
                          <Trash2 className="size-4" aria-hidden="true" />
                        </Button>
                      </li>
                    );
                  })}
                </ol>
              </section>
            )}
          </div>
        )}

        {error && (
          <ErrorPanel
            message={error + " · Jika permintaan belum tersimpan, kirim ulang payload yang sama agar tidak menambah hitungan."}
          />
        )}
        <RaporFilterField
          id="rapor-correction-reason"
          label={<>Alasan koreksi <span className="text-rose-600">*</span></>}
        >
          <Textarea
            id="rapor-correction-reason"
            value={reason}
            onChange={(event) => setReason(event.currentTarget.value)}
            disabled={pending}
            required
            maxLength={1000}
            rows={3}
            placeholder="Jelaskan dasar koreksi absen pagi ini. Contoh: tercatat Alfa, tetapi Walas telah memverifikasi kehadiran melalui catatan kelas."
            aria-describedby="rapor-correction-reason-help"
            className="mt-2 min-h-24 rounded-[1.25rem] px-4 py-3"
          />
          <p id="rapor-correction-reason-help" className="mt-2 text-xs leading-5 text-slate-500 dark:text-slate-400">
            Alasan ini dicatat pada setiap tanggal yang dipilih. Jangan masukkan data pribadi sensitif; catatan absensi asli tetap utuh.
          </p>
        </RaporFilterField>
      </form>
    </PremiumModal>
  );
}
function Pill({
  label,
  value,
  warn = false,
  tone,
}: {
  label: string;
  value: number;
  warn?: boolean;
  tone?: "hadir" | "izin" | "sakit" | "alfa";
}) {
  const toneClasses = {
    hadir: "bg-emerald-100 text-emerald-950 dark:bg-emerald-950/70 dark:text-emerald-200",
    izin: "bg-sky-100 text-sky-950 dark:bg-sky-950/70 dark:text-sky-200",
    sakit: "bg-violet-100 text-violet-950 dark:bg-violet-950/70 dark:text-violet-200",
    alfa: "bg-rose-100 text-rose-950 dark:bg-rose-950/70 dark:text-rose-200",
  };
  const color = tone
    ? toneClasses[tone]
    : warn
      ? "bg-amber-100 text-amber-950 dark:bg-amber-950 dark:text-amber-200"
      : "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200";
  return (
    <span
      className={`rounded-full px-2.5 py-1 font-semibold ${color}`}
    >
      {label} {value}
    </span>
  );
}
function StatusChip({ status }: { status: string }) {
  const tone =
    status === "hadir"
      ? "bg-emerald-100 text-emerald-950 dark:bg-emerald-950 dark:text-emerald-100"
      : status === "perlu_dicek"
        ? "bg-amber-100 text-amber-950 dark:bg-amber-950 dark:text-amber-100"
        : status === "alfa"
          ? "bg-rose-100 text-rose-950 dark:bg-rose-950 dark:text-rose-100"
          : "bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-100";
  return (
    <span className={`rounded-full px-3 py-1.5 text-xs font-semibold ${tone}`}>
      {reportStatusLabel(status)}
    </span>
  );
}

const classSummaryColumns = [
  {
    header: "Siswa",
    value: (row: RaporClassStudent) => row.student_name,
    width: 28,
  },
  {
    header: "Hadir",
    value: (row: RaporClassStudent) => row.counts.hadir,
    kind: "number" as const,
  },
  {
    header: "Izin",
    value: (row: RaporClassStudent) => row.counts.izin,
    kind: "number" as const,
  },
  {
    header: "Sakit",
    value: (row: RaporClassStudent) => row.counts.sakit,
    kind: "number" as const,
  },
  {
    header: "Alfa",
    value: (row: RaporClassStudent) => row.counts.alfa,
    kind: "number" as const,
  },
  {
    header: "Perlu Dicek",
    value: (row: RaporClassStudent) => row.counts.perlu_dicek,
    kind: "number" as const,
  },
  {
    header: "Hari terhitung",
    value: (row: RaporClassStudent) => row.expected_days,
    kind: "number" as const,
  },
];

function slug(value: string) {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}
