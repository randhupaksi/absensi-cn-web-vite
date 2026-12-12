import type { ReactNode } from "react";

export const formControlSurfaceClassName =
  "dark:bg-[#0e1422] dark:hover:!bg-[#0e1422] dark:focus-visible:!bg-[#0e1422]";

export const formControlPressClassName =
  "active:border-emerald-500 active:shadow-[0_0_0_3px_rgba(16,185,129,0.24)] dark:active:border-emerald-300 dark:active:!bg-[#0e1422] dark:active:shadow-[0_0_0_3px_rgba(52,211,153,0.24)]";

export const formTextareaFieldClassName = `min-h-36 rounded-2xl px-4 py-4 ${formControlSurfaceClassName} ${formControlPressClassName} hover:border-emerald-400 hover:shadow-[0_0_0_3px_rgba(16,185,129,0.2)] focus:border-emerald-500 focus:shadow-[0_0_0_3px_rgba(16,185,129,0.2)] dark:hover:!border-emerald-400 dark:hover:!shadow-[0_0_0_3px_rgba(52,211,153,0.2)] dark:focus:!border-emerald-400 dark:focus:!shadow-[0_0_0_3px_rgba(52,211,153,0.2)] dark:active:!border-emerald-400 dark:active:!shadow-[0_0_0_3px_rgba(52,211,153,0.24)]`;

export const formSelectTriggerClassName =
  "dark:!bg-[#0e1422] dark:hover:!bg-[#0e1422] dark:active:!bg-[#0e1422]";

type FormFieldProps = {
  label: ReactNode;
  hint?: ReactNode;
  className?: string;
  children: ReactNode;
};

export function FormField({
  label,
  hint,
  className = "",
  children,
}: FormFieldProps) {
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
