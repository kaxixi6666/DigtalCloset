import * as Dialog from "@radix-ui/react-dialog";
import { useRef } from "react";
import { X } from "lucide-react";
import { useI18n } from "../../i18n";
import { AddItemScreen } from "./AddItemScreen";

export default function AddItemDrawer({ onClose }: { onClose: () => void }) {
  const { t } = useI18n();
  const panel = useRef<HTMLDivElement>(null);
  function dismiss() {
    // A save can finish after Back has already unmounted the panel.
    if (panel.current) onClose();
  }
  return (
    <Dialog.Root open onOpenChange={(open) => { if (!open) dismiss(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-stone-950/30 backdrop-blur-[2px]" />
        <Dialog.Content
          ref={panel}
          aria-describedby={undefined}
          className="fixed inset-y-0 right-0 z-50 w-full max-w-[560px] overflow-y-auto overscroll-contain bg-[#f7f4ef] shadow-2xl motion-safe:animate-in motion-safe:slide-in-from-right motion-safe:duration-300"
        >
          <div className="sticky top-0 z-10 flex items-center justify-between bg-[#f7f4ef] px-6 pt-5 pb-2">
            <Dialog.Title className="text-2xl font-semibold tracking-tight">{t("addItemTitle")}</Dialog.Title>
            <Dialog.Close aria-label={t("cancel")} className="rounded-full bg-white p-3 shadow-sm">
              <X className="h-5 w-5" />
            </Dialog.Close>
          </div>
          <AddItemScreen onClose={dismiss} />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
