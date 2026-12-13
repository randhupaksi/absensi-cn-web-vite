import {
  PremiumModal,
  premiumModalActionsClassName,
} from "@/components/modals/premium-modal";
import { Button } from "@/components/ui/button";
import { AnnouncementContentPreview, type AnnouncementPreviewValue } from "@/features/announcements/announcement-content-preview";
import { Megaphone } from "lucide-react";

type Props = {
  open: boolean;
  value: AnnouncementPreviewValue | null;
  onOpenChange: (open: boolean) => void;
};

export function AnnouncementPopupModal({ open, value, onOpenChange }: Props) {
  return (
    <PremiumModal
      open={open}
      onOpenChange={onOpenChange}
      title="Pengumuman penting"
      titleClassName="text-xl sm:text-[1.35rem]"
      description="Pengumuman sekolah untuk akunmu. Tutup dialog untuk melanjutkan aktivitas."
      icon={Megaphone}
      className="sm:!max-w-[640px]"
      modal
      hideCloseButton
      footerClassName="border-t-0 bg-transparent px-4 pb-4 pt-0 dark:bg-transparent sm:px-[1.45rem] sm:pb-[1.55rem]"
      footer={(
        <div className={premiumModalActionsClassName}>
          <Button
            variant="outline"
            className="h-12 min-w-0 flex-1 rounded-[1.1rem] border-slate-200 px-3 text-sm font-semibold text-slate-600 transition-[background-color,border-color,color,box-shadow,transform] duration-200 hover:-translate-y-0.5 hover:border-slate-400 hover:bg-slate-200 hover:text-slate-950 hover:shadow-[0_14px_28px_rgba(15,23,42,0.14)] active:translate-y-0 active:scale-[0.96] active:bg-slate-300 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:shadow-none dark:hover:border-slate-500 dark:hover:bg-slate-700 dark:hover:text-white dark:hover:shadow-none dark:active:bg-slate-700 sm:flex-none sm:px-5"
            onClick={() => onOpenChange(false)}
          >
            Tutup
          </Button>
        </div>
      )}
    >
      {value ? (
        <div data-announcement-popup-content>
          <AnnouncementContentPreview value={value} showSchedule={false} />
        </div>
      ) : null}
    </PremiumModal>
  );
}
