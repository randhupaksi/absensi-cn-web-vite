import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  correctionTicketStatusBadgeClassName,
  formatCorrectionTicketStatus,
} from "@/features/attendance-correction/format";
import { cn } from "@/lib/utils";
import type {
  AttendanceCorrectionComment,
  AttendanceCorrectionTicketDetail,
} from "@/types/attendance-correction";
import { LoaderCircle, MessageSquareText, SendHorizontal } from "lucide-react";
import { useState } from "react";

function formatMessageTime(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Waktu belum tersedia";
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Jakarta",
  }).format(date);
}

export function CorrectionConversation({
  detail,
  viewer,
  onSend,
  isSending,
}: {
  detail: AttendanceCorrectionTicketDetail;
  viewer: "siswa" | "wali_kelas";
  onSend: (body: string) => Promise<void>;
  isSending: boolean;
}) {
  const [message, setMessage] = useState("");
  const pending = detail.ticket.pending_items;

  return (
    <section className="min-w-0 overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-950">
      <header className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 px-4 py-3 dark:border-slate-800 sm:px-5">
        <div className="flex min-w-0 items-start gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
            <MessageSquareText className="size-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h3 className="font-semibold text-slate-950 dark:text-white">
              Percakapan pengajuan
            </h3>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Siswa · Wali kelas · {pending} tanggal masih menunggu
            </p>
          </div>
        </div>
        <span className={correctionTicketStatusBadgeClassName(detail.ticket.status)}>
          {formatCorrectionTicketStatus(detail.ticket.status)}
        </span>
      </header>

      <div
        className="flex max-h-[440px] min-h-[160px] flex-col gap-4 overflow-y-auto bg-slate-50/70 p-4 dark:bg-slate-900/45 sm:p-6"
        aria-label="Pesan dalam pengajuan"
        role="log"
        aria-live="polite"
      >
        {detail.comments.length === 0 ? (
          <div className="m-auto max-w-xs text-center">
            <span className="mx-auto flex size-10 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-400 dark:border-slate-700 dark:bg-slate-950">
              <MessageSquareText className="size-4" aria-hidden="true" />
            </span>
            <p className="mt-2 text-sm font-medium text-slate-700 dark:text-slate-200">
              Belum ada pesan
            </p>
            <p className="mt-1 text-xs leading-5 text-slate-500">
              Gunakan percakapan ini untuk klarifikasi singkat tentang tanggal
              yang diajukan.
            </p>
          </div>
        ) : (
          detail.comments.map((comment) => (
            <CorrectionMessage
              key={comment.id}
              comment={comment}
              own={comment.actor_side === viewer}
            />
          ))
        )}
      </div>

      <form
        className="border-t border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-950 sm:p-5"
        onSubmit={async (event) => {
          event.preventDefault();
          const trimmed = message.trim();
          if (!trimmed || isSending) return;
          try {
            await onSend(trimmed);
            setMessage("");
          } catch {
            // Keep the draft visible so a short message can be retried.
          }
        }}
      >
        <label
          htmlFor="correction-message"
          className="mb-2 block text-xs font-semibold text-slate-700 dark:text-slate-200"
        >
          Pesan klarifikasi
        </label>
        <div className="flex min-w-0 items-center gap-2">
          <Input
            id="correction-message"
            value={message}
            onChange={(event) => setMessage(event.target.value)}
            maxLength={500}
            aria-label="Pesan klarifikasi"
            placeholder="Tulis klarifikasi singkat…"
            className="h-14 min-w-0 rounded-[1.25rem] border-slate-200 bg-slate-50 pr-3 dark:border-slate-700 dark:bg-slate-900"
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.nativeEvent.isComposing) {
                event.preventDefault();
                event.currentTarget.form?.requestSubmit();
              }
            }}
          />
          <Button
            type="submit"
            variant="success"
            size="icon"
            aria-label="Kirim pesan"
            disabled={isSending || message.trim().length === 0}
            className="size-11 shrink-0 rounded-xl"
          >
            {isSending ? (
              <LoaderCircle className="animate-spin" aria-hidden="true" />
            ) : (
              <SendHorizontal aria-hidden="true" />
            )}
          </Button>
        </div>
        <p className="mt-1.5 px-1 text-[11px] text-slate-500">
          Maksimal 500 karakter. Jangan kirim informasi kesehatan yang tidak
          diperlukan.
        </p>
      </form>
    </section>
  );
}

function CorrectionMessage({
  comment,
  own,
}: {
  comment: AttendanceCorrectionComment;
  own: boolean;
}) {
  return (
    <article className={cn("flex min-w-0", own ? "justify-end" : "justify-start")}>
      <div
        className={cn(
          "min-w-0 max-w-[88%] break-words rounded-[22px] border px-4 py-3 text-sm leading-6 sm:max-w-[76%]",
          own
            ? "rounded-br-md border-emerald-300 bg-emerald-600 text-white shadow-[0_12px_26px_rgba(5,150,105,0.18)]"
            : "rounded-bl-md border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200",
        )}
      >
        <p className={cn("mb-1 text-xs font-semibold", own ? "text-emerald-50" : "text-slate-500 dark:text-slate-400")}>
          {comment.actor_name || (comment.actor_side === "siswa" ? "Siswa" : "Wali kelas")}
          <span className="mx-1.5 opacity-60" aria-hidden="true">·</span>
          {comment.actor_side === "siswa" ? "Siswa" : "Wali kelas"}
        </p>
        <p className="whitespace-pre-wrap">{comment.body}</p>
        <p className={cn("mt-1.5 text-[10px]", own ? "text-emerald-50/80" : "text-slate-400")}>
          {formatMessageTime(comment.created_at)}
        </p>
      </div>
    </article>
  );
}

