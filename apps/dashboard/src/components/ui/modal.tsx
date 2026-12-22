"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

interface ModalProps {
  open: boolean;
  onClose?: () => void;
  title: string;
  description?: string;
  className?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

export function Modal({ open, onClose, title, description, className, children, footer }: ModalProps) {
  return (
    <Dialog.Root open={open} onOpenChange={(next) => { if (!next) onClose?.(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="overlay fixed inset-0 z-50 bg-black/75" />
        <div className="pointer-events-none fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6">
          <Dialog.Content
            {...(description ? {} : { "aria-describedby": undefined })}
            onInteractOutside={(e) => e.preventDefault()}
            className={cn(
              "sheet pointer-events-auto flex max-h-[92dvh] w-full flex-col rounded-t-2xl border border-control bg-surface sm:max-h-[85dvh] sm:max-w-lg sm:rounded-2xl",
              className,
            )}
          >
            <div className="flex items-start justify-between gap-4 px-5 pt-5">
              <div>
                <Dialog.Title className="text-lg font-semibold leading-tight">{title}</Dialog.Title>
                {description && <Dialog.Description className="meta mt-1">{description}</Dialog.Description>}
              </div>
              {onClose && (
                <Dialog.Close className="icon-btn -mr-2 -mt-2" aria-label="Close">
                  <X className="size-5" strokeWidth={1.5} />
                </Dialog.Close>
              )}
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5">{children}</div>
            {footer && <div className="flex items-center gap-2 border-t border-rule px-5 py-4">{footer}</div>}
          </Dialog.Content>
        </div>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
