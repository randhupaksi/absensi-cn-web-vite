import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export type EmptyStateProps = {
  icon: LucideIcon;
  title: string;
  description?: string;
  compact?: boolean;
  size?: "default" | "section";
  tone?: "default" | "notice" | "error";
  role?: "status" | "alert";
  className?: string;
  action?: ReactNode;
};

export function EmptyState({
  icon: Icon,
  title,
  description,
  compact = false,
  size = "default",
  tone = "default",
  role,
  className,
  action,
}: EmptyStateProps) {
  const iconTone =
    tone === "notice"
      ? "bg-amber-50 text-amber-700 ring-1 ring-amber-200 dark:bg-amber-950/70 dark:text-amber-200 dark:ring-amber-800"
      : tone === "error"
        ? "bg-rose-100 text-rose-700 ring-1 ring-rose-200 dark:bg-rose-950/70 dark:text-rose-200 dark:ring-rose-800"
        : "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-100 dark:bg-emerald-950/70 dark:text-emerald-300 dark:ring-emerald-800/70";

  return (
    <div
      className={cn(
        "flex min-w-0 flex-col items-center justify-center rounded-2xl border border-solid border-slate-200/80 bg-white text-center dark:border-slate-700 dark:bg-slate-900",
        compact
          ? "min-h-36 gap-2.5 p-4"
          : size === "section"
            ? "min-h-48 gap-3 p-4 sm:min-h-56 sm:p-5"
            : "min-h-56 gap-4 p-5 sm:min-h-64 sm:p-6",
        className,
      )}
    >
      <div
        aria-hidden="true"
        className={cn(
          "flex shrink-0 items-center justify-center rounded-full",
          compact ? "size-10" : "size-12",
          iconTone,
        )}
      >
        <Icon className={compact ? "size-4" : "size-5"} />
      </div>
      <div
        role={role}
        className={cn("min-w-0 space-y-1.5", !compact && "max-w-2xl")}
      >
        <p
          className={cn(
            "font-semibold tracking-tight",
            tone === "error"
              ? "text-rose-900 dark:text-rose-100"
              : "text-slate-900 dark:text-slate-100",
            compact ? "text-sm" : "text-base sm:text-lg",
          )}
        >
          {title}
        </p>
        {description ? (
          <p
            className={cn(
              "mx-auto text-sm leading-6",
              tone === "error"
                ? "text-rose-800 dark:text-rose-200"
                : "text-slate-600 dark:text-slate-300",
              compact ? "max-w-sm" : "max-w-xl",
            )}
          >
            {description}
          </p>
        ) : null}
      </div>
      {action ? (
        <div className="flex max-w-full flex-wrap items-center justify-center gap-3">
          {action}
        </div>
      ) : null}
    </div>
  );
}
