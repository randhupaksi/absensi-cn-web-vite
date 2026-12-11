import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { RadixSelectField } from "@/components/ui/radix-select";
import { Textarea } from "@/components/ui/textarea";
import { WalasShell } from "@/features/staff/components/homeroom-shell";
import {
  CorrectionConversation,
} from "@/features/attendance-correction/correction-conversation";
import {
  correctionTicketStatusBadgeClassName,
  formatCorrectionItemState,
  formatCorrectionSource,
  formatCorrectionStatus,
  formatCorrectionTicketStatus,
} from "@/features/attendance-correction/format";
import {
  addTeacherAttendanceCorrectionComment,
  decideTeacherAttendanceCorrectionRequest,
  getTeacherAttendanceCorrectionRequest,
  getTeacherAttendanceCorrectionRequests,
} from "@/services/attendance-correction.service";
import type {
  AttendanceCorrectionTicketDetail,
  AttendanceCorrectionTicketItem,
  AttendanceCorrectionTicketSummary,
} from "@/types/attendance-correction";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertCircle, ArrowRight, BadgeCheck, Check, Clock3, FileClock, LoaderCircle, ShieldAlert } from "lucide-react";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { toast } from "sonner";

type ReviewMode = "manual" | "quick" | "all" | "reject";
const EMPTY_TICKETS: AttendanceCorrectionTicketSummary[] = [];

function formatDate(value: string) {
  const date = new Date(`${value}T00:00:00+07:00`);
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat("id-ID", { dateStyle: "full", timeZone: "Asia/Jakarta" }).format(date);
}

export function WalasAttendanceCorrectionRequestsPage() {
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const [statusFilter, setStatusFilter] = useState("");
  const [mode, setMode] = useState<ReviewMode>("manual");
  const [selectedApprovals, setSelectedApprovals] = useState<string[]>([]);
  const [selectedRejections, setSelectedRejections] = useState<string[]>([]);
  const [quickSelectedIDs, setQuickSelectedIDs] = useState<string[]>([]);
  const [approveCount, setApproveCount] = useState(0);
  const [rejectionReason, setRejectionReason] = useState("");
  const [preview, setPreview] = useState<{ approve: string[]; reject: string[] } | null>(null);
  const activeID = searchParams.get("request_id") ?? "";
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
  });
  const detail = detailQuery.data;
  const pendingItems = useMemo(() => detail?.items.filter((item) => item.state === "menunggu") ?? [], [detail?.items]);
  const pendingCount = pendingItems.length;
  const pendingSignature = pendingItems.map((item) => item.id).join("|");

  useEffect(() => {
    if (!activeID && tickets.length > 0) {
      const first = tickets.find((ticket) => ticket.pending_items > 0) ?? tickets[0];
      setSearchParams((current) => { const next = new URLSearchParams(current); next.set("request_id", first.id); return next; }, { replace: true });
    }
  }, [activeID, setSearchParams, tickets]);

  useEffect(() => {
    setMode("manual"); setSelectedApprovals([]); setSelectedRejections([]); setQuickSelectedIDs([]); setPreview(null); setRejectionReason("");
    setApproveCount(pendingCount);
  }, [activeID, pendingCount, pendingSignature]);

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
      setMode("manual"); setPreview(null); setSelectedApprovals([]); setSelectedRejections([]); setQuickSelectedIDs([]); setRejectionReason("");
      setApproveCount(updated.ticket.pending_items);
      toast.success("Keputusan tanggal tersimpan.");
    },
    onError: (error: Error) => { setPreview(null); toast.error(error.message); void detailQuery.refetch(); void listQuery.refetch(); },
  });

  const quickSelectionMode = approveCount <= pendingCount / 2 ? "approve" : "exclude";
  const quickRequiredPicks = quickSelectionMode === "approve" ? approveCount : pendingCount - approveCount;
  const approveIDs = useMemo(() => {
    if (mode === "all") return pendingItems.map((item) => item.id);
    if (mode === "quick") {
      if (quickSelectionMode === "approve") return pendingItems.filter((item) => quickSelectedIDs.includes(item.id)).map((item) => item.id);
      return pendingItems.filter((item) => !quickSelectedIDs.includes(item.id)).map((item) => item.id);
    }
    if (mode === "manual") return selectedApprovals.filter((id) => pendingItems.some((item) => item.id === id));
    return [];
  }, [mode, pendingItems, quickSelectedIDs, quickSelectionMode, selectedApprovals]);
  const rejectIDs = mode === "reject" ? selectedRejections.filter((id) => pendingItems.some((item) => item.id === id)) : [];
  const quickSelectionValid = mode !== "quick" || (approveCount >= 0 && approveCount <= pendingCount && quickSelectedIDs.length === quickRequiredPicks);
  const canPreview = pendingItems.length > 0 && quickSelectionValid && (mode === "reject" ? rejectIDs.length > 0 && rejectionReason.trim().length >= 3 : approveIDs.length > 0);

  function setActive(id: string) {
    setSearchParams((current) => { const next = new URLSearchParams(current); next.set("request_id", id); return next; });
  }

  function toggle(values: string[], setValues: (next: string[]) => void, id: string) {
    setValues(values.includes(id) ? values.filter((value) => value !== id) : [...values, id]);
  }

  function selectMode(nextMode: ReviewMode) {
    setMode(nextMode); setPreview(null); setSelectedApprovals([]); setSelectedRejections([]); setQuickSelectedIDs([]);
    if (nextMode === "quick") setApproveCount(0);
    if (nextMode === "all") setApproveCount(pendingCount);
  }

  function changeApproveCount(value: number) {
    const next = Math.max(0, Math.min(pendingCount, Number.isFinite(value) ? value : 0));
    if (next !== approveCount) {
      setApproveCount(next);
      setQuickSelectedIDs([]);
      setPreview(null);
    }
  }

  function commitPreview() {
    if (!detail || !preview) return;
    decisionMutation.mutate({ detail, approve: preview.approve, reject: preview.reject });
  }

  return (
    <WalasShell>
      {() => (
        <div className="w-full min-w-0 space-y-5 pb-10">
          <header className="relative overflow-hidden rounded-[30px] border border-white/75 bg-[linear-gradient(180deg,rgba(255,255,255,0.96)_0%,rgba(250,253,252,0.94)_52%,rgba(245,252,249,0.96)_100%)] p-4 sm:p-5 lg:p-6">
            <nav aria-label="Jenis pengajuan Walas" className="mb-5 flex w-full max-w-full items-center gap-1 rounded-2xl border border-slate-200/80 bg-white/75 p-1 sm:mb-6 sm:w-fit sm:rounded-full dark:border-slate-700 dark:bg-slate-900/80">
              <Link to="/dashboard/teacher/homeroom/submissions" className="inline-flex min-h-10 min-w-0 flex-1 items-center justify-center rounded-full px-3 text-center text-sm font-semibold text-slate-600 transition-colors hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 sm:flex-none sm:px-4 dark:text-slate-300 dark:hover:bg-slate-800">Izin dan Sakit</Link>
              <Link to="/dashboard/teacher/homeroom/submissions?tab=koreksi-absensi" aria-current="page" className="inline-flex min-h-10 min-w-0 flex-1 items-center justify-center rounded-full bg-emerald-100 px-3 text-center text-sm font-semibold text-emerald-900 shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 sm:flex-none sm:px-4 dark:bg-emerald-950/50 dark:text-emerald-200">Koreksi Absensi</Link>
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
                </div>
              </div>
            </div>
          </header>

          {hasNoTickets ? (
            <section className="flex min-h-[22rem] flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white px-6 py-10 text-center dark:border-slate-800 dark:bg-slate-950" aria-labelledby="empty-correction-tickets-title">
              <span className="flex size-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-200"><FileClock className="size-6" aria-hidden="true" /></span>
              <h2 id="empty-correction-tickets-title" className="mt-4 text-lg font-semibold text-slate-950 dark:text-white">Belum ada pengajuan koreksi</h2>
              <p className="mt-2 max-w-lg text-sm leading-6 text-slate-600 dark:text-slate-300">Pengajuan siswa pada assignment Walas aktif akan muncul di sini. Walas juga bisa mencatat koreksi tanggal secara langsung dari Rapor Kelas.</p>
              <Button nativeButton={false} variant="success" size="pill" className="mt-5" render={<Link to="/dashboard/teacher/rapor/kelas" />}>
                Buka Rapor Kelas <ArrowRight className="size-4" aria-hidden="true" />
              </Button>
            </section>
          ) : (
          <div className="grid min-w-0 gap-5 xl:grid-cols-[minmax(280px,0.72fr)_minmax(0,1.28fr)]">
            <section className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-950 sm:p-5">
              <div>
                <h2 className="font-semibold text-slate-950 dark:text-white">Daftar tiket</h2>
                <p className="mt-1 text-xs text-slate-500">Hanya pengajuan pada assignment Walas aktif.</p>
              </div>
              <label htmlFor="correction-ticket-status" className="mb-1.5 mt-4 block text-sm font-medium text-slate-700 dark:text-slate-200">Filter status</label>
              <RadixSelectField id="correction-ticket-status" value={statusFilter || "semua"} onValueChange={(value) => setStatusFilter(value === "semua" ? "" : value)} options={[
                { value: "semua", label: "Semua status" }, { value: "menunggu", label: "Menunggu" }, { value: "sebagian", label: "Sebagian diproses" }, { value: "diterima", label: "Diterima" }, { value: "ditolak", label: "Ditolak" }, { value: "selesai", label: "Selesai" },
              ]} placeholder="Semua status" />
              {listQuery.isError ? <InlineError message={listQuery.error.message} onRetry={() => void listQuery.refetch()} /> : listQuery.isLoading || (listQuery.isFetching && tickets.length === 0) ? <Loading /> : tickets.length === 0 ? (
                emptyListCheckQuery.isFetching ? <div className="mt-4"><Loading /></div> : emptyListCheckQuery.isError ? <div className="mt-4"><InlineError message={emptyListCheckQuery.error.message} onRetry={() => void emptyListCheckQuery.refetch()} /></div> : filteredTicketsEmpty ? (
                  <div className="mt-4 space-y-3">
                    <Empty title="Tidak ada tiket pada filter ini" description="Coba status lain atau tampilkan semua status untuk melihat tiket yang tersedia." />
                    <Button type="button" variant="outline" className="min-h-10 w-full" onClick={() => setStatusFilter("")}>Tampilkan semua status</Button>
                  </div>
                ) : <div className="mt-4"><Empty title="Tidak ada tiket dengan status ini" description="Ubah filter status untuk melihat tiket lain." /></div>
              ) : (
                <div className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
                  {tickets.map((ticket) => (
                    <button key={ticket.id} type="button" aria-pressed={activeID === ticket.id} onClick={() => setActive(ticket.id)} className={`w-full rounded-lg px-2 py-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${activeID === ticket.id ? "bg-emerald-50 dark:bg-emerald-950/35" : "hover:bg-slate-50 dark:hover:bg-slate-900"}`}>
                      <span className="flex items-start justify-between gap-2"><span className="min-w-0"><span className="block truncate text-sm font-semibold text-slate-900 dark:text-slate-100">{ticket.student_name || "Siswa"}</span><span className="mt-1 block truncate text-xs text-slate-500">{ticket.class_name} · {ticket.school_year_name} · S{ticket.semester}</span></span><span className={correctionTicketStatusBadgeClassName(ticket.status)}>{formatCorrectionTicketStatus(ticket.status)}</span></span>
                      <span className="mt-2 block text-xs text-slate-500">{ticket.approved_items} diterima · {ticket.pending_items} menunggu · {ticket.rejected_items} ditolak</span>
                      <span className="mt-1 block line-clamp-2 text-xs leading-5 text-slate-600 dark:text-slate-400">{ticket.reason}</span>
                    </button>
                  ))}
                </div>
              )}
            </section>

            <section className="min-w-0 space-y-4">
              {!activeID ? <Empty title="Pilih tiket untuk ditinjau" description="Status sumber dan koreksi efektif per tanggal akan tampil setelah tiket dipilih." /> : detailQuery.isError ? <InlineError message={detailQuery.error.message} onRetry={() => void detailQuery.refetch()} /> : detailQuery.isLoading || !detail ? <Loading /> : (
                <>
                  <TicketReview detail={detail} />
                  <section className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-950 sm:p-5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div><h2 className="font-semibold text-slate-950 dark:text-white">Keputusan per tanggal</h2><p className="mt-1 text-sm text-slate-500">{pendingItems.length} item masih menunggu; item yang tidak dipilih tetap di tiket ini.</p></div>
                      <span className="inline-flex items-center gap-1.5 rounded-lg bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-800 dark:bg-amber-950/40 dark:text-amber-200"><ShieldAlert className="size-3.5" aria-hidden="true" /> Alfa otomatis perlu dicek</span>
                    </div>
                    {pendingItems.length > 0 ? (
                      <>
                        <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Mode keputusan">
                          <ModeButton active={mode === "manual"} onClick={() => selectMode("manual")}>Manual</ModeButton>
                          <ModeButton active={mode === "quick"} onClick={() => selectMode("quick")}>Setujui Cepat</ModeButton>
                          <ModeButton active={mode === "all"} onClick={() => selectMode("all")}>Setujui Semua</ModeButton>
                          <ModeButton active={mode === "reject"} destructive onClick={() => selectMode("reject")}>Tolak yang dipilih</ModeButton>
                        </div>
                        {mode === "quick" ? (
                          <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50/60 p-3 dark:border-emerald-900 dark:bg-emerald-950/25">
                            <label htmlFor="quick-approve-count" className="block text-sm font-semibold text-slate-900 dark:text-slate-100">Jumlah tanggal yang disetujui</label>
                            <div className="mt-2 flex flex-wrap items-center gap-3"><Input id="quick-approve-count" type="number" min={0} max={pendingCount} value={approveCount} disabled={Boolean(preview) || decisionMutation.isPending} onChange={(event) => changeApproveCount(event.target.valueAsNumber)} className="h-14 w-28 rounded-[1.25rem] px-4" /><p className="text-sm text-slate-600 dark:text-slate-300">{quickSelectionMode === "approve" ? `Pilih ${quickRequiredPicks} tanggal yang disetujui di bawah.` : `Pilih ${quickRequiredPicks} tanggal pengecualian di bawah; tanggal itu tetap menunggu.`}</p></div>
                          </div>
                        ) : null}
                        {mode === "reject" ? (
                          <div className="mt-4"><label htmlFor="correction-rejection-reason" className="block text-sm font-semibold text-slate-900 dark:text-slate-100">Alasan penolakan <span className="text-rose-600">*</span></label><Textarea id="correction-rejection-reason" value={rejectionReason} onChange={(event) => setRejectionReason(event.target.value)} disabled={Boolean(preview) || decisionMutation.isPending} maxLength={500} rows={2} className="mt-2 min-h-24 rounded-[1.25rem] px-4 py-3" placeholder="Jelaskan alasan tanggal ini tidak disetujui." /></div>
                        ) : null}
                        <div className="mt-4 space-y-2">
                          {pendingItems.map((item) => {
                            const checked = mode === "quick" ? quickSelectedIDs.includes(item.id) : mode === "all" ? false : mode === "reject" ? selectedRejections.includes(item.id) : selectedApprovals.includes(item.id);
                            const isExclusion = mode === "quick" && quickSelectionMode === "exclude";
                            const quickPickLabel = quickSelectionMode === "approve" ? "Pilih tanggal yang disetujui" : "Kecualikan";
                            return (
                              <label key={item.id} className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 focus-within:ring-2 focus-within:ring-emerald-500 ${checked ? "border-emerald-300 bg-emerald-50/70 dark:border-emerald-800 dark:bg-emerald-950/30" : "border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950"}`}>
                                {mode !== "all" ? <input type="checkbox" checked={checked} disabled={Boolean(preview) || decisionMutation.isPending} onChange={() => mode === "quick" ? toggle(quickSelectedIDs, setQuickSelectedIDs, item.id) : mode === "reject" ? toggle(selectedRejections, setSelectedRejections, item.id) : toggle(selectedApprovals, setSelectedApprovals, item.id)} aria-label={`${mode === "quick" ? isExclusion ? "Kecualikan" : quickPickLabel : mode === "reject" ? "Pilih untuk ditolak" : "Pilih untuk disetujui"} ${formatDate(item.date)}`} className="mt-1 size-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500" /> : <BadgeCheck className="mt-0.5 size-4 shrink-0 text-emerald-700 dark:text-emerald-300" aria-hidden="true" />}
                                <span className="min-w-0 flex-1"><span className="flex flex-wrap items-center justify-between gap-2"><span className="text-sm font-semibold text-slate-900 dark:text-slate-100">{formatDate(item.date)}</span><span className="rounded-full bg-amber-100 px-2 py-1 text-xs font-semibold text-amber-900 dark:bg-amber-950/50 dark:text-amber-200">{formatCorrectionSource(item.source_kind)}</span></span><span className="mt-1 block text-xs text-slate-600 dark:text-slate-400">Status sumber: {formatCorrectionStatus(item.source_status)} · Koreksi efektif saat diajukan: {formatCorrectionStatus(item.effective_status)} · Tujuan: {formatCorrectionStatus(item.requested_status)}</span></span>
                              </label>
                            );
                          })}
                        </div>
                        {mode === "quick" && !quickSelectionValid ? <p className="mt-2 text-sm text-amber-800 dark:text-amber-200" role="status">Pilih tepat {quickRequiredPicks} tanggal {quickSelectionMode === "approve" ? "yang disetujui" : "pengecualian"} agar jumlah persetujuan sesuai.</p> : null}
                        <div className="mt-4 flex flex-col gap-3 border-t border-slate-200 pt-4 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
                          <p className="text-sm text-slate-600 dark:text-slate-300">{mode === "reject" ? `${rejectIDs.length} tanggal dipilih untuk ditolak` : `${approveIDs.length} tanggal dipilih untuk disetujui`}</p>
                          <Button type="button" variant="secondary" className="min-h-11 h-auto w-full px-4 sm:w-auto" disabled={!canPreview || decisionMutation.isPending} onClick={() => setPreview({ approve: [...approveIDs], reject: [...rejectIDs] })}>Tinjau keputusan</Button>
                        </div>
                      </>
                    ) : <Empty title="Tidak ada tanggal menunggu" description="Semua tanggal pada tiket ini sudah diproses." />}
                    {preview ? <DecisionPreview items={pendingItems} approveIDs={preview.approve} rejectIDs={preview.reject} reason={rejectionReason} remaining={pendingItems.length - preview.approve.length - preview.reject.length} isSaving={decisionMutation.isPending} onCancel={() => setPreview(null)} onConfirm={commitPreview} /> : null}
                  </section>
                  <CorrectionConversation detail={detail} viewer="wali_kelas" isSending={commentMutation.isPending} onSend={async (body) => { await commentMutation.mutateAsync({ id: activeID, body }); }} />
                </>
              )}
            </section>
          </div>
          )}
        </div>
      )}
    </WalasShell>
  );
}

function TicketReview({ detail }: { detail: AttendanceCorrectionTicketDetail }) {
  const decidedItems = detail.items.filter((item) => item.state !== "menunggu");
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-950 sm:p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0"><p className="text-xs font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">{detail.ticket.class_name} · {detail.ticket.school_year_name} · Semester {detail.ticket.semester}</p><h2 className="mt-1 truncate text-xl font-semibold text-slate-950 dark:text-white">{detail.ticket.student_name || "Siswa"}</h2><p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">{detail.ticket.reason}</p>{detail.ticket.source_reference ? <p className="mt-1 text-xs text-slate-500">Rujukan: {detail.ticket.source_reference}</p> : null}</div>
        <span className={correctionTicketStatusBadgeClassName(detail.ticket.status)}>{formatCorrectionTicketStatus(detail.ticket.status)}</span>
      </div>
      <div className="mt-4 grid grid-cols-3 gap-2 text-center text-xs"><Count label="Diterima" value={detail.ticket.approved_items} tone="green" /><Count label="Menunggu" value={detail.ticket.pending_items} tone="amber" /><Count label="Ditolak" value={detail.ticket.rejected_items} tone="rose" /></div>
      {decidedItems.length > 0 ? <div className="mt-4 space-y-2"><h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Riwayat keputusan</h3>{decidedItems.map((item) => <ReviewedItem key={item.id} item={item} />)}</div> : null}
    </section>
  );
}

function ReviewedItem({ item }: { item: AttendanceCorrectionTicketItem }) {
  return <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-800"><div className="flex flex-wrap items-center justify-between gap-2"><p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{formatDate(item.date)}</p><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${item.state === "diterima" ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/45 dark:text-emerald-200" : item.state === "ditolak" ? "bg-rose-100 text-rose-800 dark:bg-rose-950/45 dark:text-rose-200" : "bg-amber-100 text-amber-900 dark:bg-amber-950/50 dark:text-amber-200"}`}>{formatCorrectionItemState(item.state)}</span></div><p className="mt-1 text-xs text-slate-500">{formatCorrectionSource(item.source_kind)}</p><p className="mt-1 text-xs leading-5 text-slate-600 dark:text-slate-400">Status sumber: {formatCorrectionStatus(item.source_status)} · Hasil koreksi: {formatCorrectionStatus(item.effective_status)} · Diajukan: {formatCorrectionStatus(item.requested_status)}</p>{item.decision_note ? <p className="mt-2 rounded-lg bg-rose-50 p-2 text-xs text-rose-800 dark:bg-rose-950/35 dark:text-rose-200">Alasan penolakan: {item.decision_note}</p> : null}</div>;
}

function DecisionPreview({ items, approveIDs, rejectIDs, reason, remaining, isSaving, onCancel, onConfirm }: { items: AttendanceCorrectionTicketItem[]; approveIDs: string[]; rejectIDs: string[]; reason: string; remaining: number; isSaving: boolean; onCancel: () => void; onConfirm: () => void }) {
  const byID = new Map(items.map((item) => [item.id, item]));
  const isRejecting = rejectIDs.length > 0;
  return (
    <section className="mt-4 rounded-[1.25rem] border border-emerald-300 bg-emerald-50/70 p-4 dark:border-emerald-800 dark:bg-emerald-950/30" aria-labelledby="decision-preview-title">
      <h3 id="decision-preview-title" className="font-semibold text-slate-950 dark:text-white">Periksa sebelum menyimpan</h3>
      <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{approveIDs.length} diterima · {rejectIDs.length} ditolak · {remaining} tetap menunggu di tiket yang sama.</p>
      {approveIDs.length > 0 ? <div className="mt-3"><p className="text-xs font-semibold uppercase tracking-wide text-emerald-800 dark:text-emerald-200">Tanggal disetujui</p><p className="mt-1 break-words text-sm leading-6 text-slate-800 dark:text-slate-200">{approveIDs.map((id) => byID.get(id)?.date).filter(Boolean).map((date) => formatDate(date!)).join("; ")}</p></div> : null}
      {isRejecting ? <div className="mt-3 space-y-1"><p className="text-xs font-semibold uppercase tracking-wide text-rose-800 dark:text-rose-200">Tanggal ditolak</p><p className="break-words text-sm leading-6 text-slate-800 dark:text-slate-200">{rejectIDs.map((id) => byID.get(id)?.date).filter(Boolean).map((date) => formatDate(date!)).join("; ")}</p><p className="rounded-lg bg-rose-50/80 p-3 text-sm leading-6 text-rose-900 dark:bg-rose-950/35 dark:text-rose-200">Alasan: {reason.trim()}</p></div> : null}
      <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" className="min-h-11 h-auto w-full px-4 sm:w-auto" disabled={isSaving} onClick={onCancel}>Ubah pilihan</Button>
        <Button type="button" variant={isRejecting ? "destructive" : "success"} className="min-h-11 h-auto w-full px-4 sm:w-auto" disabled={isSaving} onClick={onConfirm}>{isSaving ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : isRejecting ? <ShieldAlert aria-hidden="true" /> : <Check aria-hidden="true" />} Konfirmasi keputusan</Button>
      </div>
    </section>
  );
}

function Count({ label, value, tone }: { label: string; value: number; tone: "green" | "amber" | "rose" }) { const colors = { green: "bg-emerald-50 text-emerald-900 dark:bg-emerald-950/35 dark:text-emerald-200", amber: "bg-amber-50 text-amber-900 dark:bg-amber-950/35 dark:text-amber-200", rose: "bg-rose-50 text-rose-900 dark:bg-rose-950/35 dark:text-rose-200" }; return <div className={`rounded-lg px-2 py-2 ${colors[tone]}`}><span className="block text-base font-semibold">{value}</span><span>{label}</span></div>; }
function ModeButton({ children, active, destructive = false, onClick }: { children: ReactNode; active: boolean; destructive?: boolean; onClick: () => void }) { return <Button type="button" variant={active ? destructive ? "destructive" : "success" : "outline"} size="sm" className="min-h-10 h-auto whitespace-normal px-3 py-2 text-left" aria-pressed={active} onClick={onClick}>{children}</Button>; }
function Loading() { return <div className="flex min-h-24 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white text-sm text-slate-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300" role="status"><LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> Memuat tiket…</div>; }
function Empty({ title, description }: { title: string; description: string }) { return <div className="rounded-xl border border-dashed border-slate-300 bg-white px-4 py-8 text-center dark:border-slate-700 dark:bg-slate-950"><FileClock className="mx-auto size-5 text-slate-400" aria-hidden="true" /><p className="mt-2 text-sm font-semibold text-slate-800 dark:text-slate-200">{title}</p><p className="mx-auto mt-1 max-w-md text-xs leading-5 text-slate-500">{description}</p></div>; }
function InlineError({ message, onRetry }: { message: string; onRetry: () => void }) { return <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-900 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-200" role="alert"><p className="flex items-center gap-2"><AlertCircle className="size-4" aria-hidden="true" />{message}</p><Button type="button" variant="outline" size="sm" className="mt-2 min-h-10 h-auto px-3" onClick={onRetry}>Coba lagi</Button></div>; }

