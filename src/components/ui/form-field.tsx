import type { ReactNode } from "react";

export const formControlSurfaceClassName =
  "dark:bg-[#0e1422] dark:hover:!bg-[#0e1422] dark:focus-visible:!bg-[#0e1422]";

export const formControlPressClassName =
  "active:border-emerald-500 active:bg-emerald-100/80 active:shadow-[0_0_0_2px_rgba(16,185,129,0.14)] dark:active:border-emerald-400 dark:active:!bg-[#0e1422] dark:active:shadow-[0_0_0_2px_rgba(52,211,153,0.18)]";

export const formSelectTriggerClassName =
  "dark:!bg-[#0e1422] dark:hover:!bg-[#0e1422] dark:active:!bg-[#0e1422]";

type FormFieldProps = {
  label: ReactNode;
  hint?: ReactNode;
  className?: string;
  children: ReactNode;
};

export function FormField({ label, hint, className = "", children }: FormFieldProps) {
  return (
    <label
      className={`grid min-w-0 content-start gap-1.5 text-sm font-medium text-slate-800 dark:text-slate-200 ${className}`}
    >
      <span>{label}</span>
      {children}
      {hint ? (
        <span className="text-xs font-normal leading-5 text-slate-500 dark:text-slate-400">
          {hint}
        </span>
      ) : null}
    </label>
  );
}
