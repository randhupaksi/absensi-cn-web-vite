import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export type EmptyStateProps = {
  icon: LucideIcon;
  title: string;
  description?: string;
  compact?: boolean;
  size?: "default" | "section";
  tone?: "default" | "notice";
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
      : "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-100 dark:bg-emerald-950/70 dark:text-emerald-300 dark:ring-emerald-800/70";

  return (
    <div
      className={cn(
        "flex min-w-0 flex-col items-center justify-center rounded-[30px] border border-solid border-slate-200/80 bg-white text-center dark:border-slate-700 dark:bg-slate-900",
        compact
          ? "min-h-44 gap-3 p-5"
          : size === "section"
            ? "min-h-64 gap-4 p-5 sm:min-h-72 sm:p-7"
            : "min-h-[20rem] gap-5 p-6 sm:min-h-[24rem] sm:p-10",
        className,
      )}
    >
      <div
        aria-hidden="true"
        className={cn(
          "flex shrink-0 items-center justify-center rounded-full",
          compact ? "size-12" : size === "section" ? "size-14" : "size-16",
          iconTone,
        )}
      >
        <Icon className={compact ? "size-5" : "size-6"} />
      </div>
      <div
        role={role}
        className={cn("min-w-0 space-y-2", !compact && "max-w-2xl")}
      >
        <p
          className={cn(
            "font-semibold tracking-tight text-slate-900 dark:text-slate-100",
            compact
              ? "text-sm"
              : size === "section"
                ? "text-base sm:text-lg"
                : "text-lg sm:text-xl",
          )}
        >
          {title}
        </p>
        {description ? (
          <p
            className={cn(
              "mx-auto text-sm leading-6 text-slate-600 dark:text-slate-300",
              compact
                ? "max-w-sm"
                : size === "section"
                  ? "max-w-xl"
                  : "max-w-xl sm:text-base sm:leading-7",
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
