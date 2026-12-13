"use client";

import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { StudentShell } from "@/features/student/components/shell";
import { StaffShell } from "@/features/staff/components/shell";
import { walasSidebarItems } from "@/features/staff/components/sidebar";
import {
  getRecipientAnnouncement,
  getRecipientAnnouncements,
  markRecipientAnnouncementRead,
} from "@/services/announcement.service";
import type { RecipientAnnouncement } from "@/types/announcement";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, BellRing, Check, CircleAlert, Clock3, LoaderCircle, Megaphone, RefreshCw } from "lucide-react";
import { AppLink as Link } from "@/components/router/app-link";
import { useParams } from "react-router-dom";
import { toast } from "sonner";

type Props = { audience: "student" | "teacher" };

export function StudentAnnouncementsPage() {
  return <RecipientAnnouncementsPage audience="student" />;
}

export function TeacherAnnouncementsPage() {
  return <RecipientAnnouncementsPage audience="teacher" />;
}

export function RecipientAnnouncementsPage({ audience }: Props) {
  if (audience === "student") {
    return (
      <StudentShell>
        {() => <AnnouncementContent audience={audience} />}
      </StudentShell>
    );
  }

  return (
    <StaffShell
      expectedRole="walas"
      sidebarItems={walasSidebarItems}
      userLabel="Guru"
      eyebrow="Portal Guru"
      resolveTitle={() => "Pengumuman"}
    >
      {() => <AnnouncementContent audience={audience} />}
    </StaffShell>
  );
}

function AnnouncementContent({ audience }: Props) {
  const { id = "" } = useParams();
  const queryClient = useQueryClient();
  const listQuery = useQuery({
    queryKey: ["announcements", audience],
    queryFn: getRecipientAnnouncements,
    staleTime: 0,
    refetchOnWindowFocus: true,
  });
  const detailQuery = useQuery({
    queryKey: ["announcements", audience, id],
    queryFn: () => getRecipientAnnouncement(id),
    enabled: Boolean(id),
  });
  const readMutation = useMutation({
    mutationFn: () => markRecipientAnnouncementRead(id),
    onSuccess: (updated) => {
      queryClient.setQueryData(["announcements", audience, id], updated);
      queryClient.setQueryData<RecipientAnnouncement[]>(
        ["announcements", audience],
        (current) =>
          current?.map((item) => (item.id === updated.id ? updated : item)),
      );
      toast.success("Pengumuman ditandai sudah dibaca.");
    },
    onError: (error: Error) => toast.error("Belum berhasil ditandai", { description: error.message }),
  });

  const announcement = detailQuery.data;
  const isDetail = Boolean(id);

  return (
    <section className="w-full min-w-0 space-y-5 rounded-[28px] border border-white/75 bg-white/90 p-4 shadow-[0_20px_52px_rgba(15,23,42,0.08)] dark:border-slate-700 dark:bg-slate-900 sm:p-6">
      <header className="flex flex-col gap-4 border-b border-slate-200/80 pb-5 dark:border-slate-700">
        {isDetail ? (
          <Button
            variant="outline"
            size="pill"
            className="w-fit self-start text-base"
            render={<Link href={announcementHome(audience)} />}
          >
            <ArrowLeft aria-hidden="true" /> Kembali
          </Button>
        ) : null}
        <div className="flex items-start gap-3">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
            {isDetail ? <BellRing className="size-5" /> : <Megaphone className="size-5" />}
          </span>
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-700 dark:text-emerald-300">
              Informasi sekolah
            </p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-950 dark:text-white">
              {isDetail ? announcement?.title ?? "Detail pengumuman" : "Pengumuman"}
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600 dark:text-slate-300">
              {isDetail
                ? "Pesan sekolah yang dapat dibuka kembali selama akunmu berwenang melihatnya."
                : "Info sekolah dan pembaruan fitur untuk akunmu."}
            </p>
          </div>
        </div>
      </header>

      {isDetail ? (
        <AnnouncementDetail
          announcement={announcement}
          isLoading={detailQuery.isLoading}
          errorMessage={detailQuery.error?.message}
          isSavingRead={readMutation.isPending}
          onMarkRead={() => readMutation.mutate()}
        />
      ) : (
        <AnnouncementList
          announcements={listQuery.data ?? []}
          isLoading={listQuery.isLoading}
          errorMessage={listQuery.error?.message}
          isRefreshing={listQuery.isFetching}
          onRetry={() => void listQuery.refetch()}
          audience={audience}
        />
      )}
    </section>
  );
}

function AnnouncementList({
  announcements,
  isLoading,
  errorMessage,
  isRefreshing,
  onRetry,
  audience,
}: {
  announcements: RecipientAnnouncement[];
  isLoading: boolean;
  errorMessage?: string;
  isRefreshing: boolean;
  onRetry: () => void;
  audience: Props["audience"];
}) {
  if (isLoading) return <StatusPanel title="Memuat pengumuman…" variant="loading" icon={<LoaderCircle className="animate-spin" />} />;
  if (errorMessage) return <ErrorState
    icon={CircleAlert}
    size="section"
    title="Pengumuman belum dapat dimuat"
    description={errorMessage}
    action={<Button variant="outline" size="pill" onClick={onRetry} disabled={isRefreshing}><RefreshCw className={isRefreshing ? "animate-spin" : ""} /> Coba lagi</Button>}
  />;
  if (announcements.length === 0) {
    return <EmptyState
      size="section"
      role="status"
      icon={Megaphone}
      title="Belum ada pengumuman"
      description="Pengumuman sekolah dan pembaruan fitur untuk akunmu akan muncul di sini. Periksa kembali nanti untuk kabar terbaru."
      action={<Button type="button" variant="secondary" size="pill" onClick={onRetry} disabled={isRefreshing}><RefreshCw className={isRefreshing ? "animate-spin" : ""} /> Periksa lagi</Button>}
    />;
  }

  return (
    <ul className="grid gap-3" aria-label="Daftar pengumuman">
      {announcements.map((item, index) => (
        <li key={item.id}>
          <Link
            href={`${announcementHome(audience)}/${encodeURIComponent(item.id)}`}
            className="flex min-h-24 flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 dark:border-slate-700 dark:bg-slate-900 sm:flex-row sm:items-center sm:justify-between"
          >
            <span className="flex min-w-0 items-start gap-3">
              <span aria-hidden="true" className="flex size-7 shrink-0 items-center justify-center rounded-lg border border-emerald-200/80 bg-emerald-50 text-[11px] font-bold tabular-nums text-emerald-800 dark:border-emerald-800/70 dark:bg-emerald-950/45 dark:text-emerald-200">
                {String(index + 1).padStart(2, "0")}
              </span>
              <span className="min-w-0">
                <span className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-slate-900 dark:text-slate-100">{item.title}</span>
                  {!item.read_at ? <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">Baru</span> : null}
                </span>
                <span className="mt-1 block line-clamp-2 text-sm leading-6 text-slate-600 dark:text-slate-300">{item.body}</span>
                <span className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span>{item.category === "FEATURE_UPDATE" ? "Pembaruan fitur" : "Info sekolah"}</span>
                  <span aria-hidden="true">·</span>
                  <span>{formatWIB(item.published_at)}</span>
                  {item.status === "ENDED" ? <><span aria-hidden="true">·</span><span>Periode berakhir</span></> : null}
                </span>
              </span>
            </span>
            <span className="group/open inline-flex min-h-11 shrink-0 items-center justify-center gap-2 self-end rounded-xl border border-emerald-300 bg-emerald-50 px-4 text-sm font-semibold text-emerald-800 transition-[border-color,background-color,transform,box-shadow] duration-150 hover:-translate-y-px hover:border-emerald-400 hover:bg-emerald-100 hover:shadow-[0_8px_18px_rgba(16,185,129,0.14)] active:translate-y-0 active:scale-[0.97] active:bg-emerald-200/75 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200 dark:hover:border-emerald-700 dark:hover:bg-emerald-950/70 dark:hover:shadow-none dark:active:bg-emerald-950 sm:self-center">
              Buka <ArrowRight aria-hidden="true" className="size-4 transition-transform duration-150 group-hover/open:translate-x-0.5" />
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

function AnnouncementDetail({
  announcement,
  isLoading,
  errorMessage,
  isSavingRead,
  onMarkRead,
}: {
  announcement?: RecipientAnnouncement;
  isLoading: boolean;
  errorMessage?: string;
  isSavingRead: boolean;
  onMarkRead: () => void;
}) {
  if (isLoading) return <StatusPanel title="Memuat detail…" variant="loading" icon={<LoaderCircle className="animate-spin" />} />;
  if (errorMessage || !announcement) return <ErrorState icon={CircleAlert} size="section" title="Pengumuman tidak tersedia" description={errorMessage ?? "Pesan ini mungkin sudah dihentikan atau tidak ditujukan untuk akunmu."} />;

  return (
    <article className="space-y-5">
      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
        <span className="rounded-full bg-emerald-50 px-3 py-1.5 font-semibold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">{announcement.category === "FEATURE_UPDATE" ? "Pembaruan fitur" : "Info sekolah"}</span>
        <span className="inline-flex items-center gap-1"><Clock3 className="size-3.5" /> Diterbitkan {formatWIB(announcement.published_at)}</span>
        {announcement.status === "ENDED" ? <span className="rounded-full bg-slate-100 px-3 py-1.5 font-medium dark:bg-slate-800">Periode berakhir</span> : null}
        {announcement.read_at ? <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-300"><Check className="size-3.5" /> Sudah dibaca</span> : null}
      </div>
      <div className="max-w-3xl whitespace-pre-wrap break-words text-[15px] leading-7 text-slate-700 dark:text-slate-200">{announcement.body}</div>
      <p className="text-xs text-slate-500 dark:text-slate-400">{announcement.validity_mode === "PERMANENT" || !announcement.ends_at ? "Berlaku sepanjang waktu." : `Berlaku ${formatWIB(announcement.starts_at)} – ${formatWIB(announcement.ends_at)} (WIB)`}</p>
      {!announcement.read_at ? (
        <div className="flex flex-col-reverse gap-2 border-t border-slate-200 pt-4 dark:border-slate-700 sm:flex-row sm:justify-end">
          <Button variant="outline" disabled={isSavingRead} onClick={onMarkRead}>{isSavingRead ? "Menyimpan…" : "Tandai sudah dibaca"}</Button>
        </div>
      ) : null}
    </article>
  );
}

function StatusPanel({
  title,
  description,
  icon,
  action,
  variant,
}: {
  title: string;
  description?: string;
  icon?: React.ReactNode;
  action?: React.ReactNode;
  variant: "loading" | "error";
}) {
  const isError = variant === "error";
  return (
    <div className="relative isolate grid min-h-56 place-items-center overflow-hidden rounded-[26px] border border-dashed border-slate-300/80 bg-[radial-gradient(circle_at_top,rgba(16,185,129,0.08),transparent_58%)] bg-slate-50/70 px-5 py-8 text-center dark:border-slate-700 dark:bg-slate-900/60 sm:p-9" role={isError ? "alert" : "status"}>
      <div aria-hidden="true" className={`pointer-events-none absolute -top-10 left-1/2 size-36 -translate-x-1/2 rounded-full blur-3xl ${isError ? "bg-amber-200/40 dark:bg-amber-900/25" : "bg-emerald-200/35 dark:bg-emerald-900/30"}`} />
      <div className="relative z-10 max-w-lg">
        <span aria-hidden="true" className={`mx-auto flex size-14 items-center justify-center rounded-2xl border shadow-sm dark:shadow-none ${isError ? "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200" : "border-emerald-200/70 bg-white/90 text-emerald-700 dark:border-emerald-800/70 dark:bg-slate-800 dark:text-emerald-300"}`}>
          {icon ?? <Clock3 className="size-5" />}
        </span>
        <p className="mt-4 text-lg font-semibold tracking-tight text-slate-900 dark:text-slate-100">{title}</p>
        {description ? <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300 sm:text-[15px]">{description}</p> : null}
        {action ? <div className="mt-5 flex justify-center">{action}</div> : null}
      </div>
    </div>
  );
}

function announcementHome(audience: Props["audience"]) {
  return audience === "student" ? "/dashboard/student/announcements" : "/dashboard/teacher/announcements";
}

function formatWIB(value: string) {
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Jakarta",
  }).format(new Date(value));
}
