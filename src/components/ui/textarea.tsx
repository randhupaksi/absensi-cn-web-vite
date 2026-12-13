import * as React from "react";

import { cn } from "@/lib/utils";
import { constrainTextInputLength } from "@/lib/unicode-text";

function Textarea({ className, maxLength, onChange, ...props }: React.ComponentProps<"textarea">) {
  const handleChange = (event: React.ChangeEvent<HTMLTextAreaElement>) => {
    constrainTextInputLength(event.currentTarget, maxLength);
    onChange?.(event);
  };

  return (
    <textarea
      data-slot="textarea"
      maxLength={undefined}
      onChange={maxLength === undefined ? onChange : handleChange}
      className={cn(
        "flex field-sizing-content min-h-16 w-full resize-none rounded-xl border border-slate-300/80 bg-transparent px-2.5 py-2 text-sm leading-5 transition-[border-color,box-shadow,background-color] outline-none placeholder:text-muted-foreground hover:border-emerald-400 hover:shadow-[0_0_0_3px_rgba(16,185,129,0.2)] active:border-emerald-500 active:shadow-[0_0_0_3px_rgba(16,185,129,0.24)] focus:border-emerald-500 focus:ring-4 focus:ring-emerald-200/80 focus-visible:border-emerald-500 focus-visible:ring-4 focus-visible:ring-emerald-200/80 disabled:cursor-not-allowed disabled:bg-input/50 disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-4 aria-invalid:ring-destructive/20 dark:border-slate-600 dark:bg-input/30 dark:hover:border-emerald-400 dark:hover:shadow-[0_0_0_3px_rgba(52,211,153,0.2)] dark:active:border-emerald-300 dark:active:shadow-[0_0_0_3px_rgba(52,211,153,0.24)] dark:focus:border-emerald-400 dark:focus:ring-4 dark:focus:ring-emerald-400/25 dark:focus-visible:ring-emerald-400/25 dark:disabled:bg-input/80 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40",
        className,
      )}
      {...props}
    />
  );
}

export { Textarea };
