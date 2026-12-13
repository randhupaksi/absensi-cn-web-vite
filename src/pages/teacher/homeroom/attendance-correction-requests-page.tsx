import { Button } from "@/components/ui/button";
import { PremiumModal } from "@/components/modals/premium-modal";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { formControlPressClassName, formControlSurfaceClassName } from "@/components/ui/form-field";
import { RadixSelectField } from "@/components/ui/radix-select";
import { Textarea } from "@/components/ui/textarea";
import { WalasShell } from "@/features/staff/components/homeroom-shell";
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
  addTeacherAttendanceCorrectionComment,
  TeacherAttendanceCorrectionDecisionError,
  decideTeacherAttendanceCorrectionRequest,
  getTeacherAttendanceCorrectionRequest,
  getTeacherAttendanceCorrectionRequests,
  TeacherAttendanceCorrectionRequestLookupError,
} from "@/services/attendance-correction.service";
import type {
  AttendanceCorrectionTicketDetail,
  AttendanceCorrectionTicketItem,
  AttendanceCorrectionTicketSummary,
} from "@/types/attendance-correction";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowRightLeft,
  BadgeCheck,
  Check,
  Clock3,
  Eye,
  FileClock,
  FileSearch,
  ListFilter,
  LoaderCircle,
  MessageSquareText,
  ShieldAlert,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { toast } from "sonner";

const EMPTY_TICKETS: AttendanceCorrectionTicketSummary[] = [];

function formatDate(value: string) {
  const date = new Date(`${value}T00:00:00+07:00`);
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat("id-ID", { dateStyle: "full", timeZone: "Asia/Jakarta" }).format(date);
}

function decisionSnapshot(detail: AttendanceCorrectionTicketDetail) {
  return JSON.stringify({
    version: detail.ticket.version,
    items: [...detail.items]
      .sort((left, right) => left.id.localeCompare(right.id))
      .map(({ id, state, source_status, effective_status, requested_status }) => ({
        id, state, source_status, effective_status, requested_status,
      })),
  });
}

export function WalasAttendanceCorrectionRequestsPage() {
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const [statusFilter, setStatusFilter] = useState("");
  const [selectedItemIDs, setSelectedItemIDs] = useState<string[]>([]);
  const [showRejectionReason, setShowRejectionReason] = useState(false);
  const [rejectionReason, setRejectionReason] = useState("");
  const [preview, setPreview] = useState<string[] | null>(null);
  const [previewSnapshot, setPreviewSnapshot] = useState<string | null>(null);
  const [isCheckingFreshness, setIsCheckingFreshness] = useState(false);
  const [decisionConflictMessage, setDecisionConflictMessage] = useState<string | null>(null);
  const [unavailableRequest, setUnavailableRequest] = useState(false);
  const [isConversationOpen, setIsConversationOpen] = useState(false);
  const rejectionTriggerRef = useRef<HTMLButtonElement>(null);
  const rejectionHeadingRef = useRef<HTMLHeadingElement>(null);
  const wasRejectionOpenRef = useRef(false);
  const pendingMobileTicketScrollRef = useRef("");
  const ticketReviewRef = useRef<HTMLElementTagNameMap["section"]>(null);
  const activeID = searchParams.get("request_id") ?? "";
  const activeIDRef = useRef(activeID);
  const listQuery = useQuery({
    queryKey: ["teacher-attendance-correction-requests", statusFilter],
    queryFn: () => getTeacherAttendanceCorrectionRequests(statusFilter),
    staleTime: 0,
    refetchInterval: 15_000,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
  });
  const tickets = listQuery.data ?? EMPTY_TICKETS;
  const emptyListCheckQuery = useQuery({
    queryKey: ["teacher-attendance-correction-requests-empty-check"],
    queryFn: () => getTeacherAttendanceCorrectionRequests(""),
    enabled: Boolean(statusFilter) && listQuery.isSuccess && tickets.length === 0,
    staleTime: 0,
    refetchInterval: 15_000,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
  });
  const hasNoTickets = listQuery.isSuccess && !listQuery.isFetching && tickets.length === 0 && (
    !statusFilter || (emptyListCheckQuery.isSuccess && !emptyListCheckQuery.isFetching && emptyListCheckQuery.data.length === 0)
  );
  const filteredTicketsEmpty = listQuery.isSuccess && !listQuery.isFetching && tickets.length === 0 && Boolean(statusFilter) &&
    emptyListCheckQuery.isSuccess && !emptyListCheckQuery.isFetching && emptyListCheckQuery.data.length > 0;
  const detailQuery = useQuery({
    queryKey: ["teacher-attendance-correction-request", activeID],
    queryFn: () => getTeacherAttendanceCorrectionRequest(activeID),
    enabled: Boolean(activeID),
    refetchInterval: 10_000,
    refetchOnReconnect: true,
    refetchOnWindowFocus: true,
    retry: (failureCount, error) => {
      if (isUnavailableRequestError(error)) return false;
      return failureCount < 3;
    },
  });
  useSupportTicketLive({
    liveToken: detailQuery.data?.live_token,
    enabled: Boolean(activeID),
    scopeKey: activeID,
    onTicketUpdated: () => {
      void queryClient.invalidateQueries({ queryKey: ["teacher-attendance-correction-request", activeID] });
      void queryClient.invalidateQueries({ queryKey: ["teacher-attendance-correction-requests"] });
    },
    onRenew: () => {
      void queryClient.invalidateQueries({ queryKey: ["teacher-attendance-correction-request", activeID] });
    },
  });
  const showUnavailableRequest = unavailableRequest || (
    detailQuery.isError && isUnavailableRequestError(detailQuery.error)
  );
  const detail = detailQuery.data;
  const pendingItems = useMemo(() => detail?.items.filter((item) => item.state === "menunggu") ?? [], [detail?.items]);
  const pendingCount = pendingItems.length;
  const pendingSignature = pendingItems.map((item) => item.id).join("|");
  const hasAutomaticAlphaReview = pendingItems.some((item) => item.source_kind === "alfa_otomatis");

  useEffect(() => {
    if (!activeID || !detailQuery.isError || !isUnavailableRequestError(detailQuery.error)) return;
    setUnavailableRequest(true);
    setSearchParams((current) => {
      if (current.get("request_id") !== activeID) return current;
      const next = new URLSearchParams(current);
      next.delete("request_id");
      return next;
    }, { replace: true });
  }, [activeID, detailQuery.error, detailQuery.isError, setSearchParams]);

  useEffect(() => {
    activeIDRef.current = activeID;
    setSelectedItemIDs([]); setShowRejectionReason(false); setPreview(null); setPreviewSnapshot(null); setRejectionReason("");
  }, [activeID, pendingSignature]);

  useEffect(() => {
    setDecisionConflictMessage(null);
  }, [activeID]);

  useEffect(() => {
    setIsConversationOpen(false);
  }, [activeID]);

  useEffect(() => {
    const requestedID = pendingMobileTicketScrollRef.current;
    if (!requestedID || requestedID !== activeID || detail?.ticket.id !== requestedID) return;

    pendingMobileTicketScrollRef.current = "";
    if (!window.matchMedia("(max-width: 1023px)").matches) return;

    const frame = window.requestAnimationFrame(() => {
      ticketReviewRef.current?.scrollIntoView({
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
        block: "start",
      });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [activeID, detail]);

  useEffect(() => {
    if (showRejectionReason) rejectionHeadingRef.current?.focus();
    else if (wasRejectionOpenRef.current) rejectionTriggerRef.current?.focus();
    wasRejectionOpenRef.current = showRejectionReason;
  }, [showRejectionReason]);

  const commentMutation = useMutation({
    mutationFn: ({ id, body }: { id: string; body: string }) => addTeacherAttendanceCorrectionComment(id, { request_key: crypto.randomUUID(), body }),
    onSuccess: (updated) => queryClient.setQueryData(["teacher-attendance-correction-request", updated.ticket.id], updated),
    onError: (error: Error) => toast.error(error.message),
  });
  const decisionMutation = useMutation({
    mutationFn: ({ detail: target, approve, reject }: { detail: AttendanceCorrectionTicketDetail; approve: string[]; reject: string[] }) => decideTeacherAttendanceCorrectionRequest(target.ticket.id, {
      request_key: crypto.randomUUID(), expected_version: target.ticket.version, approve_item_ids: approve,
      reject_items: reject.map((id) => ({ item_id: id, reason: rejectionReason.trim() })),
    }),
    onSuccess: async (updated) => {
      queryClient.setQueryData(["teacher-attendance-correction-request", updated.ticket.id], updated);
      await queryClient.invalidateQueries({ queryKey: ["teacher-attendance-correction-requests"] });
      setSelectedItemIDs([]); setShowRejectionReason(false); setPreview(null); setPreviewSnapshot(null); setRejectionReason(""); setDecisionConflictMessage(null);
      toast.success("Keputusan tanggal tersimpan.");
    },
    onError: async (error: Error) => {
      setPreview(null);
      setPreviewSnapshot(null);
      if (error instanceof TeacherAttendanceCorrectionDecisionError && error.status === 409) {
        setSelectedItemIDs([]);
        const [detailResult] = await Promise.all([detailQuery.refetch(), listQuery.refetch()]);
        const refreshed = detailResult.isSuccess && Boolean(detailResult.data);
        const message = refreshed
          ? "Data pengajuan atau absensi berubah saat ditinjau. Keputusan belum tersimpan; detail terbaru sudah dimuat. Periksa kembali tanggal yang masih menunggu sebelum memutuskan."
          : "Data pengajuan atau absensi berubah saat ditinjau. Keputusan belum tersimpan dan detail terbaru belum berhasil dimuat. Muat ulang detail sebelum melanjutkan.";
        setDecisionConflictMessage(message);
        toast.error(refreshed ? "Keputusan belum disimpan. Periksa detail terbaru." : "Keputusan belum disimpan. Detail terbaru gagal dimuat.");
        return;
      }
      toast.error(error.message);
      void detailQuery.refetch();
      void listQuery.refetch();
    },
  });

  const selectedPendingIDs = useMemo(
    () => selectedItemIDs.filter((id) => pendingItems.some((item) => item.id === id)),
    [pendingItems, selectedItemIDs],
  );
  const allPendingSelected = pendingCount > 0 && selectedPendingIDs.length === pendingCount;
  const canApprove = selectedPendingIDs.length > 0;
  const canReject = pendingCount > 0 && rejectionReason.trim().length >= 3;
  const isDecisionBusy = decisionMutation.isPending || isCheckingFreshness;

  function setActive(id: string) {
    activeIDRef.current = id;
    setUnavailableRequest(false);
    setDecisionConflictMessage(null);
    setSearchParams((current) => { const next = new URLSearchParams(current); next.set("request_id", id); return next; });
  }

  function clearActive() {
    activeIDRef.current = "";
    pendingMobileTicketScrollRef.current = "";
    setIsConversationOpen(false);
    setUnavailableRequest(false);
    setDecisionConflictMessage(null);
    setSelectedItemIDs([]);
    setPreview(null);
    setPreviewSnapshot(null);
    setShowRejectionReason(false);
    setRejectionReason("");
    setSearchParams((current) => {
      const next = new URLSearchParams(current);
      next.delete("request_id");
      return next;
    });
  }

  function openTicketFromEye(id: string) {
    pendingMobileTicketScrollRef.current = window.matchMedia("(max-width: 1023px)").matches ? id : "";
    setActive(id);
  }

  function scrollToTicketList() {
    document.getElementById("teacher-correction-ticket-list")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function toggle(values: string[], setValues: (next: string[]) => void, id: string) {
    setValues(values.includes(id) ? values.filter((value) => value !== id) : [...values, id]);
  }

  async function submitDecision(
    target: AttendanceCorrectionTicketDetail,
    approve: string[],
    reject: string[],
    reviewedSnapshot = decisionSnapshot(target),
  ) {
    if (isCheckingFreshness || decisionMutation.isPending) return;
    const targetID = target.ticket.id;
    setIsCheckingFreshness(true);
    try {
      const latest = await queryClient.fetchQuery({
        queryKey: ["teacher-attendance-correction-request", targetID],
        queryFn: () => getTeacherAttendanceCorrectionRequest(targetID),
        staleTime: 0,
        retry: false,
      });
      if (activeIDRef.current !== targetID) return;
      const latestPendingIDs = new Set(latest.items.filter((item) => item.state === "menunggu").map((item) => item.id));
      const selectedIDs = [...approve, ...reject];
      if (decisionSnapshot(latest) !== reviewedSnapshot || selectedIDs.some((id) => !latestPendingIDs.has(id))) {
        setSelectedItemIDs([]);
        setPreview(null);
        setPreviewSnapshot(null);
        await listQuery.refetch();
        const message = "Tiket berubah sejak terakhir ditinjau. Detail terbaru sudah dimuat; periksa kembali tanggal yang masih menunggu sebelum mengirim keputusan.";
        setDecisionConflictMessage(message);
        toast.info("Tiket diperbarui. Periksa detail terbaru sebelum melanjutkan.");
        return;
      }
      setDecisionConflictMessage(null);
      decisionMutation.mutate({ detail: latest, approve, reject });
    } catch {
      if (activeIDRef.current !== targetID) return;
      setSelectedItemIDs([]);
      setPreview(null);
      setPreviewSnapshot(null);
      setDecisionConflictMessage("Detail terbaru belum berhasil dimuat. Keputusan belum dikirim; muat ulang detail sebelum melanjutkan.");
      toast.error("Keputusan belum dikirim karena detail terbaru tidak dapat dimuat.");
    } finally {
      setIsCheckingFreshness(false);
    }
  }

  function commitPreview() {
    if (!detail || !preview) return;
    void submitDecision(detail, preview, [], previewSnapshot ?? decisionSnapshot(detail));
  }

  return (
    <WalasShell>
      {() => (
        <div className="w-full min-w-0 space-y-5 pb-10">
          <header className="relative overflow-hidden rounded-[30px] border border-white/75 bg-[linear-gradient(180deg,rgba(255,255,255,0.96)_0%,rgba(250,253,252,0.94)_52%,rgba(245,252,249,0.96)_100%)] p-4 sm:p-5 lg:p-6">
            <nav aria-label="Jenis pengajuan Walas" className="mb-5 flex w-full max-w-full items-center gap-1 rounded-2xl border border-slate-200/80 bg-white/75 p-1 sm:mb-6 sm:w-fit sm:rounded-full dark:border-slate-700 dark:bg-slate-900/80">
              <Link to="/dashboard/teacher/homeroom/submissions" className="inline-flex min-h-10 min-w-0 flex-1 items-center justify-center rounded-full px-3 text-center text-sm font-semibold text-slate-600 transition-colors hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 sm:flex-none sm:px-4 dark:text-slate-300 dark:hover:bg-slate-800">Izin dan Sakit</Link>
              <Link to="/dashboard/teacher/homeroom/submissions?tab=attendance-corrections" aria-current="page" className="inline-flex min-h-10 min-w-0 flex-1 items-center justify-center rounded-full bg-emerald-100 px-3 text-center text-sm font-semibold text-emerald-900 shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 sm:flex-none sm:px-4 dark:bg-emerald-950/50 dark:text-emerald-200">Koreksi Absensi</Link>
            </nav>
            <div className="relative flex flex-col gap-5 border-b border-slate-200/80 pb-5 sm:gap-6">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                <div className="min-w-0 space-y-3">
                  <p className="inline-flex items-center gap-2 rounded-full border border-emerald-200/70 bg-white/82 px-3.5 py-2 text-[11px] font-semibold uppercase tracking-[0.22em] text-emerald-800 shadow-[0_10px_24px_rgba(16,185,129,0.08)] dark:border-emerald-800 dark:bg-slate-900 dark:text-emerald-200">
                    <FileClock className="size-3.5" aria-hidden="true" /> Antrean Walas
                  </p>
                  <div className="space-y-2">
                    <h1 className="text-[clamp(1.65rem,8vw,2rem)] font-semibold leading-tight tracking-[-0.04em] text-slate-950 dark:text-slate-100 sm:text-[2.35rem]">Koreksi Absensi</h1>
                    <p className="max-w-2xl text-[15px] leading-7 text-slate-600 dark:text-slate-300 sm:text-base">Tinjau tiap tanggal, klarifikasi melalui percakapan tiket, lalu pilih keputusan yang sudah diperiksa.</p>
                  </div>
                </div>
                <div className="flex items-center gap-3 rounded-[22px] border border-slate-200/75 bg-white/76 px-4 py-4 text-sm text-amber-900 shadow-[0_10px_24px_rgba(15,23,42,0.04)] dark:border-slate-700 dark:bg-slate-900 dark:text-amber-200">
                  <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
                    <Clock3 className="size-4" aria-hidden="true" />
                  </span>
                  <span><span className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">Perlu ditinjau</span><span className="mt-0.5 block font-semibold">{tickets.filter((ticket) => ticket.pending_items > 0).length} tiket menunggu</span></span>
                  <Button type="button" variant="outline" size="icon" className="ml-auto h-10 w-10 shrink-0 rounded-xl lg:hidden" aria-label="Lihat daftar tiket" title="Lihat daftar tiket" disabled={tickets.length === 0} onClick={scrollToTicketList}>
                    <ArrowDown className="size-4" aria-hidden="true" />
                  </Button>
                </div>
              </div>
            </div>
          </header>

          {hasNoTickets && !showUnavailableRequest ? (
            <EmptyState
              icon={FileClock}
              size="section"
              role="status"
              title="Belum ada pengajuan koreksi"
              description="Pengajuan siswa pada assignment Walas aktif akan muncul di sini. Walas juga bisa mencatat koreksi tanggal secara langsung dari Rapor Kelas."
              className="dark:!bg-[#162433]"
              action={(
                <Button nativeButton={false} variant="success" size="pill" render={<Link to="/dashboard/teacher/reports/class" />}>
                  Buka Rapor Kelas <ArrowRight className="size-4" aria-hidden="true" />
                </Button>
              )}
            />
          ) : (
          <div className="grid min-w-0 gap-5 xl:grid-cols-[minmax(280px,0.72fr)_minmax(0,1.28fr)]">
            <section id="teacher-correction-ticket-list" className="h-fit min-w-0 scroll-mt-6 self-start rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-950 sm:p-5">
              <div>
                <h2 className="font-semibold text-slate-950 dark:text-white">Daftar tiket</h2>
                <p className="mt-1 text-xs text-slate-500">Hanya pengajuan pada assignment Walas aktif.</p>
              </div>
              <label htmlFor="correction-ticket-status" className="mb-1.5 mt-4 block text-sm font-medium text-slate-700 dark:text-slate-200">Filter status</label>
              <RadixSelectField id="correction-ticket-status" value={statusFilter || "semua"} onValueChange={(value) => setStatusFilter(value === "semua" ? "" : value)} options={[
                { value: "semua", label: "Semua status" }, { value: "menunggu", label: "Menunggu" }, { value: "sebagian", label: "Sebagian diproses" }, { value: "diterima", label: "Diterima" }, { value: "ditolak", label: "Ditolak" }, { value: "selesai", label: "Selesai" },
              ]} placeholder="Semua status" />
              {listQuery.isError ? <InlineError message={listQuery.error.message} onRetry={() => void listQuery.refetch()} /> : listQuery.isLoading || (listQuery.isFetching && tickets.length === 0) ? <Loading /> : tickets.length === 0 ? (
                hasNoTickets ? <div className="mt-4"><Empty icon={FileClock} title="Belum ada tiket" description="Pengajuan pada assignment Walas aktif akan muncul di sini." /></div> : emptyListCheckQuery.isFetching ? <div className="mt-4"><Loading /></div> : emptyListCheckQuery.isError ? <div className="mt-4"><InlineError message={emptyListCheckQuery.error.message} onRetry={() => void emptyListCheckQuery.refetch()} /></div> : filteredTicketsEmpty ? (
                  <div className="mt-4 space-y-3">
                    <Empty icon={ListFilter} title="Tidak ada tiket pada filter ini" description="Coba status lain atau tampilkan semua status untuk melihat tiket yang tersedia." />
                    <Button type="button" variant="outline" className="min-h-10 w-full" onClick={() => setStatusFilter("")}>Tampilkan semua status</Button>
                  </div>
                ) : <div className="mt-4"><Empty icon={FileClock} title="Tidak ada tiket dengan status ini" description="Ubah filter status untuk melihat tiket lain." /></div>
              ) : (
                <div className="mt-4 space-y-2.5">
                  {tickets.map((ticket) => {
                    const isActiveTicket = activeID === ticket.id;
                    return (
                      <article key={ticket.id} className={`group relative overflow-hidden rounded-2xl border bg-white transition-[border-color,box-shadow] duration-150 dark:bg-slate-950/20 ${isActiveTicket ? "border-emerald-500/75" : "border-slate-200 dark:border-slate-700 group-hover:border-emerald-300 dark:group-hover:border-emerald-700"}`}>
                        <button
                          type="button"
                          aria-current={isActiveTicket ? "true" : undefined}
                          aria-label={`Tinjau pengajuan dari ${ticket.student_name || "Siswa"}`}
                          onClick={() => { pendingMobileTicketScrollRef.current = ""; setActive(ticket.id); }}
                          className="absolute inset-0 z-0 cursor-pointer rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-emerald-500"
                        />
                        <div className="relative z-10 min-w-0 p-3.5">
                          <div className="mb-1 flex items-center justify-between gap-2">
                            <span className={`pointer-events-none ${correctionTicketStatusBadgeClassName(ticket.status)}`}>{formatCorrectionTicketStatus(ticket.status)}</span>
                            <div className="pointer-events-none flex shrink-0 items-center">
                              <Button
                                type="button"
                                variant="outline"
                                size="icon"
                                className={`pointer-events-auto h-10 w-10 rounded-full border shadow-none transition-[border-color,background-color,color,transform,box-shadow] active:translate-y-0 active:scale-[0.94] ${isActiveTicket ? "!border-rose-500/75 !bg-rose-500/20 !text-rose-700 hover:-translate-y-px hover:!border-rose-500 hover:!bg-rose-500/30 hover:!text-rose-800 hover:shadow-[0_8px_18px_rgba(244,63,94,0.16)] focus-visible:!border-rose-500 focus-visible:ring-rose-400/40 active:!bg-rose-500/35 dark:!border-rose-400/65 dark:!bg-rose-400/20 dark:!text-rose-200 dark:hover:!border-rose-300 dark:hover:!bg-rose-400/30 dark:hover:!text-rose-100 dark:focus-visible:!border-rose-300 dark:focus-visible:ring-rose-400/30 dark:active:!bg-rose-400/35" : "border-emerald-400/55 bg-emerald-500/10 text-emerald-700 hover:-translate-y-px hover:border-emerald-400 hover:bg-emerald-500/20 hover:text-emerald-800 hover:shadow-[0_8px_18px_rgba(16,185,129,0.18)] focus-visible:border-emerald-400 focus-visible:ring-emerald-400/40 dark:border-emerald-400/40 dark:bg-emerald-400/10 dark:text-emerald-300 dark:hover:border-emerald-300 dark:hover:bg-emerald-400/20 dark:hover:text-emerald-100 dark:focus-visible:border-emerald-300 dark:focus-visible:ring-emerald-400/30"}`}
                                aria-label={isActiveTicket ? `Tutup detail tiket ${ticket.student_name || "Siswa"}` : `Lihat tiket ${ticket.student_name || "Siswa"}`}
                                aria-pressed={isActiveTicket}
                                onClick={() => isActiveTicket ? clearActive() : openTicketFromEye(ticket.id)}
                              >
                                {isActiveTicket ? <X className="size-4" aria-hidden="true" /> : <Eye className="size-4" aria-hidden="true" />}
                              </Button>
                            </div>
                          </div>
                          <p className="pointer-events-none break-words text-sm font-semibold leading-5 text-slate-900 dark:text-slate-100">{ticket.student_name || "Siswa"}</p>
                          <p className="pointer-events-none mt-1 truncate text-xs text-slate-500">{ticket.class_name} · {ticket.school_year_name} · S{ticket.semester}</p>
                          <p className="pointer-events-none mt-2 text-xs text-slate-500">{ticket.approved_items} diterima · {ticket.pending_items} menunggu · {ticket.rejected_items} ditolak</p>
                          <p className="pointer-events-none mt-1 line-clamp-2 text-xs leading-5 text-slate-600 dark:text-slate-400">{ticket.reason}</p>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>

            <section ref={ticketReviewRef} className="min-w-0 scroll-mt-24 space-y-4">
              {showUnavailableRequest ? (
                <EmptyState
                  icon={FileSearch}
                  size="section"
                  role="status"
                  title="Pengajuan tidak tersedia"
                  description="Tautan ini tidak valid atau pengajuan tidak dapat diakses. Pilih tiket lain dari daftar tiket."
                  action={(
                    <Button type="button" variant="outline" size="pill" onClick={() => { setUnavailableRequest(false); scrollToTicketList(); }}>
                      <ArrowLeft className="size-4" aria-hidden="true" /> Kembali ke daftar tiket
                    </Button>
                  )}
                />
              ) : !activeID ? <Empty icon={FileSearch} title="Pilih tiket untuk ditinjau" description="Status sumber dan koreksi efektif per tanggal akan tampil setelah tiket dipilih." /> : detailQuery.isError ? <InlineError message={detailQuery.error.message} onRetry={() => void detailQuery.refetch()} /> : detailQuery.isLoading || !detail ? <Loading /> : (
                <>
                  <TicketReview detail={detail} onOpenConversation={() => setIsConversationOpen(true)} />
                  <section className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-950/40 sm:p-5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div><h2 className="font-semibold text-slate-950 dark:text-white">{showRejectionReason ? "Tolak permintaan" : "Keputusan per tanggal"}</h2><p className="mt-1 text-sm text-slate-500">{showRejectionReason ? `Semua ${pendingCount} tanggal yang masih menunggu akan ditolak.` : pendingCount > 0 ? `Pilih tanggal yang akan disetujui. “Tolak permintaan” menolak semua ${pendingCount} tanggal yang masih menunggu.` : "Semua tanggal pada tiket ini sudah diproses."}</p></div>
                      {hasAutomaticAlphaReview ? <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/70 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200"><ShieldAlert className="size-3.5" aria-hidden="true" /> Alfa otomatis perlu dicek</span> : null}
                    </div>
                    {decisionConflictMessage ? <div className="mt-4 flex items-start gap-2 rounded-xl border border-amber-300/80 bg-amber-50 px-3.5 py-3 text-sm leading-6 text-amber-900 dark:border-amber-800 dark:bg-amber-950/35 dark:text-amber-100" role="alert"><AlertCircle className="mt-1 size-4 shrink-0" aria-hidden="true" /><p>{decisionConflictMessage}</p></div> : null}
                    {pendingItems.length > 0 ? (
                      <>
                        {!showRejectionReason ? <div className="mt-4">
                          <label htmlFor="select-all-correction-items" className={`inline-flex min-h-8 items-center gap-3 text-sm font-semibold text-slate-800 dark:text-slate-100 ${preview || isDecisionBusy ? "cursor-not-allowed opacity-60" : "cursor-pointer"}`}>
                            <input
                              id="select-all-correction-items"
                              type="checkbox"
                              checked={allPendingSelected}
                              disabled={Boolean(preview) || isDecisionBusy || showRejectionReason}
                              onChange={(event) => setSelectedItemIDs(event.target.checked ? pendingItems.map((item) => item.id) : [])}
                              aria-label="Pilih semua tanggal yang menunggu"
                              className="size-4 shrink-0 cursor-pointer accent-primary focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/30 disabled:cursor-not-allowed"
                            />
                            Pilih semua
                          </label>
                        </div> : null}
                        <div className="mt-4 space-y-2">
                          {pendingItems.map((item) => {
                            const checked = selectedPendingIDs.includes(item.id);
                            const checkboxID = `correction-item-${item.id}`;
                            const interactionLocked = Boolean(preview) || isDecisionBusy || showRejectionReason;
                            const itemDetails = (
                              <>
                                <span className="block text-sm font-semibold text-slate-900 dark:text-slate-100">{formatDate(item.date)}</span>
                                <span className="mt-1.5 block text-xs leading-5 text-slate-600 dark:text-slate-400">
                                  Status sumber: {formatCorrectionStatus(item.source_status)} · Koreksi efektif saat diajukan: {formatCorrectionStatus(item.effective_status)} · Tujuan: {formatCorrectionStatus(item.requested_status)}
                                </span>
                              </>
                            );
                            return (
                              <div key={item.id} className={`flex min-w-0 items-start rounded-2xl border p-3.5 transition-[border-color,background-color] duration-150 ${showRejectionReason ? "" : "gap-3"} ${checked ? "border-emerald-400/75 bg-white dark:bg-slate-950/25" : `border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-950/20 ${interactionLocked ? "" : "hover:border-emerald-300 dark:hover:border-emerald-800"}`}`}>
                                {!showRejectionReason ? <>
                                  <input
                                    id={checkboxID}
                                    type="checkbox"
                                    checked={checked}
                                    disabled={interactionLocked}
                                    onChange={() => toggle(selectedItemIDs, setSelectedItemIDs, item.id)}
                                    aria-label={`Pilih ${formatDate(item.date)}`}
                                    className="mt-1 size-4 shrink-0 cursor-pointer accent-primary focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/30 disabled:cursor-not-allowed"
                                  />
                                  <label htmlFor={checkboxID} className={`min-w-0 flex-1 ${interactionLocked ? "cursor-not-allowed" : "cursor-pointer"}`}>
                                    {itemDetails}
                                  </label>
                                </> : <div className="min-w-0 flex-1">{itemDetails}</div>}
                              </div>
                            );
                          })}
                        </div>
                        {!showRejectionReason ? (
                          <div className="mt-4 flex flex-col gap-3 border-t border-slate-200 pt-4 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
                            <p className="text-sm text-slate-600 dark:text-slate-300">{selectedPendingIDs.length} tanggal dipilih untuk disetujui</p>
                            <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-row sm:justify-end">
                              <Button
                                type="button"
                                variant="outline"
                                size="pill"
                                className="min-h-11 h-auto w-full whitespace-normal rounded-full border-rose-300 bg-white px-3 py-2 text-center leading-tight text-rose-700 hover:!border-rose-400 hover:!bg-rose-50 hover:!text-rose-900 active:!border-rose-500 active:!bg-rose-100 active:!text-rose-900 focus-visible:!border-rose-400 focus-visible:!ring-rose-400/40 dark:border-rose-800 dark:bg-slate-900 dark:text-rose-300 dark:hover:!border-rose-600 dark:hover:!bg-rose-950/35 dark:hover:!text-rose-200 dark:active:!border-rose-500 dark:active:!bg-rose-950/55 dark:active:!text-rose-100 dark:focus-visible:!border-rose-500 dark:focus-visible:!ring-rose-400/30 sm:w-auto sm:px-5"
                                disabled={isDecisionBusy}
                                ref={rejectionTriggerRef}
                                aria-expanded={showRejectionReason}
                                aria-controls="correction-rejection-form"
                              onClick={() => { setDecisionConflictMessage(null); setPreview(null); setPreviewSnapshot(null); setSelectedItemIDs([]); setRejectionReason(""); setShowRejectionReason(true); }}
                              >
                                Tolak permintaan
                              </Button>
                              <Button
                                type="button"
                                variant="success"
                                size="pill"
                                className="min-h-11 h-auto w-full whitespace-normal rounded-full px-3 py-2 text-center leading-tight sm:w-auto sm:px-5"
                                disabled={!canApprove || isDecisionBusy}
                                onClick={() => { setDecisionConflictMessage(null); setPreview([...selectedPendingIDs]); setPreviewSnapshot(detail ? decisionSnapshot(detail) : null); }}
                              >
                                Setujui
                              </Button>
                            </div>
                          </div>
                        ) : (
                          <div className="mt-4 border-t border-rose-200/80 pt-4 dark:border-rose-900/50">
                            <p className="text-sm font-medium text-rose-800 dark:text-rose-200">Semua {pendingCount} tanggal yang masih menunggu akan ditolak.</p>
                          </div>
                        )}
                        {showRejectionReason ? (
                          <section id="correction-rejection-form" className="mt-4 rounded-2xl border border-rose-200 bg-white p-4 dark:border-rose-900/60 dark:bg-slate-900/55 sm:p-5" aria-labelledby="correction-rejection-title">
                            <h3 id="correction-rejection-title" ref={rejectionHeadingRef} tabIndex={-1} className="font-semibold text-slate-900 outline-none dark:text-slate-100">Alasan penolakan</h3>
                            <p className="mt-1 text-sm leading-6 text-slate-600 dark:text-slate-300">Alasan ini akan dicatat untuk seluruh tanggal menunggu. Tanggal yang sudah diproses tidak berubah.</p>
                            <label htmlFor="correction-rejection-reason" className="mt-4 block text-sm font-medium text-slate-800 dark:text-slate-200">Alasan</label>
                            <Textarea
                              id="correction-rejection-reason"
                              value={rejectionReason}
                              onChange={(event) => setRejectionReason(event.target.value)}
                              disabled={isDecisionBusy}
                              maxLength={500}
                              rows={3}
                              className={`mt-2 block min-h-28 rounded-[1.1rem] px-4 py-3 ${formControlSurfaceClassName} ${formControlPressClassName}`}
                              placeholder="Jelaskan alasan permintaan ini ditolak."
                            />
                            <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">Alasan minimal 3 karakter.</p>
                            <div className="mt-4 grid grid-cols-2 gap-2 border-t border-rose-200/80 pt-4 dark:border-rose-900/50 sm:flex sm:justify-end">
                              <Button type="button" variant="secondary" size="pill" className="h-12 w-full rounded-full px-3 sm:w-auto sm:px-5" disabled={isDecisionBusy} onClick={() => { setShowRejectionReason(false); setRejectionReason(""); }}>Batal</Button>
                              <Button type="button" variant="destructive" size="pill" className="h-12 w-full rounded-full bg-rose-600 px-3 text-white hover:!bg-rose-700 hover:!text-white active:!bg-rose-800 dark:!bg-rose-600 dark:hover:!bg-rose-700 dark:active:!bg-rose-800 sm:w-auto sm:px-5" disabled={!canReject || isDecisionBusy} onClick={() => { if (detail && canReject) void submitDecision(detail, [], pendingItems.map((item) => item.id)); }}>{isDecisionBusy ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : <ShieldAlert aria-hidden="true" />} {isCheckingFreshness ? "Memeriksa data…" : decisionMutation.isPending ? "Menolak…" : "Konfirmasi penolakan"}</Button>
                            </div>
                          </section>
                        ) : null}
                      </>
                    ) : <div className="mt-4"><Empty icon={BadgeCheck} title="Tidak ada tanggal menunggu" description="Semua tanggal pada tiket ini sudah diproses." /></div>}
                    {preview ? <DecisionPreview items={pendingItems} approveIDs={preview} remaining={pendingItems.length - preview.length} isSaving={decisionMutation.isPending} isCheckingFreshness={isCheckingFreshness} onCancel={() => { setPreview(null); setPreviewSnapshot(null); }} onConfirm={commitPreview} /> : null}
                  </section>
                </>
              )}
            </section>
          </div>
          )}
          {detail && detail.ticket.id === activeID && !showUnavailableRequest ? (
            <PremiumModal
              open={isConversationOpen}
              onOpenChange={setIsConversationOpen}
              title="Percakapan pengajuan"
              description="Gunakan percakapan ini untuk klarifikasi pengajuan."
              icon={MessageSquareText}
              modal
              className="sm:!max-w-[684px]"
            >
              <CorrectionConversation
                detail={detail}
                viewer="wali_kelas"
                isSending={commentMutation.isPending}
                onSend={async (body) => { await commentMutation.mutateAsync({ id: activeID, body }); }}
                showHeader={false}
              />
            </PremiumModal>
          ) : null}
        </div>
      )}
    </WalasShell>
  );
}

function isUnavailableRequestError(error: unknown): error is TeacherAttendanceCorrectionRequestLookupError {
  return error instanceof TeacherAttendanceCorrectionRequestLookupError &&
    [400, 403, 404].includes(error.status ?? 0);
}

function TicketReview({ detail, onOpenConversation }: { detail: AttendanceCorrectionTicketDetail; onOpenConversation: () => void }) {
  const decidedItems = detail.items.filter((item) => item.state !== "menunggu");
  const rejectionReasons = [...new Set(
    detail.items
      .filter((item) => item.state === "ditolak")
      .map((item) => item.decision_note?.trim() ?? "")
      .filter(Boolean),
  )];
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-950/40 sm:p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">{detail.ticket.class_name} · {detail.ticket.school_year_name} · Semester {detail.ticket.semester}</p>
          <h2 className="mt-1 truncate text-xl font-semibold text-slate-950 dark:text-white">{detail.ticket.student_name || "Siswa"}</h2>
        </div>
        <Button type="button" variant="default" size="pill" className="min-h-11 w-full shrink-0 justify-center sm:w-auto" onClick={onOpenConversation}>
          <MessageSquareText aria-hidden="true" />
          Buka Percakapan
        </Button>
      </div>
      <p className="mt-2 flex items-start gap-1.5 text-sm leading-6 text-slate-600 dark:text-slate-300">
        <MessageSquareText className="mt-1 size-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
        <span><span className="font-semibold text-slate-800 dark:text-slate-200">Pesan dari siswa:</span> “{detail.ticket.reason}”</span>
      </p>
      {detail.ticket.source_reference ? <p className="mt-1 text-xs text-slate-500">Rujukan: {detail.ticket.source_reference}</p> : null}
      <div className="mt-4 flex min-w-0 items-start gap-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-700 dark:bg-slate-900/45 sm:p-4">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
          <ArrowRightLeft className="size-4" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-500 dark:text-slate-400">Ringkasan perubahan</p>
          <p className="mt-1 text-sm leading-6 text-slate-800 dark:text-slate-200">{summarizeCorrectionChanges(detail.items)}</p>
        </div>
      </div>
      {rejectionReasons.length > 0 ? (
        <div className="mt-3 rounded-2xl border border-rose-300/70 bg-rose-50/75 p-3.5 dark:border-rose-800/70 dark:bg-rose-950/30 sm:p-4">
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-rose-800 dark:text-rose-200">Alasan penolakan</p>
          <div className="mt-1.5 space-y-1.5">
            {rejectionReasons.map((reason) => (
              <p key={reason} className="break-words text-sm leading-6 text-rose-900 dark:text-rose-100">{reason}</p>
            ))}
          </div>
        </div>
      ) : null}
      {decidedItems.length > 0 ? <div className="mt-4 space-y-2"><h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Riwayat keputusan</h3>{decidedItems.map((item) => <ReviewedItem key={item.id} item={item} />)}</div> : null}
    </section>
  );
}

function summarizeCorrectionChanges(items: AttendanceCorrectionTicketItem[]) {
  if (items.length === 0) return "Tidak ada tanggal absensi dalam pengajuan ini.";

  const transitions = new Map<string, { from: string; to: string; count: number }>();
  for (const item of items) {
    const fromStatus = item.effective_status ?? item.source_status;
    const from = fromStatus ? formatCorrectionStatus(fromStatus) : "status belum tercatat";
    const to = formatCorrectionStatus(item.requested_status);
    const key = `${from}\u0000${to}`;
    const current = transitions.get(key);
    if (current) current.count += 1;
    else transitions.set(key, { from, to, count: 1 });
  }

  const groups = [...transitions.values()];
  if (groups.length === 1) {
    const transition = groups[0];
    return `${items.length} tanggal diminta berubah dari ${transition.from} menjadi ${transition.to}.`;
  }

  const summary = groups
    .map(({ from, to, count }) => `${from} → ${to} (${count} tanggal)`)
    .join(" · ");
  return `${items.length} tanggal diajukan: ${summary}.`;
}

function ReviewedItem({ item }: { item: AttendanceCorrectionTicketItem }) {
  return <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-800"><div className="flex flex-wrap items-center justify-between gap-2"><p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{formatDate(item.date)}</p><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${item.state === "diterima" ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/45 dark:text-emerald-200" : item.state === "ditolak" ? "bg-rose-100 text-rose-800 dark:bg-rose-950/45 dark:text-rose-200" : "bg-amber-100 text-amber-900 dark:bg-amber-950/50 dark:text-amber-200"}`}>{formatCorrectionItemState(item.state)}</span></div><p className="mt-1 text-xs text-slate-500">{formatCorrectionSource(item.source_kind)}</p><p className="mt-1 text-xs leading-5 text-slate-600 dark:text-slate-400">Status sumber: {formatCorrectionStatus(item.source_status)} · Hasil koreksi: {formatCorrectionStatus(item.effective_status)} · Diajukan: {formatCorrectionStatus(item.requested_status)}</p></div>;
}

function DecisionPreview({ items, approveIDs, remaining, isSaving, isCheckingFreshness, onCancel, onConfirm }: { items: AttendanceCorrectionTicketItem[]; approveIDs: string[]; remaining: number; isSaving: boolean; isCheckingFreshness: boolean; onCancel: () => void; onConfirm: () => void }) {
  const byID = new Map(items.map((item) => [item.id, item]));
  return (
    <section className="mt-4 rounded-[1.25rem] border border-emerald-300 bg-emerald-50/70 p-4 dark:border-emerald-800 dark:bg-emerald-950/30" aria-labelledby="decision-preview-title">
      <h3 id="decision-preview-title" className="font-semibold text-slate-950 dark:text-white">Periksa sebelum menyimpan</h3>
      <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{approveIDs.length} tanggal akan disetujui · {remaining} tanggal lain tetap menunggu.</p>
      {approveIDs.length > 0 ? <div className="mt-3"><p className="text-xs font-semibold uppercase tracking-wide text-emerald-800 dark:text-emerald-200">Tanggal disetujui</p><p className="mt-1 break-words text-sm leading-6 text-slate-800 dark:text-slate-200">{approveIDs.map((id) => byID.get(id)?.date).filter(Boolean).map((date) => formatDate(date!)).join("; ")}</p></div> : null}
      <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" className="min-h-11 h-auto w-full px-4 sm:w-auto" disabled={isSaving || isCheckingFreshness} onClick={onCancel}>Ubah pilihan</Button>
        <Button type="button" variant="success" className="min-h-11 h-auto w-full px-4 sm:w-auto" disabled={isSaving || isCheckingFreshness} onClick={onConfirm}>{isCheckingFreshness || isSaving ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : <Check aria-hidden="true" />} {isCheckingFreshness ? "Memeriksa data terbaru…" : isSaving ? "Menyimpan keputusan…" : "Konfirmasi persetujuan"}</Button>
      </div>
    </section>
  );
}

function Loading() { return <div className="flex min-h-24 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white text-sm text-slate-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300" role="status"><LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> Memuat tiket…</div>; }
function Empty({ icon = FileClock, title, description }: { icon?: typeof FileClock; title: string; description: string }) { return <EmptyState icon={icon} compact role="status" title={title} description={description} className="border-dashed dark:!bg-[#101b2a]" />; }
function InlineError({ message, onRetry }: { message: string; onRetry: () => void }) { return <ErrorState icon={AlertCircle} compact className="mt-3" title="Data tiket belum dapat dimuat" description={message} action={<Button type="button" variant="outline" size="sm" className="min-h-10 h-auto px-3" onClick={onRetry}>Coba lagi</Button>} />; }

