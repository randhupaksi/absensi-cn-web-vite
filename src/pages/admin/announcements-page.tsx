"use client";

import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  PremiumModal,
  premiumModalActionsClassName,
} from "@/components/modals/premium-modal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { RadixSelectField } from "@/components/ui/radix-select";
import {
  FormField,
  formTextareaFieldClassName,
  formSelectTriggerClassName,
} from "@/components/ui/form-field";
import { Badge } from "@/components/ui/badge";
import { AnnouncementContentPreview } from "@/features/announcements/announcement-content-preview";
import {
  AddButton,
  ModalActions,
  StatCard,
} from "@/features/admin/management/shared/section-ui";
import { EmptyState } from "@/components/ui/empty-state";
import { AdminShell } from "@/features/admin/shell/shell";
import {
  createAdminAnnouncementDraft,
  deleteAdminAnnouncement,
  getAdminAnnouncements,
  publishAdminAnnouncement,
  stopAdminAnnouncement,
  updateAdminAnnouncementDraft,
} from "@/services/announcement.service";
import type {
  AdminAnnouncement,
  AnnouncementAudience,
  AnnouncementCategory,
  AnnouncementDraftPayload,
  AnnouncementStatus,
  AnnouncementValidityMode,
} from "@/types/announcement";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Archive, CalendarClock, CalendarDays, CheckCircle2, CircleAlert, Eye, FilePenLine, Megaphone, Plus, Radio, RefreshCw, SquarePen, Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";

type FormState = {
  title: string;
  body: string;
  audience: AnnouncementAudience | "";
  category: AnnouncementCategory;
  validityMode: AnnouncementValidityMode | "";
  startsAt: string;
  endsAt: string;
  popupLimit: string;
};

const initialForm = (): FormState => ({
  title: "",
  body: "",
  audience: "",
  category: "SCHOOL_INFO",
  validityMode: "",
  startsAt: localWIBInput(new Date(Date.now() + 5 * 60_000)),
  endsAt: localWIBInput(new Date(Date.now() + 7 * 24 * 60 * 60_000)),
  popupLimit: "1",
});

const statusLabels: Record<AnnouncementStatus, string> = {
  DRAFT: "Draft",
  SCHEDULED: "Terjadwal",
  LIVE: "Tayang",
  ENDED: "Berakhir",
  STOPPED: "Ditarik",
};

const announcementCardClassNames: Record<AnnouncementStatus, string> = {
  DRAFT: "border-amber-300/75 border-l-amber-500 bg-amber-50/30 dark:border-amber-900/70 dark:border-l-amber-400 dark:bg-amber-950/10",
  SCHEDULED: "border-sky-300/75 border-l-sky-500 bg-sky-50/25 dark:border-sky-900/70 dark:border-l-sky-400 dark:bg-sky-950/10",
  LIVE: "border-emerald-300/75 border-l-emerald-500 bg-emerald-50/20 dark:border-emerald-900/70 dark:border-l-emerald-400 dark:bg-emerald-950/10",
  ENDED: "border-slate-300/80 border-l-slate-400 bg-slate-50/45 dark:border-slate-700 dark:border-l-slate-500 dark:bg-slate-900/70",
  STOPPED: "border-rose-300/75 border-l-rose-500 bg-rose-50/25 dark:border-rose-900/70 dark:border-l-rose-400 dark:bg-rose-950/10",
};

const announcementBadgeClassNames: Record<AnnouncementStatus, string> = {
  DRAFT: "border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950/55 dark:text-amber-200",
  SCHEDULED: "border-sky-300 bg-sky-50 text-sky-900 dark:border-sky-800 dark:bg-sky-950/55 dark:text-sky-200",
  LIVE: "border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/55 dark:text-emerald-200",
  ENDED: "border-rose-300 bg-rose-50 text-rose-900 dark:border-rose-800 dark:bg-rose-950/55 dark:text-rose-200",
  STOPPED: "border-rose-300 bg-rose-50 text-rose-900 dark:border-rose-800 dark:bg-rose-950/55 dark:text-rose-200",
};

function announcementWindow(item: Pick<AdminAnnouncement, "validity_mode" | "starts_at" | "ends_at">) {
  if (item.validity_mode === "PERMANENT" || !item.ends_at) return "Sepanjang waktu";
  if (!item.starts_at) return "Jadwal belum lengkap";
  return `${formatWIB(item.starts_at)} – ${formatWIB(item.ends_at)} WIB`;
}

export function AdminAnnouncementsPage() {
  const client = useQueryClient();
  const announcementsQuery = useQuery({
    queryKey: ["admin-announcements"],
    queryFn: getAdminAnnouncements,
  });
  const [formOpen, setFormOpen] = useState(false);
  const [formInstance, setFormInstance] = useState(0);
  const [editing, setEditing] = useState<AdminAnnouncement | null>(null);
  const [preview, setPreview] = useState<AnnouncementDraftPayload | AdminAnnouncement | null>(null);
  const [pendingAction, setPendingAction] = useState<{ kind: "publish" | "stop"; item: AdminAnnouncement } | null>(null);
  const [pendingDelete, setPendingDelete] = useState<AdminAnnouncement | null>(null);

  const refresh = () => void client.invalidateQueries({ queryKey: ["admin-announcements"] });
  const publishMutation = useMutation({
    mutationFn: publishAdminAnnouncement,
    onSuccess: () => {
      setPendingAction(null);
      toast.success("Pengumuman diterbitkan.");
      refresh();
    },
    onError: (error: Error) => toast.error("Pengumuman belum diterbitkan", { description: error.message }),
  });
  const stopMutation = useMutation({
    mutationFn: stopAdminAnnouncement,
    onSuccess: () => {
      const wasScheduled = pendingAction?.kind === "stop" && pendingAction.item.status === "SCHEDULED";
      setPendingAction(null);
      toast.success(wasScheduled ? "Jadwal pengumuman dibatalkan." : "Pengumuman ditarik.");
      refresh();
    },
    onError: (error: Error) => {
      const wasScheduled = pendingAction?.kind === "stop" && pendingAction.item.status === "SCHEDULED";
      toast.error(wasScheduled ? "Jadwal belum dibatalkan" : "Pengumuman belum ditarik", { description: error.message });
    },
  });
  const deleteMutation = useMutation({
    mutationFn: deleteAdminAnnouncement,
    onSuccess: () => {
      setPendingDelete(null);
      toast.success("Pengumuman dihapus dari daftar.");
      refresh();
    },
    onError: (error: Error) => {
      toast.error("Pengumuman belum dapat dihapus", { description: error.message });
      refresh();
    },
  });

  const openNew = () => {
    setEditing(null);
    setFormInstance((instance) => instance + 1);
    setFormOpen(true);
  };
  const openEdit = (item: AdminAnnouncement) => {
    setEditing(item);
    setFormInstance((instance) => instance + 1);
    setFormOpen(true);
  };

  const items = announcementsQuery.data ?? [];
  const liveCount = items.filter((item) => item.status === "LIVE").length;
  const scheduledCount = items.filter((item) => item.status === "SCHEDULED").length;
  const draftCount = items.filter((item) => item.status === "DRAFT").length;
  const inactiveCount = items.filter((item) => item.status === "ENDED" || item.status === "STOPPED").length;
  const hasListResponse = announcementsQuery.data !== undefined;
  const isInitialLoading = !hasListResponse && announcementsQuery.isFetching && !announcementsQuery.error;

  return (
    <AdminShell>
      {() => (
        <div className="w-full min-w-0 space-y-5">
          <section className="rounded-[30px] border border-white/75 bg-[linear-gradient(180deg,rgba(255,255,255,0.96)_0%,rgba(250,253,252,0.94)_52%,rgba(245,252,249,0.96)_100%)] p-4 shadow-[0_20px_52px_rgba(15,23,42,0.08)] dark:border-slate-700 dark:bg-slate-900 sm:p-5 lg:p-6">
            <div className="flex flex-col gap-4 border-b border-slate-200/80 pb-5 dark:border-slate-700 sm:flex-row sm:items-start sm:justify-between">
              <div className="flex items-start gap-3">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"><Megaphone className="size-5" /></span>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-700 dark:text-emerald-300">Komunikasi sekolah</p>
                  <h1 className="mt-1 text-[clamp(1.65rem,6vw,2rem)] font-semibold leading-tight tracking-[-0.04em] text-slate-950 dark:text-slate-100 sm:text-[2.25rem]">Manajemen Pengumuman</h1>
                  <p className="mt-2 max-w-2xl text-[15px] leading-7 text-slate-600 dark:text-slate-300 sm:text-base">Siapkan pesan, periksa pratinjau target dan waktunya, lalu terbitkan secara eksplisit.</p>
                </div>
              </div>
              <AddButton label="Pengumuman" onClick={openNew} />
            </div>

            <div className="mt-5 grid grid-cols-2 items-start gap-3 sm:gap-4 xl:grid-cols-4">
              <StatCard label="Sedang tayang" value={liveCount} icon={Radio} accentClass="bg-emerald-100 text-emerald-700" />
              <StatCard label="Terjadwal" value={scheduledCount} icon={CalendarClock} accentClass="bg-sky-100 text-sky-700" />
              <StatCard label="Draft" value={draftCount} icon={FilePenLine} accentClass="bg-amber-100 text-amber-700" />
              <StatCard label="Tidak aktif" value={inactiveCount} icon={Archive} accentClass="bg-slate-100 text-slate-700" />
            </div>
            <section aria-labelledby="announcement-list-title" aria-busy={isInitialLoading} className="space-y-4 pt-5">
              <div>
                <h2 id="announcement-list-title" className="text-base font-semibold text-slate-900 dark:text-slate-100">Daftar pengumuman</h2>
                <p className="mt-1 text-sm leading-6 text-slate-600 dark:text-slate-300">Tinjau status, target, dan jadwal setiap pesan sekolah.</p>
              </div>

              <div className="space-y-3">
                {announcementsQuery.error ? (
                  <EmptyState
                    icon={CircleAlert}
                    size="section"
                    tone="notice"
                    role="alert"
                    title="Daftar belum dapat dimuat"
                    description={announcementsQuery.error.message}
                    action={<Button type="button" variant="outline" size="pill" onClick={() => void announcementsQuery.refetch()} disabled={announcementsQuery.isFetching}><RefreshCw className={announcementsQuery.isFetching ? "animate-spin" : ""} /> Coba lagi</Button>}
                  />
                ) : null}
                {isInitialLoading ? <span className="sr-only" role="status">Memuat daftar pengumuman…</span> : null}
                {!announcementsQuery.error && hasListResponse && items.length === 0 ? (
                  <EmptyState
                    icon={Megaphone}
                    size="section"
                    role="status"
                    title="Belum ada pengumuman"
                    description="Mulai dari draft pertama. Pesan baru akan tetap tersimpan sebagai draft sampai kamu menerbitkannya."
                    action={<Button type="button" variant="success" size="pill" onClick={openNew}><Plus /> Buat pengumuman</Button>}
                  />
                ) : null}
                {!announcementsQuery.error && hasListResponse && items.map((item) => (
              <article key={item.id} className={`rounded-2xl border border-l-4 p-4 sm:p-5 ${announcementCardClassNames[item.status]}`}>
                <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">{item.title}</h2>
                      <StatusBadge status={item.status} />
                    </div>
                    <p className={`mt-2 line-clamp-2 whitespace-pre-wrap text-sm leading-6 ${item.status === "ENDED" || item.status === "STOPPED" ? "text-slate-500 dark:text-slate-400" : "text-slate-700 dark:text-slate-300"}`}>{item.body}</p>
                    <dl className="mt-4 grid grid-cols-2 gap-x-5 gap-y-3 md:grid-cols-5">
                      <AnnouncementMeta label="Target" value={audienceLabel(item.audience)} />
                      <AnnouncementMeta label="Kategori" value={item.category === "FEATURE_UPDATE" ? "Pembaruan fitur" : "Info sekolah"} />
                      <AnnouncementMeta className="md:col-span-2" label="Masa tayang" value={announcementWindow(item)} />
                      <AnnouncementMeta label="Pop-up per akun" value={item.popup_limit === 0 ? "Mati" : `${item.popup_limit} kali`} />
                    </dl>
                    {item.published_at || item.stopped_at ? (
                      <div className="mt-4 grid gap-1 border-t border-slate-300/70 pt-3 text-xs leading-5 text-slate-500 dark:border-slate-700 dark:text-slate-400">
                        {item.published_at ? <p>Diterbitkan {formatWIB(item.published_at)}{item.published_by ? ` · oleh ${item.published_by_name || "Admin"}` : ""}</p> : null}
                        {item.stopped_at ? <p>Ditarik {formatWIB(item.stopped_at)}{item.stopped_by ? ` · oleh ${item.stopped_by_name || "Admin"}` : ""}</p> : null}
                      </div>
                    ) : null}
                  </div>
                  <div className="flex w-full flex-wrap items-center gap-2 xl:ml-auto xl:w-fit xl:flex-nowrap xl:justify-end">
                    <Button variant="outline" size="lg" className="h-9 min-w-0 gap-1 rounded-xl px-1.5 text-[0.7rem] font-semibold [&_svg]:size-3.5 sm:h-11 sm:gap-2 sm:px-4 sm:text-sm sm:[&_svg]:size-4" onClick={() => setPreview(item)}><Eye /> Pratinjau</Button>
                    {item.status === "DRAFT" ? <>
                      <Button variant="outline" size="lg" className="h-9 min-w-0 gap-1 rounded-xl border-sky-300 bg-sky-50 px-1.5 text-[0.7rem] font-semibold text-sky-800 shadow-sm hover:border-sky-400 hover:bg-sky-100 hover:text-sky-950 active:bg-sky-200 dark:border-sky-800 dark:bg-sky-950/45 dark:text-sky-200 dark:hover:border-sky-700 dark:hover:bg-sky-900/60 dark:hover:text-sky-100 dark:active:bg-sky-900 [&_svg]:size-3.5 sm:h-11 sm:gap-2 sm:px-4 sm:text-sm sm:[&_svg]:size-4" onClick={() => openEdit(item)}><SquarePen /> Edit</Button>
                      <Button variant="success" size="lg" className="h-9 min-w-0 gap-1 rounded-xl px-1.5 text-[0.7rem] font-semibold [&_svg]:size-3.5 sm:h-11 sm:gap-2 sm:px-4 sm:text-sm sm:[&_svg]:size-4" onClick={() => setPendingAction({ kind: "publish", item })}><CheckCircle2 /> Terbitkan</Button>
                    </> : null}
                    {item.status === "LIVE" || item.status === "SCHEDULED" ? <Button variant="outline" size="lg" className="h-11 rounded-xl px-4 text-sm font-semibold" onClick={() => setPendingAction({ kind: "stop", item })}>{item.status === "SCHEDULED" ? "Batalkan jadwal" : "Tarik pengumuman"}</Button> : null}
                    <Button
                      variant="outline"
                      size="lg"
                      className="h-9 min-w-0 gap-1 rounded-xl border-rose-300 bg-rose-50 px-1.5 text-[0.7rem] font-semibold text-rose-700 transition-[background-color,border-color,color,box-shadow,transform] duration-200 hover:-translate-y-0.5 hover:border-rose-400 hover:bg-rose-100 hover:text-rose-900 active:translate-y-0 active:scale-[0.96] active:bg-rose-200 disabled:cursor-not-allowed disabled:opacity-50 dark:border-rose-900/80 dark:bg-rose-950/40 dark:text-rose-300 dark:hover:border-rose-800 dark:hover:bg-rose-950/70 dark:hover:text-rose-200 dark:active:bg-rose-900/70 sm:h-11 sm:gap-2 sm:px-4 sm:text-sm [&_svg]:size-3.5 sm:[&_svg]:size-4"
                      onClick={() => setPendingDelete(item)}
                      disabled={item.status === "LIVE"}
                      title={item.status === "LIVE" ? "Pengumuman yang sedang tayang tidak dapat dihapus." : "Hapus pengumuman"}
                    >
                      <Trash2 /> Hapus
                    </Button>
                  </div>
                </div>
              </article>
                ))}
              </div>
          </section>
          </section>

          <AnnouncementDraftModal
            key={`${editing?.id ?? "new"}:${formInstance}`}
            open={formOpen}
            editing={editing}
            previewOpen={Boolean(preview)}
            onPreview={setPreview}
            onOpenChange={(open) => {
              if (!open && preview) return;
              setFormOpen(open);
              if (!open) setEditing(null);
            }}
          />

          <PremiumModal
            open={Boolean(preview)}
            onOpenChange={(open) => !open && setPreview(null)}
            title="Pratinjau pengumuman"
            titleClassName="text-xl sm:text-[1.35rem]"
            description="Pratinjau tidak menerbitkan pesan dan tidak memakai jatah pop-up."
            icon={Eye}
            modal
            footerClassName="border-t-0 bg-transparent px-4 pb-4 pt-0 dark:bg-transparent sm:px-[1.45rem] sm:pb-[1.55rem]"
            footer={(
              <div className={premiumModalActionsClassName}>
                <Button
                  variant="outline"
                  className="h-12 min-w-0 flex-1 rounded-[1.1rem] border-slate-200 px-3 text-sm font-semibold text-slate-600 transition-[background-color,border-color,color,box-shadow,transform] duration-200 hover:-translate-y-0.5 hover:border-slate-400 hover:bg-slate-200 hover:text-slate-950 hover:shadow-[0_14px_28px_rgba(15,23,42,0.14)] active:translate-y-0 active:scale-[0.96] active:bg-slate-300 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:shadow-none dark:hover:border-slate-500 dark:hover:bg-slate-700 dark:hover:text-white dark:hover:shadow-none dark:active:bg-slate-700 sm:flex-none sm:px-5"
                  onClick={() => setPreview(null)}
                >
                  Tutup
                </Button>
              </div>
            )}
          >
            {preview ? <AnnouncementPreview value={preview} /> : null}
          </PremiumModal>

          <PremiumModal
            open={Boolean(pendingAction)}
            onOpenChange={(open) => !open && setPendingAction(null)}
            title={pendingAction?.kind === "publish"
              ? "Terbitkan pengumuman?"
              : pendingAction?.item.status === "SCHEDULED"
                ? "Batalkan jadwal?"
                : "Tarik pengumuman?"}
            description={pendingAction
              ? pendingAction.kind === "publish"
                ? `Pengumuman ini akan ditayangkan untuk ${audienceLabel(pendingAction.item.audience)}${pendingAction.item.validity_mode === "PERMANENT" ? " mulai setelah diterbitkan dan berlaku sepanjang waktu." : " pada jadwal yang dipilih."}`
                : pendingAction.item.status === "SCHEDULED"
                  ? `Jadwal “${pendingAction.item.title}” untuk ${audienceLabel(pendingAction.item.audience)} dibatalkan sebelum mulai. Pesan tidak akan tersedia bagi penerima dan riwayat admin tetap tersimpan.`
                  : `“${pendingAction.item.title}” akan berhenti ditampilkan untuk ${audienceLabel(pendingAction.item.audience)} dan tidak lagi tersedia di daftar maupun pop-up penerima. Riwayat admin tetap tersimpan.`
              : "Konfirmasi tindakan pengumuman."}
            icon={pendingAction?.kind === "stop" ? Archive : CheckCircle2}
            className="sm:!max-w-[640px]"
            footerClassName="border-0 bg-transparent p-0 dark:bg-transparent"
            footer={(
              <ModalActions
                isPending={publishMutation.isPending || stopMutation.isPending}
                onCancel={() => setPendingAction(null)}
                onSubmit={() => {
                  if (!pendingAction) return;
                  if (pendingAction.kind === "publish") {
                    publishMutation.mutate(pendingAction.item.id);
                  } else {
                    stopMutation.mutate(pendingAction.item.id);
                  }
                }}
                submitLabel={pendingAction?.kind === "publish"
                  ? "Terbitkan sekarang"
                  : pendingAction?.item.status === "SCHEDULED"
                    ? "Batalkan jadwal"
                    : "Tarik pengumuman"}
                submitPendingLabel={pendingAction?.kind === "publish"
                  ? "Menerbitkan…"
                  : pendingAction?.item.status === "SCHEDULED"
                    ? "Membatalkan jadwal…"
                    : "Menarik…"}
                cancelLabel="Kembali"
                submitIcon={pendingAction?.kind === "stop" ? Archive : CheckCircle2}
                submitVariant={pendingAction?.kind === "stop" ? "destructive" : "success"}
                submitDisabled={!pendingAction}
                className="mt-0 px-4 pb-4 pt-5 sm:px-[1.45rem] sm:pb-[1.55rem]"
              />
            )}
          >
            {pendingAction ? (
              <div className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50/80 p-4 dark:border-slate-700 dark:bg-slate-800/70">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-500 dark:text-slate-400">Judul pengumuman</p>
                  <p className="mt-1 break-words text-base font-semibold leading-6 text-slate-900 dark:text-slate-100">{pendingAction.item.title}</p>
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-500 dark:text-slate-400">Isi pesan</p>
                  <p className="mt-1 whitespace-pre-wrap break-words text-sm leading-6 text-slate-700 dark:text-slate-200">{pendingAction.item.body}</p>
                </div>
                <p className="border-t border-slate-200 pt-3 text-sm leading-6 text-slate-600 dark:border-slate-700 dark:text-slate-300">
                  {announcementWindow(pendingAction.item)} · Pop-up {pendingAction.item.popup_limit === 0 ? "mati" : `${pendingAction.item.popup_limit} kali`}
                </p>
              </div>
            ) : null}
          </PremiumModal>

          <PremiumModal
            open={Boolean(pendingDelete)}
            onOpenChange={(open) => {
              if (!open && !deleteMutation.isPending) setPendingDelete(null);
            }}
            title="Hapus pengumuman?"
            description={pendingDelete
              ? `“${pendingDelete.title}” akan dihapus dari daftar admin dan tidak lagi ditampilkan kepada penerima.`
              : "Konfirmasi penghapusan pengumuman."}
            icon={Trash2}
            className="sm:!max-w-[640px]"
            footerClassName="border-0 bg-transparent p-0 dark:bg-transparent"
            footer={(
              <ModalActions
                isPending={deleteMutation.isPending}
                onCancel={() => setPendingDelete(null)}
                onSubmit={() => {
                  if (pendingDelete && pendingDelete.status !== "LIVE") {
                    deleteMutation.mutate(pendingDelete.id);
                  }
                }}
                submitLabel="Hapus pengumuman"
                submitPendingLabel="Menghapus…"
                cancelLabel="Batal"
                submitIcon={Trash2}
                submitVariant="destructive"
                submitDisabled={!pendingDelete || pendingDelete.status === "LIVE"}
                className="mt-0 px-4 pb-4 pt-5 sm:px-[1.45rem] sm:pb-[1.55rem]"
              />
            )}
          >
            {pendingDelete ? (
              <div className="space-y-3 rounded-2xl border border-rose-200 bg-rose-50/70 p-4 dark:border-rose-900/70 dark:bg-rose-950/25">
                <p className="break-words text-base font-semibold leading-6 text-slate-900 dark:text-slate-100">
                  {pendingDelete.title}
                </p>
                <p className="text-sm leading-6 text-slate-600 dark:text-slate-300">
                  Pengumuman yang sedang tayang tidak dapat dihapus. Item ini akan hilang dari daftar dan tidak bisa dibuka penerima.
                </p>
              </div>
            ) : null}
          </PremiumModal>
        </div>
      )}
    </AdminShell>
  );
}

function AnnouncementDraftModal({
  open,
  editing,
  previewOpen,
  onPreview,
  onOpenChange,
}: {
  open: boolean;
  editing: AdminAnnouncement | null;
  previewOpen: boolean;
  onPreview: (value: AnnouncementDraftPayload) => void;
  onOpenChange: (open: boolean) => void;
}) {
  const client = useQueryClient();
  const [form, setForm] = useState<FormState>(() => formFromAnnouncement(editing));
  const [formError, setFormError] = useState("");
  const formErrorRef = useRef<HTMLParagraphElement>(null);

  const scrollToFormError = () => {
    window.requestAnimationFrame(() => {
      const behavior = window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "auto"
        : "smooth";
      formErrorRef.current?.scrollIntoView({ behavior, block: "center" });
    });
  };

  const saveMutation = useMutation({
    mutationFn: (payload: AnnouncementDraftPayload) =>
      editing
        ? updateAdminAnnouncementDraft(editing.id, payload)
        : createAdminAnnouncementDraft(payload),
    onSuccess: () => {
      toast.success(editing ? "Draft diperbarui." : "Draft pengumuman dibuat.");
      onOpenChange(false);
      void client.invalidateQueries({ queryKey: ["admin-announcements"] });
    },
    onError: (error: Error) => {
      setFormError(error.message);
      scrollToFormError();
    },
  });

  const payloadFromForm = (): AnnouncementDraftPayload | null => {
    if (!form.audience) {
      setFormError("Pilih target Siswa, Guru, atau Keduanya.");
      return null;
    }
    if (!form.validityMode) {
      setFormError("Pilih masa berlaku pengumuman.");
      return null;
    }
    if (!form.title.trim() || !form.body.trim()) {
      setFormError("Judul dan isi pesan wajib diisi.");
      return null;
    }
    if (form.validityMode === "LIMITED" && (!form.startsAt || !form.endsAt)) {
      setFormError("Waktu mulai dan waktu akhir wajib diisi untuk masa berlaku terbatas.");
      return null;
    }
    return {
      title: form.title.trim(),
      body: form.body.trim(),
      audience: form.audience,
      category: form.category,
      validity_mode: form.validityMode,
      starts_at: form.validityMode === "LIMITED" ? asWIBTimestamp(form.startsAt) : null,
      ends_at: form.validityMode === "LIMITED" ? asWIBTimestamp(form.endsAt) : null,
      popup_limit: Number(form.popupLimit),
    };
  };

  const saveDraft = () => {
    setFormError("");
    const payload = payloadFromForm();
    if (payload) saveMutation.mutate(payload);
    else scrollToFormError();
  };

  const previewForm = () => {
    setFormError("");
    const payload = payloadFromForm();
    if (payload) onPreview(payload);
    else scrollToFormError();
  };

  const requestOpenChange = (nextOpen: boolean) => {
    if (!nextOpen && (saveMutation.isPending || previewOpen)) return;
    onOpenChange(nextOpen);
  };

  return (
    <PremiumModal
      open={open}
      onOpenChange={requestOpenChange}
      title={editing ? "Edit draft pengumuman" : "Buat draft pengumuman"}
      description="Isi pesan dan waktu tayang. Draft belum terlihat oleh siswa atau guru."
      icon={Megaphone}
      disablePointerDismissal={saveMutation.isPending || previewOpen}
      footerClassName="border-t-0 bg-transparent px-4 pb-4 pt-0 dark:bg-transparent sm:px-[1.45rem] sm:pb-[1.55rem]"
      footer={(
        <div className="relative mt-6 grid w-full grid-cols-2 gap-3 pt-5 before:absolute before:inset-x-0 before:top-0 before:h-px before:bg-[linear-gradient(90deg,rgba(16,185,129,0.06)_0%,rgba(16,185,129,0.22)_22%,rgba(148,163,184,0.2)_52%,rgba(16,185,129,0.22)_78%,rgba(16,185,129,0.06)_100%)] sm:flex sm:items-center sm:justify-end">
          <Button
            type="button"
            variant="secondary"
            size="lg"
            className="col-span-2 h-12 w-full min-w-0 rounded-[1.1rem] px-5 text-sm font-semibold sm:col-span-1 sm:w-auto sm:flex-none"
            onClick={previewForm}
            disabled={saveMutation.isPending}
          >
            <Eye /> Pratinjau
          </Button>
          <ModalActions
            isPending={saveMutation.isPending}
            onCancel={() => requestOpenChange(false)}
            onSubmit={saveDraft}
            submitLabel="Simpan draft"
            submitDisabled={saveMutation.isPending}
            className="col-span-2 mt-0 w-full pt-0 before:hidden sm:w-auto"
          />
        </div>
      )}
    >
      <div className="grid gap-5">
        <div className="grid gap-5 sm:grid-cols-2">
          <FormField label="Judul" className="sm:col-span-2">
            <Input
              className="h-12 sm:h-14"
              maxLength={160}
              value={form.title}
              onChange={(event) =>
                setForm((current) => ({ ...current, title: event.target.value }))
              }
              placeholder="Contoh: Pembaruan fitur absensi"
            />
          </FormField>
          <FormField label="Target audiens"><RadixSelectField triggerClassName={formSelectTriggerClassName} value={form.audience} onValueChange={(value) => setForm((current) => ({ ...current, audience: value as FormState["audience"] }))} placeholder="Pilih target" options={[{ value: "STUDENT", label: "Siswa" }, { value: "TEACHER", label: "Guru" }, { value: "BOTH", label: "Siswa dan guru" }]} /></FormField>
          <FormField label="Kategori"><RadixSelectField triggerClassName={formSelectTriggerClassName} value={form.category} onValueChange={(value) => setForm((current) => ({ ...current, category: value as AnnouncementCategory }))} placeholder="Pilih kategori" options={[{ value: "SCHOOL_INFO", label: "Info sekolah" }, { value: "FEATURE_UPDATE", label: "Pembaruan fitur" }]} /></FormField>
          <FormField label="Pop-up per akun"><RadixSelectField triggerClassName={formSelectTriggerClassName} value={form.popupLimit} onValueChange={(value) => setForm((current) => ({ ...current, popupLimit: value }))} placeholder="Pilih frekuensi" options={[{ value: "0", label: "Mati" }, ...Array.from({ length: 10 }, (_, index) => ({ value: String(index + 1), label: `${index + 1} kali` }))]} /></FormField>
          <FormField label="Masa berlaku"><RadixSelectField triggerClassName={formSelectTriggerClassName} value={form.validityMode} onValueChange={(value) => setForm((current) => ({ ...current, validityMode: value as AnnouncementValidityMode }))} placeholder="Pilih Periode" options={[{ value: "PERMANENT", label: "Sepanjang waktu" }, { value: "LIMITED", label: "Terbatas" }]} /></FormField>
          {form.validityMode === "LIMITED" ? <>
            <AnnouncementDateTimeField label="Mulai tayang (WIB)" value={form.startsAt} onChange={(startsAt) => setForm((current) => ({ ...current, startsAt }))} />
            <AnnouncementDateTimeField label="Akhir tayang (WIB)" value={form.endsAt} onChange={(endsAt) => setForm((current) => ({ ...current, endsAt }))} />
          </> : form.validityMode === "PERMANENT" ? <p className="sm:col-span-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-sm leading-6 text-emerald-800 dark:border-emerald-900/70 dark:bg-emerald-950/30 dark:text-emerald-200">Pengumuman mulai berlaku saat diterbitkan dan tidak memiliki tanggal akhir.</p> : null}
          <FormField
            label="Isi pesan"
            hint="Teks biasa. Jangan masukkan data pribadi atau kredensial."
            className="sm:col-span-2"
          >
            <Textarea
              className={formTextareaFieldClassName}
              maxLength={4000}
              rows={6}
              value={form.body}
              onChange={(event) =>
                setForm((current) => ({ ...current, body: event.target.value }))
              }
              placeholder="Tulis isi pengumuman yang ingin disampaikan…"
            />
          </FormField>
        </div>
        {formError ? <p ref={formErrorRef} role="alert" className="scroll-m-6 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-200">{formError}</p> : null}
      </div>
    </PremiumModal>
  );
}

function formFromAnnouncement(announcement: AdminAnnouncement | null): FormState {
  if (!announcement) return initialForm();

  return {
    title: announcement.title,
    body: announcement.body,
    audience: announcement.audience,
    category: announcement.category,
    validityMode: announcement.validity_mode ?? (announcement.ends_at ? "LIMITED" : "PERMANENT"),
    startsAt: announcement.starts_at ? localWIBInput(new Date(announcement.starts_at)) : localWIBInput(new Date()),
    endsAt: announcement.ends_at ? localWIBInput(new Date(announcement.ends_at)) : localWIBInput(new Date(Date.now() + 7 * 24 * 60 * 60_000)),
    popupLimit: String(announcement.popup_limit),
  };
}

function AnnouncementPreview({ value }: { value: AnnouncementDraftPayload | AdminAnnouncement }) {
  return <AnnouncementContentPreview value={value} />;
}

const ANNOUNCEMENT_HOUR_OPTIONS = Array.from({ length: 24 }, (_, hour) => {
  const value = String(hour).padStart(2, "0");
  return { value, label: value };
});

const ANNOUNCEMENT_MINUTE_OPTIONS = Array.from({ length: 60 }, (_, minute) => {
  const value = String(minute).padStart(2, "0");
  return { value, label: value };
});

function AnnouncementDateTimeField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [datePart, timePart = "00:00"] = value.split("T");
  const [hour = "00", minute = "00"] = timePart.split(":");
  const selectedDate = parseWIBInputDate(value);

  const updateTime = (nextHour: string, nextMinute: string) => {
    if (datePart) onChange(`${datePart}T${nextHour}:${nextMinute}`);
  };

  return (
    <fieldset className="grid min-w-0 content-start gap-2">
      <legend className="text-sm font-semibold text-slate-800 dark:text-slate-100">{label}</legend>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger
          type="button"
          aria-label={`${label}: ${selectedDate ? formatCalendarDate(selectedDate) : "Pilih tanggal"}`}
          className="group flex h-12 w-full items-center justify-between gap-3 rounded-[1.1rem] border border-slate-300/80 bg-[linear-gradient(180deg,#ffffff_0%,#f5fbf7_100%)] px-3 text-left text-sm font-medium text-slate-700 shadow-[0_8px_20px_rgba(15,23,42,0.04)] outline-none transition-[border-color,box-shadow,background-color] hover:border-emerald-400 focus-visible:border-emerald-500 focus-visible:ring-4 focus-visible:ring-emerald-200/80 data-open:border-emerald-500 data-open:ring-4 data-open:ring-emerald-200/80 dark:border-slate-600 dark:!bg-none dark:!bg-input/30 dark:text-slate-100 dark:shadow-none dark:hover:border-emerald-500 dark:hover:bg-input/50 dark:focus-visible:ring-emerald-500/25 sm:h-14 sm:px-4"
        >
          <span className="truncate">{selectedDate ? formatCalendarDate(selectedDate) : "Pilih tanggal"}</span>
          <CalendarDays aria-hidden="true" className="size-4 shrink-0 text-emerald-600" />
        </PopoverTrigger>
        <PopoverContent
          align="start"
          sideOffset={8}
          className="z-[100] w-auto max-w-[calc(100vw-2rem)] overflow-hidden rounded-[1.35rem] border border-slate-200 bg-white p-2 shadow-[0_24px_70px_rgba(15,23,42,0.18)] dark:border-slate-700 dark:bg-slate-900"
        >
          <Calendar
            mode="single"
            selected={selectedDate}
            onSelect={(date) => {
              if (!date) return;
              onChange(`${formatWIBInputDate(date)}T${timePart}`);
              setOpen(false);
            }}
          />
        </PopoverContent>
      </Popover>
      <div className="grid grid-cols-2 gap-2">
        <label className="grid min-w-0 gap-1 text-xs font-medium text-slate-600 dark:text-slate-300">
          <span>Jam</span>
          <RadixSelectField
            value={hour}
            onValueChange={(nextHour) => updateTime(nextHour, minute)}
            placeholder="Pilih jam"
            options={ANNOUNCEMENT_HOUR_OPTIONS}
          />
        </label>
        <label className="grid min-w-0 gap-1 text-xs font-medium text-slate-600 dark:text-slate-300">
          <span>Menit</span>
          <RadixSelectField
            value={minute}
            onValueChange={(nextMinute) => updateTime(hour, nextMinute)}
            placeholder="Pilih menit"
            options={ANNOUNCEMENT_MINUTE_OPTIONS}
          />
        </label>
      </div>
    </fieldset>
  );
}

function parseWIBInputDate(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})T\d{2}:\d{2}$/.exec(value);
  if (!match) return undefined;
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12);
}

function formatWIBInputDate(date: Date) {
  const year = String(date.getFullYear()).padStart(4, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatCalendarDate(date: Date) {
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

function StatusBadge({ status }: { status: AnnouncementStatus }) {
  return (
    <Badge variant="outline" className={`h-6 gap-1.5 px-2.5 font-semibold ${announcementBadgeClassNames[status]}`}>
      <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
      {statusLabels[status]}
    </Badge>
  );
}

function AnnouncementMeta({ label, value, className = "" }: { label: string; value: string; className?: string }) {
  return (
    <div className={`min-w-0 ${className}`}>
      <dt className="text-[0.65rem] font-semibold uppercase tracking-[0.08em] text-slate-500 dark:text-slate-400">{label}</dt>
      <dd className="mt-1 break-words text-sm font-medium leading-5 text-slate-700 dark:text-slate-300">{value}</dd>
    </div>
  );
}

function audienceLabel(audience: AnnouncementAudience) {
  if (audience === "STUDENT") return "Siswa";
  if (audience === "TEACHER") return "Guru";
  return "Siswa dan guru";
}

function localWIBInput(date: Date) {
  const parts = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Jakarta",
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).format(date);
  return parts.replace(" ", "T");
}

function asWIBTimestamp(value: string) {
  return `${value.length === 16 ? `${value}:00` : value}+07:00`;
}

function formatWIB(value: string) {
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Jakarta",
  }).format(new Date(value));
}
