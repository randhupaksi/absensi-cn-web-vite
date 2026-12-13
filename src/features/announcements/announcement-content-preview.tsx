import { Badge } from "@/components/ui/badge";
import type { AdminAnnouncement, AnnouncementDraftPayload } from "@/types/announcement";
import { BadgeCheck, CalendarDays } from "lucide-react";

export type AnnouncementPreviewValue = Pick<
  AnnouncementDraftPayload,
  "title" | "body" | "validity_mode" | "starts_at" | "ends_at"
> & Partial<Pick<AdminAnnouncement, "published_by" | "published_by_name" | "published_at">>;

export function AnnouncementContentPreview({ value, showSchedule = true }: { value: AnnouncementPreviewValue; showSchedule?: boolean }) {
  const publishedAt = value.published_at ?? null;
  const publisherName = value.published_by_name?.trim() || (value.published_by || publishedAt ? "Admin" : null);
  const schedule = value.validity_mode === "PERMANENT" || !value.ends_at
    ? "Berlaku sepanjang waktu setelah diterbitkan."
    : value.starts_at
      ? `Jadwal: ${formatWIB(value.starts_at)} – ${formatWIB(value.ends_at)} WIB`
      : "Jadwal belum diatur.";

  return (
    <div className="grid gap-5 sm:gap-6">
      <header className="grid gap-3">
        <h2 className="text-2xl font-semibold leading-tight tracking-[-0.025em] text-slate-900 dark:text-slate-100 sm:text-[1.65rem]">
          {value.title || "Judul pengumuman"}
        </h2>
        <div className="grid justify-items-start gap-1.5">
          {publisherName ? (
            <Badge
              variant="secondary"
              className="h-auto max-w-full rounded-full border border-emerald-700/25 bg-emerald-50 px-3 py-1 text-left text-xs font-semibold leading-5 whitespace-normal break-words text-emerald-800 dark:border-emerald-700/50 dark:bg-emerald-950/55 dark:text-emerald-300"
            >
              Diterbitkan oleh: {publisherName}
            </Badge>
          ) : (
            <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
              Belum diterbitkan
            </p>
          )}
          {publishedAt ? (
            <p className="text-xs leading-5 text-slate-500 dark:text-slate-400">
              Tanggal terbit: {formatWIB(publishedAt)} WIB
            </p>
          ) : null}
        </div>
      </header>

      <section
        aria-label="Isi pengumuman"
        className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4 dark:border-slate-700/80 dark:bg-slate-900/75 sm:p-5"
      >
        <p className="mb-2 text-xs font-semibold uppercase tracking-[0.1em] text-slate-500 dark:text-slate-400">
          Isi pengumuman
        </p>
        <p className="whitespace-pre-wrap break-words text-sm leading-6 text-slate-700 dark:text-slate-200">
          {value.body || "Isi pengumuman akan tampil di sini."}
        </p>
      </section>

      {showSchedule ? (
        <div className="flex items-start gap-3 border-t border-slate-200 pt-4 dark:border-slate-700">
          <CalendarDays aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-[0.08em] text-slate-500 dark:text-slate-400">
              Masa tayang
            </p>
            <p className="mt-1 break-words text-sm leading-6 text-slate-600 dark:text-slate-300">
              {schedule}
            </p>
          </div>
        </div>
      ) : (
        <div className="flex items-start gap-2.5 border-t border-slate-200 pt-4 dark:border-slate-700">
          <BadgeCheck aria-hidden="true" className="mt-1 size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
          <p className="text-sm leading-6 text-slate-600 dark:text-slate-300">
            Informasi ini merupakan pengumuman resmi dari sekolah. Pengumuman ini telah diverifikasi dan disampaikan melalui website absensi digital Citra Negara.
          </p>
        </div>
      )}
    </div>
  );
}

function formatWIB(value: string) {
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Jakarta",
  }).format(new Date(value));
}
