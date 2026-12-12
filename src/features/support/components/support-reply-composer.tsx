import { MessageComposer } from "@/components/chat/message-composer";

type SupportReplyComposerProps = {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  isSubmitting: boolean;
  placeholder: string;
};

export function SupportReplyComposer({
  value,
  onChange,
  onSubmit,
  isSubmitting,
  placeholder,
}: SupportReplyComposerProps) {
  return (
    <div className="space-y-2" data-support-reply-composer>
      <MessageComposer
        value={value}
        onChange={onChange}
        onSubmit={onSubmit}
        isSubmitting={isSubmitting}
        placeholder={placeholder}
        ariaLabel="Pesan balasan"
        submitLabel="Kirim balasan"
      />
    </div>
  );
}
