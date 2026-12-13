/* oxlint-disable react/only-export-components -- Rapor pages share local display helpers and primitives. */

import { useState, type ReactNode } from "react";
import { AppLink } from "@/components/router/app-link";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/ui/error-state";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { format, isValid, parseISO } from "date-fns";
import { id as localeID } from "date-fns/locale";
import {
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  CircleX,
  FileSpreadsheet,
  HeartPulse,
  Users,
} from "lucide-react";
import type { RaporCounts, RaporPeriod } from "@/types/reports";

export const RAPOR_ROOT = "/dashboard/teacher/reports";
export const RAPOR_KELAS = `${RAPOR_ROOT}/class`;

export const buttonClassName =
  "inline-flex min-h-10 items-center justify-center gap-2 rounded-full bg-emerald-700 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-800 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-emerald-500/25 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-emerald-600 dark:hover:bg-emerald-500";

export const secondaryButtonClassName =
  "inline-flex min-h-10 items-center justify-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-emerald-500/20 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800";

export const fieldClassName =
  "min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm outline-none transition placeholder:text-slate-400 focus-visible:border-emerald-500 focus-visible:ring-4 focus-visible:ring-emerald-500/15 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500";

export const raporDisclosureControlClassName =
  "inline-flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-slate-200 bg-white/70 text-slate-500 shadow-sm transition-[transform,border-color,background-color,color,box-shadow] duration-150 ease-out hover:-translate-y-px hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-800 hover:shadow-sm active:translate-y-0 active:scale-95 active:bg-emerald-100 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-emerald-500/20 dark:border-slate-700 dark:bg-slate-900/75 dark:text-slate-300 dark:hover:border-emerald-700 dark:hover:bg-emerald-950/40 dark:hover:text-emerald-200 dark:active:bg-emerald-950/70";

export function getJakartaToday() {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export function semesterForToday(): 1 | 2 {
  const month = Number(
    new Intl.DateTimeFormat("en-US", {
      timeZone: "Asia/Jakarta",
      month: "numeric",
    }).format(new Date()),
  );
  return month >= 7 ? 1 : 2;
}

export function semesterBounds(
  startYear: number,
  endYear: number,
  semester: 1 | 2,
) {
  return semester === 1
    ? { start: `${startYear}-07-01`, end: `${startYear}-12-31` }
    : { start: `${endYear}-01-01`, end: `${endYear}-06-30` };
}

export function reportCutoffMax(period: Pick<RaporPeriod, "period_end">) {
  return period.period_end < getJakartaToday()
    ? period.period_end
    : addDays(getJakartaToday(), -1);
}

function addDays(value: string, amount: number) {
  const date = new Date(`${value}T12:00:00+07:00`);
  date.setDate(date.getDate() + amount);
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

export function formatRaporDate(value: string) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(`${value}T12:00:00+07:00`));
}

export function formatRaporDateTime(value: string) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

export function RaporFilterField({
  id,
  label,
  children,
}: {
  id: string;
  label: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="min-w-0 space-y-1.5">
      <label
        id={`${id}-label`}
        htmlFor={id}
        className="block text-sm font-medium text-slate-700 dark:text-slate-200"
      >
        {label}
      </label>
      {children}
    </div>
  );
}

export function RaporDateField({
  id,
  label,
  value,
  min,
  max,
  onChange,
  disabled = false,
}: {
  id: string;
  label: string;
  value: string;
  min?: string;
  max?: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const parsed = value ? parseISO(value) : undefined;
  const selected = parsed && isValid(parsed) ? parsed : undefined;
  const labelId = `${id}-label`;
  const valueId = `${id}-value`;

  return (
    <RaporFilterField id={id} label={label}>
      <Popover
        open={open && !disabled}
        onOpenChange={(nextOpen) => {
          if (!disabled) setOpen(nextOpen);
        }}
      >
        <PopoverTrigger
          render={
            <Button
              type="button"
              id={id}
              variant="outline"
              aria-labelledby={`${labelId} ${valueId}`}
              disabled={disabled}
            />
          }
          className="h-14 w-full justify-start rounded-[1.25rem] border-slate-300/80 bg-[linear-gradient(180deg,#ffffff_0%,#f5fbf7_100%)] px-4 text-left text-sm font-medium text-slate-700 shadow-[0_14px_30px_rgba(15,23,42,0.05),inset_0_1px_0_rgba(255,255,255,0.95)] hover:border-emerald-400 hover:bg-white focus-visible:ring-4 focus-visible:ring-emerald-200/80 dark:border-slate-600 dark:bg-none dark:bg-slate-800 dark:text-slate-100 dark:shadow-none dark:hover:border-emerald-500 dark:focus-visible:ring-emerald-500/25"
        >
          <CalendarDays
            className="size-4 shrink-0 text-emerald-700 dark:text-emerald-300"
            aria-hidden="true"
          />
          <span id={valueId} className="min-w-0 truncate">
            {selected ? formatRaporDate(value) : "Pilih tanggal"}
          </span>
        </PopoverTrigger>
        <PopoverContent
          align="start"
          side="bottom"
          sideOffset={8}
          className="w-auto max-w-[calc(100vw-1.5rem)] rounded-[1.25rem] border border-emerald-200/80 bg-white p-2 shadow-[0_20px_48px_rgba(15,23,42,0.14)] dark:border-slate-700 dark:bg-slate-900 dark:shadow-none"
        >
          <Calendar
            mode="single"
            selected={selected}
            onSelect={(date) => {
              onChange(date ? format(date, "yyyy-MM-dd") : "");
              setOpen(false);
            }}
            disabled={(date) => {
              const dateKey = format(date, "yyyy-MM-dd");
              return Boolean((min && dateKey < min) || (max && dateKey > max));
            }}
            locale={localeID}
            buttonVariant="ghost"
          />
        </PopoverContent>
      </Popover>
    </RaporFilterField>
  );
}

export function reportStatusLabel(status: string) {
  const labels: Record<string, string> = {
    hadir: "Hadir",
    izin: "Izin",
    sakit: "Sakit",
    alfa: "Alfa",
    perlu_dicek: "Perlu dicek",
    sudah_divalidasi: "Tervalidasi",
    diedit: "Dikoreksi",
    belum_divalidasi: "Belum divalidasi",
    belum_dibuka: "Sesi belum dibuka",
    alfa_otomatis: "Alfa otomatis",
    belum_tercatat: "Belum ada catatan",
    fallback_pagi_absensi_harian: "Absensi pagi",
    fallback_pagi_alfa_otomatis: "Alfa otomatis",
    fallback_pagi_belum_tercatat: "Belum ada catatan pagi",
    fallback_pagi_status_tidak_dikenal: "Status sumber perlu dicek",
    fallback_pagi_absensi_rombel_tidak_cocok: "Rombel sumber berbeda",
    override_sesi: "Koreksi sesi mapel",
    absensi_harian: "Absensi harian",
    koreksi_rapor: "Koreksi Walas melalui Rapor",
    absensi_rombel_tidak_cocok: "Rombel catatan tidak cocok",
    sesi_belum_divalidasi: "Sesi belum divalidasi",
    dibatalkan: "Dibatalkan",
    keanggotaan_tidak_terverifikasi: "Riwayat rombel perlu dicek",
  };
  return labels[status] ?? status.replaceAll("_", " ");
}

export function RaporHeader({
  title,
  description,
  hasKelas,
  active,
  children,
}: {
  title: string;
  description: string;
  hasKelas: boolean;
  hasMapel?: boolean;
  active?: "mapel" | "kelas";
  children?: ReactNode;
}) {
  return (
    <section className="space-y-4">
      <div className="rounded-[30px] border border-white/75 bg-white/85 p-5 shadow-[0_22px_55px_rgba(20,83,65,0.08)] dark:border-slate-800 dark:bg-slate-900/75 md:p-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-3xl">
            <p className="mb-2 text-xs font-bold uppercase tracking-[0.16em] text-emerald-700 dark:text-emerald-300">
              Rekap kehadiran semester
            </p>
            <h1 className="text-2xl font-bold tracking-tight text-slate-950 dark:text-white md:text-3xl">
              {title}
            </h1>
            <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">
              {description}
            </p>
          </div>
          {children ? (
            <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:justify-end">
              {children}
            </div>
          ) : null}
        </div>
        {hasKelas && active !== "kelas" ? (
          <nav
            aria-label="Bagian Rapor"
            className="mt-5 flex flex-wrap gap-2 border-t border-slate-100 pt-4 dark:border-slate-800"
          >
            <RaporNavLink href={RAPOR_KELAS} active={false}>
              <Users className="size-4" /> Rapor Kelas
            </RaporNavLink>
          </nav>
        ) : null}
      </div>
    </section>
  );
}

function RaporNavLink({
  href,
  active,
  children,
}: {
  href: string;
  active: boolean;
  children: ReactNode;
}) {
  return (
    <AppLink
      href={href}
      aria-current={active ? "page" : undefined}
      className={`inline-flex min-h-10 items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-emerald-500/20 ${
        active
          ? "bg-emerald-700 text-white shadow-sm dark:bg-emerald-600"
          : "bg-slate-100 text-slate-700 hover:bg-emerald-50 hover:text-emerald-900 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-emerald-950"
      }`}
    >
      {children}
    </AppLink>
  );
}

export function hasPerluDicekCount(value: number) {
  return value > 0;
}

export function RaporCountsSummary({
  counts,
  hideZeroPerluDicek = false,
}: {
  counts: RaporCounts;
  hideZeroPerluDicek?: boolean;
}) {
  const showPerluDicek =
    !hideZeroPerluDicek || hasPerluDicekCount(counts.perlu_dicek);
  const metrics = [
    {
      label: "Hadir",
      value: counts.hadir,
      tone: "emerald",
      Icon: CheckCircle2,
    },
    {
      label: "Izin",
      value: counts.izin,
      tone: "sky",
      Icon: ClipboardList,
    },
    {
      label: "Sakit",
      value: counts.sakit,
      tone: "violet",
      Icon: HeartPulse,
    },
    { label: "Alfa", value: counts.alfa, tone: "rose", Icon: CircleX },
    ...(showPerluDicek
      ? [
          {
            label: "Perlu Dicek",
            value: counts.perlu_dicek,
            tone: "amber",
            Icon: AlertTriangle,
          },
        ]
      : []),
  ] as const;
  const gridClassName =
    hideZeroPerluDicek && !showPerluDicek
      ? "grid grid-cols-2 gap-3 md:grid-cols-4"
      : "grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5";
  return (
    <div className={gridClassName}>
      {metrics.map(({ label, value, tone, Icon }) => (
        <div
          key={label}
          className="rounded-[22px] border border-slate-100 bg-white/90 p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900/80"
        >
          <div className="flex items-start justify-between gap-3">
            <p className="pt-1 text-xs font-semibold text-slate-500 dark:text-slate-400">
              {label}
            </p>
            <span
              className={`inline-flex size-9 shrink-0 items-center justify-center rounded-xl ${countIconSurface[tone]}`}
              aria-hidden="true"
            >
              <Icon className={`size-4 ${countTone[tone]}`} />
            </span>
          </div>
          <p className={`mt-1 text-2xl font-bold ${countTone[tone]}`}>
            {value}
          </p>
        </div>
      ))}
    </div>
  );
}

const countTone = {
  emerald: "text-emerald-700 dark:text-emerald-300",
  sky: "text-sky-700 dark:text-sky-300",
  violet: "text-violet-700 dark:text-violet-300",
  rose: "text-rose-700 dark:text-rose-300",
  amber: "text-amber-700 dark:text-amber-300",
};

const countIconSurface = {
  emerald: "bg-emerald-100/80 dark:bg-emerald-950/70",
  sky: "bg-sky-100/80 dark:bg-sky-950/70",
  violet: "bg-violet-100/80 dark:bg-violet-950/70",
  rose: "bg-rose-100/80 dark:bg-rose-950/70",
  amber: "bg-amber-100/80 dark:bg-amber-950/70",
};

export function PeriodLabel({ period }: { period: RaporPeriod }) {
  if (!period.is_available) {
    return (
      <div
        role="status"
        className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-100"
      >
        Periode belum tersedia. Tanggal awal semester adalah{" "}
        {formatRaporDate(period.period_start)}.
      </div>
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-emerald-100 bg-emerald-50/70 px-4 py-3 text-sm text-emerald-950 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-100">
      <CalendarDays className="size-4 shrink-0" />
      <span>
        {period.is_provisional ? "Rekap sementara s.d." : "Periode semester"}{" "}
        <strong>{formatRaporDate(period.date_to)}</strong>
      </span>
      {period.is_provisional && (
        <span className="text-emerald-800/70 dark:text-emerald-200/75">
          · belum mencakup seluruh semester
        </span>
      )}
    </div>
  );
}

export function EmptyPanel({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="rounded-[26px] border border-dashed border-slate-300 bg-white/70 p-8 text-center dark:border-slate-700 dark:bg-slate-900/50">
      <div className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
        <FileSpreadsheet className="size-5" />
      </div>
      <h2 className="mt-3 text-base font-semibold text-slate-900 dark:text-white">
        {title}
      </h2>
      <p className="mx-auto mt-1 max-w-xl text-sm leading-6 text-slate-600 dark:text-slate-300">
        {children}
      </p>
    </div>
  );
}

export function ErrorPanel({
  message,
  action,
  compact = false,
  title = "Data belum dapat dimuat",
}: {
  message: string;
  action?: ReactNode;
  compact?: boolean;
  title?: string;
}) {
  return (
    <ErrorState
      icon={CircleX}
      size="section"
      compact={compact}
      title={title}
      description={message}
      action={action}
    />
  );
}
