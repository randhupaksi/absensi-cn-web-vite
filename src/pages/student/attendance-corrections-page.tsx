import { Button } from "@/components/ui/button";
import { PremiumModal } from "@/components/modals/premium-modal";
import {
  FormField,
  formControlPressClassName,
  formControlSurfaceClassName,
  formSelectTriggerClassName,
} from "@/components/ui/form-field";
import { RadixSelectField } from "@/components/ui/radix-select";
import { Textarea } from "@/components/ui/textarea";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { actionIconButtonClass } from "@/features/admin/management/shared/section-ui";
import { StudentShell } from "@/features/student/components/shell";
import {
  CorrectionConversation,
} from "@/features/attendance-correction/correction-conversation";
import { useSupportTicketLive } from "@/features/support/hooks/use-support-ticket-live";
import {
  correctionTicketStatusBadgeClassName,
  formatCorrectionItemState,
  formatCorrectionSource,
  formatCorrectionStatus,
  formatCorrectionTicketStatus,
} from "@/features/attendance-correction/format";
import {
  addStudentAttendanceCorrectionComment,
  createStudentAttendanceCorrectionRequest,
  getStudentAttendanceCorrectionCandidates,
  getStudentAttendanceCorrectionRequest,
  getStudentAttendanceCorrectionRequests,
} from "@/services/attendance-correction.service";
import type {
  AttendanceCorrectionCandidate,
  AttendanceCorrectionPeriod,
  AttendanceCorrectionStatus,
  AttendanceCorrectionTicketSummary,
  AttendanceCorrectionTicketDetail,
} from "@/types/attendance-correction";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertCircle, ArrowLeft, CalendarDays, CalendarRange, CalendarX, ClipboardList, Eye, FileSearch, LoaderCircle, Send } from "lucide-react";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { toast } from "sonner";

const statusOptions: Array<{ value: AttendanceCorrectionStatus; label: string }> = [
  { value: "hadir", label: "Hadir" },
  { value: "sakit", label: "Sakit" },
  { value: "izin", label: "Izin" },
  { value: "alfa", label: "Alfa" },
];
type CandidateStatusFilter = AttendanceCorrectionStatus | "all";

const currentStatusOptions: Array<{ value: CandidateStatusFilter; label: string }> = [
  { value: "all", label: "Semua status" },
  ...statusOptions,
];

const EMPTY_PERIODS: AttendanceCorrectionPeriod[] = [];

function getCandidateFilterStatus(candidate: AttendanceCorrectionCandidate) {
  if (candidate.is_unconfirmed_alpha || candidate.source_kind === "alfa_otomatis") {
    return "alfa";
  }

  return candidate.effective_status ?? candidate.source_status ?? null;
}

function periodKey(period: AttendanceCorrectionPeriod) {
  return `${period.class_id}|${period.school_year_id}|${period.semester}`;
}

function formatDate(value: string) {
  const date = new Date(`${value}T00:00:00+07:00`);
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat("id-ID", { dateStyle: "full", timeZone: "Asia/Jakarta" }).format(date);
}

function monthsWithinPeriod(startDate: string, endDate: string) {
  const parseMonth = (value: string) => {
    const match = /^(\d{4})-(\d{2})/.exec(value);
    if (!match) return null;
    const year = Number(match[1]);
    const month = Number(match[2]) - 1;
    return month >= 0 && month <= 11 ? year * 12 + month : null;
  };
  const start = parseMonth(startDate);
  const end = parseMonth(endDate);
  if (start === null || end === null || end < start) return [];

  return Array.from({ length: end - start + 1 }, (_, index) => {
    const monthIndex = start + index;
    const year = Math.floor(monthIndex / 12);
    const month = monthIndex % 12;
    const date = new Date(Date.UTC(year, month, 1));
    return {
      value: `${year}-${String(month + 1).padStart(2, "0")}`,
      label: new Intl.DateTimeFormat("id-ID", {
        month: "long",
        year: "numeric",
        timeZone: "UTC",
      }).format(date),
    };
  });
}

export function StudentAttendanceCorrectionsPage() {
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const [selectedPeriodKey, setSelectedPeriodKey] = useState("");
  const [selectedMonth, setSelectedMonth] = useState("");
  const [currentStatusFilter, setCurrentStatusFilter] = useState<CandidateStatusFilter | "">("");
  const [selectedDates, setSelectedDates] = useState<string[]>([]);
  const [targetStatus, setTargetStatus] = useState<AttendanceCorrectionStatus | "">("");
  const [hasReviewed, setHasReviewed] = useState(false);
  const [reason, setReason] = useState("");
  const [viewingTicketID, setViewingTicketID] = useState("");
  const activeTicketId = searchParams.get("ticket") ?? "";

  const periodsQuery = useQuery({
    queryKey: ["student-attendance-correction-periods"],
    queryFn: () => getStudentAttendanceCorrectionCandidates(),
    staleTime: 30_000,
  });
  const periods = periodsQuery.data?.periods ?? EMPTY_PERIODS;

  useEffect(() => {
    if (selectedPeriodKey || periods.length === 0) return;
    const preferred = periods.find((period) => period.can_submit) ?? periods[0];
    setSelectedPeriodKey(periodKey(preferred));
  }, [periods, selectedPeriodKey]);

  const selectedPeriod = periods.find((period) => periodKey(period) === selectedPeriodKey);
  const candidatesQuery = useQuery({
    queryKey: ["student-attendance-correction-candidates", selectedPeriodKey],
    queryFn: () => getStudentAttendanceCorrectionCandidates({
      class_id: selectedPeriod!.class_id,
      school_year_id: selectedPeriod!.school_year_id,
      semester: selectedPeriod!.semester,
    }),
    enabled: Boolean(selectedPeriod),
    staleTime: 15_000,
  });
  const candidates = candidatesQuery.data?.candidates ?? [];
  const ticketsQuery = useQuery({
    queryKey: ["student-attendance-correction-requests"],
    queryFn: getStudentAttendanceCorrectionRequests,
  });
  const activeTickets = (ticketsQuery.data ?? []).filter((ticket) => ticket.pending_items > 0);
  const latestActiveTicket = activeTickets[0] ?? null;
  const latestActiveTicketID = latestActiveTicket?.id ?? "";
  const ticketsReady = ticketsQuery.data !== undefined && !ticketsQuery.isError;

  useEffect(() => {
    if (activeTicketId || !ticketsReady || !latestActiveTicketID) return;
    setSearchParams({ ticket: latestActiveTicketID }, { replace: true });
  }, [activeTicketId, latestActiveTicketID, setSearchParams, ticketsReady]);

  const detailQuery = useQuery({
    queryKey: ["student-attendance-correction-request", activeTicketId],
    queryFn: () => getStudentAttendanceCorrectionRequest(activeTicketId),
    enabled: Boolean(activeTicketId),
    refetchInterval: 10_000,
    refetchOnWindowFocus: true,
  });
  useSupportTicketLive({
    liveToken: detailQuery.data?.live_token,
    enabled: Boolean(activeTicketId),
    scopeKey: activeTicketId,
    onTicketUpdated: () => {
      void queryClient.invalidateQueries({ queryKey: ["student-attendance-correction-request", activeTicketId] });
      void queryClient.invalidateQueries({ queryKey: ["student-attendance-correction-requests"] });
    },
    onRenew: () => {
      void queryClient.invalidateQueries({ queryKey: ["student-attendance-correction-request", activeTicketId] });
    },
  });
  const viewingTicketQuery = useQuery({
    queryKey: ["student-attendance-correction-request", viewingTicketID],
    queryFn: () => getStudentAttendanceCorrectionRequest(viewingTicketID),
    enabled: Boolean(viewingTicketID),
  });
  const createMutation = useMutation({
    mutationFn: createStudentAttendanceCorrectionRequest,
    onSuccess: async (detail) => {
      toast.success("Pengajuan koreksi terkirim.");
      setSelectedDates([]);
      setReason("");
      setSelectedMonth("");
      setCurrentStatusFilter("");
      setTargetStatus("");
      setHasReviewed(false);
      const defaultPeriod = periods.find((period) => period.can_submit) ?? periods[0];
      setSelectedPeriodKey(defaultPeriod ? periodKey(defaultPeriod) : "");
      setSearchParams({ ticket: detail.ticket.id });
      queryClient.setQueryData(["student-attendance-correction-request", detail.ticket.id], detail);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["student-attendance-correction-requests"] }),
        queryClient.invalidateQueries({ queryKey: ["student-attendance-correction-candidates"] }),
      ]);
    },
    onError: async (error: Error) => {
      toast.error(error.message);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["student-attendance-correction-requests"] }),
        queryClient.invalidateQueries({ queryKey: ["student-attendance-correction-candidates"] }),
      ]);
    },
  });
  const commentMutation = useMutation({
    mutationFn: ({ id, body }: { id: string; body: string }) =>
      addStudentAttendanceCorrectionComment(id, { request_key: crypto.randomUUID(), body }),
    onSuccess: (detail) => {
      queryClient.setQueryData(["student-attendance-correction-request", detail.ticket.id], detail);
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const periodOptions = useMemo(() => periods.map((period) => ({
    value: periodKey(period),
    label: `${period.class_name} · ${period.school_year_name} · Semester ${period.semester}`,
    description: period.can_submit ? `${period.period_start} – ${period.period_end}` : period.unavailable_reason,
  })), [periods]);

  const monthOptions = useMemo(() => [
    { value: "all", label: "Semua bulan" },
    ...(selectedPeriod
      ? monthsWithinPeriod(selectedPeriod.period_start, selectedPeriod.period_end)
      : []),
  ], [selectedPeriod]);

  const chosenCandidates = candidates.filter((candidate) => selectedDates.includes(candidate.date));
  const visibleCandidates = candidates.filter((candidate) => {
    const matchesMonth = selectedMonth === "all" || candidate.date.slice(0, 7) === selectedMonth;
    const matchesCurrentStatus = currentStatusFilter === "all" ||
      getCandidateFilterStatus(candidate) === currentStatusFilter;
    return matchesMonth && matchesCurrentStatus;
  });
  const selectableVisibleCandidates = visibleCandidates.filter((candidate) =>
    candidate.can_submit && !candidate.open_request_id &&
    (candidate.effective_status !== targetStatus || candidate.is_unconfirmed_alpha),
  );
  const allSelectableVisibleDatesSelected = selectableVisibleCandidates.length > 0 &&
    selectableVisibleCandidates.every((candidate) => selectedDates.includes(candidate.date));
  const visibleCandidateDates = new Set(visibleCandidates.map((candidate) => candidate.date));
  const hiddenSelectionCount = selectedDates.filter((date) => !visibleCandidateDates.has(date)).length;
  const alreadyAtTargetCount = chosenCandidates.filter((candidate) =>
    Boolean(targetStatus) && candidate.effective_status === targetStatus && !candidate.is_unconfirmed_alpha,
  ).length;
  const eligibleCount = candidates.filter((candidate) => {
    const statusAlreadySet = candidate.effective_status === targetStatus && !candidate.is_unconfirmed_alpha;
    return candidate.can_submit && !candidate.open_request_id && !statusAlreadySet;
  }).length;
  const canCreate = Boolean(
    ticketsReady && activeTickets.length === 0 && targetStatus && selectedPeriod?.can_submit && chosenCandidates.length > 0 && reason.trim().length >= 3 &&
    chosenCandidates.every((candidate) => candidate.can_submit && !candidate.open_request_id &&
      (candidate.effective_status !== targetStatus || candidate.is_unconfirmed_alpha)),
  );
  const canReview = Boolean(selectedPeriod?.can_submit && selectedMonth && currentStatusFilter && targetStatus);

  function toggleDate(date: string) {
    setSelectedDates((current) => current.includes(date) ? current.filter((item) => item !== date) : [...current, date]);
  }

  function toggleAllVisibleDates(checked: boolean) {
    const selectableDates = new Set(selectableVisibleCandidates.map((candidate) => candidate.date));
    setSelectedDates((current) => checked
      ? [...new Set([...current, ...selectableDates])]
      : current.filter((date) => !selectableDates.has(date)));
  }

  function submitRequest() {
    if (!selectedPeriod || !targetStatus || !canCreate) return;
    createMutation.mutate({
      request_key: crypto.randomUUID(),
      class_id: selectedPeriod.class_id,
      school_year_id: selectedPeriod.school_year_id,
      semester: selectedPeriod.semester,
      reason: reason.trim(),
      items: chosenCandidates.map((candidate) => ({ date: candidate.date, status: targetStatus })),
    });
  }

  function reviewChanges() {
    if (!canReview || createMutation.isPending) return;
    if (currentStatusFilter !== "all" && currentStatusFilter === targetStatus) {
      toast.error("Status saat ini dan status tujuan sama. Pilih status tujuan yang berbeda sebelum meninjau.");
      return;
    }
    setHasReviewed(true);
  }

  const myRequestsPanel = (
    <section className="rounded-[1.6rem] border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 dark:!bg-[#101b2a] sm:rounded-[2rem] sm:p-5">
      <h2 className="font-semibold text-slate-950 dark:text-white">Pengajuan saya</h2>
      {ticketsQuery.isError ? <ErrorNotice message={ticketsQuery.error.message} onRetry={() => void ticketsQuery.refetch()} /> : ticketsQuery.isLoading ? <LoadingNotice /> : (ticketsQuery.data?.length ?? 0) === 0 ? <EmptyState icon={ClipboardList} compact role="status" title="Belum ada pengajuan" description="Pengajuan koreksi yang kamu kirim akan muncul di sini." className="mt-3 border-dashed dark:!bg-[#101b2a]" /> : (
        <div className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
          {ticketsQuery.data!.map((ticket) => (
            <div key={ticket.id} className="flex min-h-16 items-center gap-2 py-2">
              <button type="button" onClick={() => setSearchParams({ ticket: ticket.id })} className={`flex min-w-0 flex-1 items-center justify-between gap-3 rounded-xl px-2 py-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${activeTicketId === ticket.id ? "text-emerald-800 dark:text-emerald-200" : "text-slate-800 dark:text-slate-200"}`}>
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold">{ticket.class_name} · Semester {ticket.semester}</span>
                  <span className="mt-1 block text-xs text-slate-500">{ticket.approved_items} diterima · {ticket.pending_items} menunggu · {ticket.rejected_items} ditolak</span>
                </span>
                <span className={correctionTicketStatusBadgeClassName(ticket.status)}>{formatCorrectionTicketStatus(ticket.status)}</span>
              </button>
              <Button type="button" variant="ghost" size="icon" className={`${actionIconButtonClass("emerald")} shrink-0 focus-visible:ring-2 focus-visible:ring-emerald-500`} aria-label={`Lihat detail pengajuan ${ticket.class_name}, semester ${ticket.semester}`} onClick={() => setViewingTicketID(ticket.id)}>
                <Eye aria-hidden="true" />
              </Button>
            </div>
          ))}
        </div>
      )}
    </section>
  );

  return (
    <StudentShell>
      {() => (
        <div className="w-full min-w-0 space-y-5 pb-10">
          <header className="rounded-[1.6rem] border border-white/82 bg-[linear-gradient(135deg,#ffffff_0%,#f8fbf8_58%,#eaf8f1_100%)] p-4 shadow-[0_24px_70px_rgba(15,23,42,0.08)] dark:border-slate-800 dark:bg-slate-900 dark:!bg-[#101b2a] dark:bg-none sm:rounded-[2rem] sm:p-5">
            <Link to="/dashboard/student/history" className="group inline-flex min-h-10 items-center gap-2 rounded-xl px-2 text-sm font-semibold text-emerald-700 transition-[color,background-color,transform] duration-150 hover:bg-emerald-50 hover:text-emerald-800 active:scale-[0.97] active:bg-emerald-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 dark:text-emerald-300 dark:hover:bg-emerald-950/45 dark:hover:text-emerald-200 dark:active:bg-emerald-950/70">
              <ArrowLeft className="size-4 transition-transform duration-150 group-hover:-translate-x-0.5" aria-hidden="true" /> Kembali ke Histori Absensi
            </Link>
            <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-emerald-700 dark:text-emerald-300"><CalendarDays className="size-4" aria-hidden="true" /> Pengajuan koreksi absensi</p>
                <h1 className="mt-2 text-2xl font-semibold tracking-tight text-slate-950 dark:text-white sm:text-3xl">Koreksi tanggal kehadiran</h1>
                <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600 dark:text-slate-300">Pilih tanggal yang tercatat keliru atau belum tercatat. Walas akan meninjau setiap tanggal yang diajukan. Pengajuan baru tersedia setelah seluruh tanggal yang menunggu diputuskan.</p>
              </div>
            </div>
          </header>

          {periodsQuery.isError ? (
            <ErrorNotice message={periodsQuery.error.message} onRetry={() => void periodsQuery.refetch()} />
          ) : periodsQuery.isLoading ? (
            <LoadingNotice />
          ) : periods.length === 0 ? (
            <EmptyState icon={CalendarDays} size="section" title="Belum ada periode yang bisa dipilih" description="Rombel atau riwayat keanggotaan untuk akun ini belum tersedia di sistem." className="dark:!bg-[#101b2a]" />
          ) : (
            <section className="grid min-w-0 gap-5 xl:grid-cols-[minmax(0,1.1fr)_minmax(340px,0.9fr)]">
              <div className="contents xl:col-start-1 xl:flex xl:min-w-0 xl:flex-col xl:gap-5">
                {ticketsQuery.isError ? (
                  <ErrorNotice message={ticketsQuery.error.message} onRetry={() => void ticketsQuery.refetch()} />
                ) : !ticketsReady ? (
                  <LoadingNotice />
                ) : activeTickets.length > 0 ? (
                  <div className="order-1 xl:order-none">
                    <ActiveCorrectionRequestNotice tickets={activeTickets} />
                  </div>
                ) : (
                  <section className="order-1 space-y-4 rounded-[1.6rem] border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 dark:!bg-[#101b2a] sm:rounded-[2rem] sm:p-5 xl:order-none">
                  <div>
                    <h2 className="font-semibold text-slate-950 dark:text-white">Pilih periode dan tanggal</h2>
                    <p className="mt-1 text-sm text-slate-500">Hanya tanggal sebelum hari ini yang dapat dipilih.</p>
                  </div>
                    <>
                  <div className="grid min-w-0 gap-3 lg:grid-cols-2">
                    <FormField label="Rombel dan semester">
                      <RadixSelectField
                        id="correction-period"
                        triggerClassName={formSelectTriggerClassName}
                        value={selectedPeriodKey}
                        onValueChange={(value) => {
                          setSelectedPeriodKey(value);
                          setSelectedMonth("");
                          setCurrentStatusFilter("");
                          setTargetStatus("");
                          setSelectedDates([]);
                          setHasReviewed(false);
                        }}
                        options={periodOptions}
                        placeholder="Pilih rombel dan semester"
                        disabled={createMutation.isPending}
                      />
                    </FormField>
                    <FormField label="Bulan">
                      <RadixSelectField
                        id="correction-month"
                        value={selectedMonth}
                        onValueChange={(value) => {
                          setSelectedMonth(value);
                          setHasReviewed(false);
                        }}
                        options={monthOptions}
                        placeholder="Pilih bulan"
                        disabled={!selectedPeriod || createMutation.isPending}
                        triggerClassName={formSelectTriggerClassName}
                      />
                    </FormField>
                  </div>
                  <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2">
                    <FormField label="Status saat ini" hint="Pilih status awal yang ingin diubah.">
                      <RadixSelectField
                        id="correction-current-status-filter"
                        value={currentStatusFilter}
                        onValueChange={(value) => {
                          setCurrentStatusFilter(value as CandidateStatusFilter);
                          setHasReviewed(false);
                        }}
                        options={currentStatusOptions}
                        placeholder="Pilih status awal"
                        disabled={createMutation.isPending}
                        triggerClassName={formSelectTriggerClassName}
                      />
                    </FormField>
                    <FormField label="Status tujuan" hint="Status baru yang ingin dirubah">
                      <RadixSelectField
                        id="correction-target"
                        value={targetStatus}
                        onValueChange={(value) => {
                          setTargetStatus(value as AttendanceCorrectionStatus);
                          setHasReviewed(false);
                        }}
                        options={statusOptions}
                        placeholder="Pilih status tujuan"
                        disabled={createMutation.isPending}
                        triggerClassName={formSelectTriggerClassName}
                      />
                    </FormField>
                  </div>
                  {selectedPeriod && !selectedPeriod.can_submit ? <InlineNotice>{selectedPeriod.unavailable_reason || "Periode ini belum bisa diajukan."}</InlineNotice> : null}
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <p className="text-xs leading-5 text-slate-500 dark:text-slate-400">
                      {hasReviewed
                        ? "Daftar tanggal mengikuti pilihan di atas. Ubah kriteria untuk meninjau ulang."
                        : "Pilih bulan serta status awal dan tujuan untuk melihat tanggal yang bisa dikoreksi."}
                    </p>
                    {!hasReviewed ? (
                      <Button
                        type="button"
                        variant="success"
                        disabled={!canReview || createMutation.isPending}
                        onClick={reviewChanges}
                        className="min-h-10 w-full shrink-0 sm:w-auto"
                      >
                        <CalendarRange aria-hidden="true" />
                        Tinjau Perubahan
                      </Button>
                    ) : null}
                  </div>
                  {!hasReviewed && selectedDates.length > 0 ? (
                    <p className="text-xs leading-5 text-slate-500 dark:text-slate-400">
                      {selectedDates.length} tanggal pilihan sebelumnya tetap tersimpan. Tinjau ulang untuk melihatnya.
                    </p>
                  ) : null}
                  {hasReviewed ? (
                    <>
                      {candidatesQuery.isError ? <ErrorNotice message={candidatesQuery.error.message} onRetry={() => void candidatesQuery.refetch()} /> : null}
                      {candidatesQuery.isLoading ? <LoadingNotice /> : candidates.length === 0 ? (
                        <EmptyState icon={CalendarRange} compact role="status" title="Belum ada tanggal absensi yang bisa ditampilkan" description="Tanggal sekolah yang sudah lewat hanya dimunculkan jika rombel dan kalendernya dapat dipastikan. Jika catatan absensi sudah ada tetapi tidak terlihat, minta Walas memeriksa riwayat rombel pada Rapor Kelas." className="border-dashed dark:!bg-[#101b2a]" />
                      ) : visibleCandidates.length === 0 ? (
                        <EmptyState
                          icon={CalendarX}
                          compact
                          role="status"
                          title="Tidak ada tanggal yang cocok dengan pilihan ini"
                          description="Coba bulan atau status awal lain untuk melihat kandidat koreksi yang tersedia."
                          className="border-dashed dark:!bg-[#101b2a]"
                        />
                      ) : (
                        <>
                          <FormField label="Alasan Perubahan">
                            <Textarea
                              id="correction-reason"
                              maxLength={500}
                              required
                              value={reason}
                              onChange={(event) => setReason(event.target.value)}
                              rows={6}
                              disabled={createMutation.isPending}
                              className={`min-h-36 px-4 py-4 ${formControlSurfaceClassName} ${formControlPressClassName} dark:hover:!bg-emerald-950/35 dark:hover:!border-emerald-400 dark:hover:!shadow-[0_0_0_3px_rgba(52,211,153,0.14)]`}
                              placeholder="Contoh: hadir di sekolah, tetapi ponsel tidak dapat digunakan."
                            />
                          </FormField>
                          <label htmlFor="select-all-student-correction-dates" className={`inline-flex min-h-8 items-center gap-3 text-sm font-semibold text-slate-800 dark:text-slate-100 ${createMutation.isPending || selectableVisibleCandidates.length === 0 ? "cursor-not-allowed opacity-60" : "cursor-pointer"}`}>
                            <input
                              id="select-all-student-correction-dates"
                              type="checkbox"
                              checked={allSelectableVisibleDatesSelected}
                              disabled={createMutation.isPending || selectableVisibleCandidates.length === 0}
                              onChange={(event) => toggleAllVisibleDates(event.target.checked)}
                              aria-label="Pilih semua tanggal yang bisa diajukan"
                              className="size-4 shrink-0 cursor-pointer accent-primary focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/30 disabled:cursor-not-allowed"
                            />
                            Pilih semua
                          </label>
                          <div className="space-y-2" role="group" aria-label="Tanggal kandidat koreksi">
                            {visibleCandidates.map((candidate) => {
                              const alreadySame = candidate.effective_status === targetStatus && !candidate.is_unconfirmed_alpha;
                              const checked = selectedDates.includes(candidate.date);
                              const disabled = createMutation.isPending || (!checked && (
                                !candidate.can_submit || Boolean(candidate.open_request_id) || alreadySame
                              ));
                              return (
                                <div key={candidate.date} className={`flex min-w-0 flex-col gap-2 rounded-xl border p-3 transition-colors sm:flex-row sm:items-start ${disabled ? "border-slate-200 bg-slate-50/80 opacity-75 dark:border-slate-800 dark:bg-slate-900/50" : checked ? "border-emerald-300 bg-emerald-50/70 dark:border-emerald-800 dark:bg-emerald-950/30" : "border-slate-200 bg-white hover:border-emerald-300 dark:border-slate-800 dark:bg-slate-950"}`}>
                                  <label className={`flex min-w-0 flex-1 items-start gap-3 ${disabled ? "cursor-not-allowed" : "cursor-pointer"}`}>
                                    <input type="checkbox" checked={checked} disabled={disabled} onChange={() => toggleDate(candidate.date)} className="mt-1 size-4 shrink-0 cursor-pointer accent-primary focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/30 disabled:cursor-not-allowed" aria-label={`Pilih ${formatDate(candidate.date)}`} />
                                    <span className="min-w-0 flex-1">
                                      <span className="flex flex-wrap items-center justify-between gap-2">
                                        <span className="font-medium text-slate-900 dark:text-slate-100">{formatDate(candidate.date)}</span>
                                        <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${candidate.open_request_id ? "bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-200" : candidate.is_unconfirmed_alpha ? "bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-200" : "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300"}`}>
                                          {candidate.open_request_id
                                            ? "Pengajuan aktif"
                                            : candidate.is_unconfirmed_alpha
                                              ? "Alfa otomatis · perlu dicek"
                                              : candidate.source_kind === "belum_tercatat" || candidate.source_kind === "konflik_scope"
                                                ? "Perlu Dicek"
                                                : candidate.can_submit && candidate.effective_status !== targetStatus
                                                  ? `${formatCorrectionStatus(candidate.effective_status)} → ${formatCorrectionStatus(targetStatus)}`
                                                  : formatCorrectionStatus(candidate.effective_status)}
                                        </span>
                                      </span>
                                      <span className="mt-1 block text-xs leading-5 text-slate-500 dark:text-slate-400">Sumber: {formatCorrectionSource(candidate.source_kind)}{candidate.source_status ? ` · ${formatCorrectionStatus(candidate.source_status)}` : ""}</span>
                                      {candidate.block_reason ? <span className="mt-1 block text-xs text-amber-800 dark:text-amber-200">{candidate.block_reason}</span> : null}
                                      {alreadySame ? <span className="mt-1 block text-xs text-slate-500 dark:text-slate-400">Status sudah sesuai tujuan; ubah status tujuan untuk memilih tanggal ini.</span> : null}
                                    </span>
                                  </label>
                                  {candidate.open_request_id ? <button type="button" className="inline-flex min-h-10 shrink-0 items-center self-start rounded-lg px-2 text-left text-xs font-semibold text-emerald-700 underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 dark:text-emerald-300 sm:self-center" onClick={() => setSearchParams({ ticket: candidate.open_request_id! })}>Buka pengajuan aktif</button> : null}
                                </div>
                              );
                            })}
                          </div>
                        </>
                      )}
                      {candidates.length > 0 ? (
                        <>
                          <div className="flex flex-col gap-3 rounded-xl bg-slate-50 p-3 dark:bg-slate-900 sm:flex-row sm:items-center sm:justify-between">
                            <div aria-live="polite">
                              <p className="text-sm text-slate-600 dark:text-slate-300">{selectedDates.length} tanggal dipilih · akan diajukan sebagai {formatCorrectionStatus(targetStatus)}</p>
                              {hiddenSelectionCount > 0 ? <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{hiddenSelectionCount} pilihan di luar filter saat ini tetap ikut dihitung.</p> : null}
                              {alreadyAtTargetCount > 0 ? <p className="mt-1 text-xs text-amber-700 dark:text-amber-300">{alreadyAtTargetCount} pilihan sudah berstatus tujuan. Hapus pilihan atau ubah status tujuan.</p> : null}
                            </div>
                            <Button type="button" variant="success" disabled={!canCreate || createMutation.isPending || eligibleCount === 0} onClick={submitRequest} className="min-h-10 w-full sm:w-auto">
                              {createMutation.isPending ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : <Send aria-hidden="true" />}
                              Kirim pengajuan
                            </Button>
                          </div>
                          {selectedDates.length > 0 ? <p className="text-xs leading-5 text-slate-500">Sebelum dikirim: {chosenCandidates.map((candidate) => formatDate(candidate.date)).join("; ")}</p> : null}
                        </>
                      ) : null}
                    </>
                  ) : null}
                    </>
                  </section>
                )}

                {activeTicketId && detailQuery.data ? (
                  <div className="order-2 xl:order-none">
                    <CorrectionConversation
                      detail={detailQuery.data}
                      viewer="siswa"
                      onSend={async (body) => {
                        await commentMutation.mutateAsync({ id: activeTicketId, body });
                      }}
                      isSending={commentMutation.isPending}
                    />
                  </div>
                ) : null}

                <div className={`order-4 ${activeTicketId ? "xl:order-none" : "xl:hidden"}`}>
                  {myRequestsPanel}
                </div>
              </div>

              <div className="contents xl:col-start-2 xl:flex xl:min-w-0 xl:flex-col xl:gap-4">
                <div className={`order-3 xl:order-none ${activeTicketId ? "" : "hidden xl:block"}`}>
                  {activeTicketId ? detailQuery.isError ? <ErrorNotice message={detailQuery.error.message} onRetry={() => void detailQuery.refetch()} /> : detailQuery.isLoading ? <LoadingNotice /> : detailQuery.data ? <StudentTicketDetail detail={detailQuery.data} /> : null : <EmptyState icon={FileSearch} compact role="status" title="Pilih pengajuan untuk melihat detail" description="Tanggal, hasil tinjauan, dan pesan klarifikasi tampil terpisah dari histori absensi harian." className="border-dashed dark:!bg-[#101b2a]" />}
                </div>
                {!activeTicketId ? <div className="hidden xl:block">{myRequestsPanel}</div> : null}
              </div>
            </section>
          )}
          <PremiumModal
            open={Boolean(viewingTicketID)}
            onOpenChange={(open) => !open && setViewingTicketID("")}
            title="Detail pengajuan koreksi"
            description="Rincian tanggal, status, dan keputusan pengajuan absensimu."
            icon={ClipboardList}
            footerClassName="!bg-transparent px-4 py-3 dark:!bg-transparent sm:px-6 sm:py-4"
            footer={<div className="flex justify-end"><Button type="button" variant="secondary" className="h-12 min-w-24 rounded-[1.1rem] px-5" onClick={() => setViewingTicketID("")}>Tutup</Button></div>}
          >
            {viewingTicketQuery.isError ? (
              <ErrorState
                icon={AlertCircle}
                compact
                title="Detail pengajuan belum dapat dimuat"
                description={viewingTicketQuery.error.message}
                action={<Button type="button" variant="outline" size="sm" onClick={() => void viewingTicketQuery.refetch()} disabled={viewingTicketQuery.isFetching}>Coba lagi</Button>}
              />
            ) : viewingTicketQuery.isLoading ? (
              <LoadingNotice />
            ) : viewingTicketQuery.data ? (
              <StudentTicketDetail detail={viewingTicketQuery.data} />
            ) : null}
          </PremiumModal>
        </div>
      )}
    </StudentShell>
  );
}

function StudentTicketDetail({ detail }: { detail: AttendanceCorrectionTicketDetail }) {
  const rejectionReasons = [...new Set(
    detail.items
      .filter((item) => item.state === "ditolak")
      .map((item) => item.decision_note?.trim() ?? "")
      .filter(Boolean),
  )];

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-950 dark:!bg-[#101b2a]">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">{detail.ticket.school_year_name} · Semester {detail.ticket.semester}</p>
            <h2 className="mt-1 text-lg font-semibold text-slate-950 dark:text-white">{detail.ticket.class_name}</h2>
          </div>
          <span className={correctionTicketStatusBadgeClassName(detail.ticket.status)}>{formatCorrectionTicketStatus(detail.ticket.status)}</span>
        </div>
        <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-3 dark:border-slate-700 dark:bg-slate-900/45">
          <p className="text-sm leading-6 text-slate-700 dark:text-slate-200"><span className="font-semibold text-slate-900 dark:text-slate-100">Penjelasan Anda:</span> {detail.ticket.reason}</p>
        </div>
        {detail.ticket.source_reference ? <p className="mt-1 text-xs text-slate-500">Rujukan: {detail.ticket.source_reference}</p> : null}
        <div className="mt-3 grid grid-cols-1 gap-2 text-center text-xs min-[360px]:grid-cols-3">
          <CountCell label="Diterima" value={detail.ticket.approved_items} tone="success" />
          <CountCell label="Menunggu" value={detail.ticket.pending_items} tone="warning" />
          <CountCell label="Ditolak" value={detail.ticket.rejected_items} tone="danger" />
        </div>
        {rejectionReasons.length > 0 ? (
          <div className="mt-3 rounded-xl border border-rose-300/70 bg-rose-50/75 p-3 dark:border-rose-800/70 dark:bg-rose-950/30">
            <p className="text-xs font-semibold uppercase tracking-wide text-rose-800 dark:text-rose-200">Ringkasan alasan penolakan</p>
            <div className="mt-1.5 space-y-1.5">
              {rejectionReasons.map((reason) => (
                <p key={reason} className="break-words text-sm leading-6 text-rose-900 dark:text-rose-100">{reason}</p>
              ))}
            </div>
          </div>
        ) : null}
        <div className="mt-4 space-y-2">
          {detail.items.map((item) => (
            <div key={item.id} className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{formatDate(item.date)}</p>
                <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${item.state === "diterima" ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/45 dark:text-emerald-200" : item.state === "ditolak" ? "bg-rose-100 text-rose-800 dark:bg-rose-950/45 dark:text-rose-200" : "bg-amber-100 text-amber-900 dark:bg-amber-950/50 dark:text-amber-200"}`}>{formatCorrectionItemState(item.state)}</span>
              </div>
              <p className="mt-1 text-xs text-slate-500">Sumber: {formatCorrectionSource(item.source_kind)} · Status awal: {formatCorrectionStatus(item.source_status)} · Hasil koreksi: {formatCorrectionStatus(item.effective_status)}</p>
              <p className="mt-1 text-xs font-medium text-slate-700 dark:text-slate-300">Diajukan: {formatCorrectionStatus(item.requested_status)}</p>
            </div>
          ))}
        </div>
    </section>
  );
}

function CountCell({ label, value, tone }: { label: string; value: number; tone: "success" | "warning" | "danger" }) {
  const textTone = {
    success: "text-emerald-700 dark:text-emerald-300",
    warning: "text-amber-700 dark:text-amber-300",
    danger: "text-rose-700 dark:text-rose-300",
  }[tone];

  return <div className="min-w-0 rounded-lg bg-slate-50 px-1.5 py-2 dark:bg-slate-900 sm:px-2"><span className={`block text-base font-semibold tabular-nums ${textTone}`}>{value}</span><span className={`text-[11px] sm:text-xs ${textTone}`}>{label}</span></div>;
}

function LoadingNotice() {
  return <div className="flex min-h-24 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white text-sm text-slate-600 dark:border-slate-800 dark:bg-slate-950 dark:!bg-[#101b2a] dark:text-slate-300" role="status"><LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> Memuat data pengajuan…</div>;
}

function ErrorNotice({ message, onRetry }: { message: string; onRetry: () => void }) {
  return <ErrorState icon={AlertCircle} compact title="Data belum dapat dimuat" description={message} className="dark:!bg-rose-950/25" action={<Button type="button" variant="outline" size="sm" onClick={onRetry}>Coba lagi</Button>} />;
}

function ActiveCorrectionRequestNotice({ tickets }: { tickets: AttendanceCorrectionTicketSummary[] }) {
  const pendingDateCount = tickets.reduce((total, ticket) => total + ticket.pending_items, 0);
  const latestTicket = tickets[0];

  return (
    <div className="space-y-4 rounded-2xl border border-amber-200 bg-amber-50/70 p-4 dark:border-amber-900/70 dark:bg-amber-950/25" role="status">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-amber-100 text-amber-800 dark:bg-amber-900/60 dark:text-amber-200">
          <ClipboardList className="size-4" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h3 className="font-semibold text-slate-950 dark:text-white">Pengajuan masih diproses</h3>
          <p className="mt-1 text-sm leading-6 text-slate-700 dark:text-slate-300">
            {tickets.length === 1
              ? `Pengajuan ini memiliki ${pendingDateCount} tanggal yang masih menunggu keputusan.`
              : `Ada ${tickets.length} pengajuan yang masih memiliki ${pendingDateCount} tanggal menunggu keputusan.`}
          </p>
          {latestTicket ? (
            <p className="mt-2 text-xs font-medium text-slate-600 dark:text-slate-400">
              Pengajuan terbaru: {latestTicket.class_name} · {latestTicket.school_year_name} · Semester {latestTicket.semester}
            </p>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function InlineNotice({ children }: { children: ReactNode }) {
  return <p className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200"><AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />{children}</p>;
}

