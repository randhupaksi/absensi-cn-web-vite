import type {
  AttendanceCorrectionTicketItem,
  AttendanceCorrectionTicketSummary,
} from "@/types/attendance-correction";

type TicketStatus = AttendanceCorrectionTicketSummary["status"];
type ItemState = AttendanceCorrectionTicketItem["state"];

export function effectiveAttendanceStatus(record: {
  status: string;
  effective_status?: string;
}) {
  return record.effective_status?.trim() || record.status;
}

export function formatAttendanceStatus(value?: string) {
  if (!value) return "Belum ditetapkan";
  const labels: Record<string, string> = {
    hadir: "Hadir",
    izin: "Izin",
    sakit: "Sakit",
    alfa: "Alfa",
    belum_absen: "Belum absen",
    belum_tercatat: "Belum tercatat",
  };
  return labels[value.toLowerCase()] ?? value.charAt(0).toUpperCase() + value.slice(1);
}

export function formatCorrectionStatus(value?: string | null) {
  if (!value) return "Belum ditetapkan";
  return value.charAt(0).toUpperCase() + value.slice(1);
}

export function formatCorrectionTicketStatus(value: TicketStatus) {
  const labels: Record<TicketStatus, string> = {
    menunggu: "Menunggu",
    sebagian: "Sebagian diproses",
    diterima: "Diterima",
    ditolak: "Ditolak",
    selesai: "Selesai",
  };
  return labels[value];
}

export function correctionTicketStatusBadgeClassName(value: TicketStatus) {
  const colors: Record<TicketStatus, string> = {
    menunggu:
      "bg-amber-100 text-amber-900 dark:bg-amber-950/50 dark:text-amber-200",
    sebagian:
      "bg-sky-100 text-sky-900 dark:bg-sky-950/45 dark:text-sky-200",
    diterima:
      "bg-emerald-100 text-emerald-900 dark:bg-emerald-950/45 dark:text-emerald-200",
    ditolak:
      "bg-rose-100 text-rose-900 dark:bg-rose-950/45 dark:text-rose-200",
    selesai:
      "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200",
  };
  return `inline-flex max-w-full items-center rounded-full px-2.5 py-1 text-xs font-semibold ${colors[value]}`;
}

export function formatCorrectionItemState(value: ItemState) {
  const labels: Record<ItemState, string> = {
    menunggu: "Menunggu",
    diterima: "Diterima",
    ditolak: "Ditolak",
  };
  return labels[value];
}

export function formatCorrectionSource(value: string) {
  switch (value) {
    case "absensi_harian":
      return "Catatan absensi harian";
    case "alfa_otomatis":
      return "Alfa otomatis · belum dikonfirmasi";
    case "koreksi_rapor":
      return "Koreksi Rapor sebelumnya";
    case "konflik_scope":
      return "Catatan rombel berbeda";
    default:
      return "Belum tercatat";
  }
}

