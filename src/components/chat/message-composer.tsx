import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { LoaderCircle, SendHorizontal } from "lucide-react";

type MessageComposerProps = {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  isSubmitting: boolean;
  placeholder: string;
  maxLength?: number;
  ariaLabel?: string;
  submitLabel?: string;
};

export function MessageComposer({
  value,
  onChange,
  onSubmit,
  isSubmitting,
  placeholder,
  maxLength = 1500,
  ariaLabel = "Pesan balasan",
  submitLabel = "Kirim pesan",
}: MessageComposerProps) {
  return (
    <div className="relative" data-message-composer>
      <Textarea
        value={value}
        onChange={(event) => onChange(event.target.value)}
        maxLength={maxLength}
        rows={1}
        wrap="soft"
        enterKeyHint="enter"
        aria-label={ariaLabel}
        placeholder={placeholder}
        onKeyDown={(event) => {
          if (
            event.key === "Enter" &&
            (event.ctrlKey || event.metaKey) &&
            !event.shiftKey &&
            !event.nativeEvent.isComposing
          ) {
            event.preventDefault();
            if (!isSubmitting && value.trim().length >= 2) onSubmit();
          }
        }}
        className="block field-sizing-content min-h-14 max-h-44 w-full min-w-0 max-w-full resize-none overflow-y-auto rounded-[1.25rem] border-white/60 bg-white px-4 pt-4 pb-2 pr-14 text-sm leading-5 text-slate-700 [overflow-wrap:anywhere] shadow-[inset_0_1px_0_rgba(255,255,255,0.9),inset_0_-12px_30px_rgba(255,255,255,0.2)] transition-[border-color,box-shadow,background-color] duration-300 hover:border-emerald-300/85 hover:bg-white active:border-emerald-400 active:bg-white focus-visible:border-emerald-400 focus-visible:bg-white focus-visible:ring-4 focus-visible:ring-emerald-200/55 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100 dark:shadow-none dark:hover:!border-emerald-400/55 dark:hover:!bg-slate-900 dark:hover:!ring-1 dark:hover:!ring-emerald-400/18 dark:active:!border-emerald-300 dark:active:!bg-slate-900 dark:active:!ring-1 dark:active:!ring-emerald-400/28 dark:focus-visible:!border-emerald-300 dark:focus-visible:!bg-slate-900 dark:focus-visible:!ring-2 dark:focus-visible:!ring-emerald-400/24"
      />
      <Button
        type="button"
        variant="success"
        size="icon"
        aria-label={submitLabel}
        title={submitLabel}
        className="absolute bottom-2 right-2 size-10 rounded-full p-0 shadow-none hover:shadow-none focus-visible:shadow-none active:shadow-none disabled:shadow-none"
        disabled={isSubmitting || value.trim().length < 2}
        onClick={onSubmit}
      >
        {isSubmitting ? (
          <LoaderCircle className="animate-spin" aria-hidden="true" />
        ) : (
          <SendHorizontal aria-hidden="true" />
        )}
      </Button>
    </div>
  );
}
