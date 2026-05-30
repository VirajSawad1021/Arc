'use client';
import * as RadixDialog from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';

interface DialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  /** Tailwind max-width class, default "max-w-md" */
  maxWidth?: string;
}

export default function Dialog({ open, onOpenChange, title, description, children, maxWidth = 'max-w-md' }: DialogProps) {
  return (
    <RadixDialog.Root open={open} onOpenChange={onOpenChange}>
      <RadixDialog.Portal>
        {/* Backdrop */}
        <RadixDialog.Overlay className="fixed inset-0 z-50 bg-black/30 backdrop-blur-[2px] data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
        {/* Panel */}
        <RadixDialog.Content
          className={cn(
            'fixed left-[50%] top-[50%] z-50 translate-x-[-50%] translate-y-[-50%] w-[calc(100vw-2rem)]',
            maxWidth,
            'bg-white rounded-2xl shadow-xl border border-[#E8E5DF] p-6',
            'outline-none',
            'data-[state=open]:animate-in data-[state=closed]:animate-out',
            'data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0',
            'data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95',
            'data-[state=closed]:slide-out-to-left-1/2 data-[state=closed]:slide-out-to-top-[48%]',
            'data-[state=open]:slide-in-from-left-1/2 data-[state=open]:slide-in-from-top-[48%]',
          )}
        >
          {/* Header */}
          <div className="flex items-start justify-between gap-4 mb-4">
            <div>
              <RadixDialog.Title className="text-base font-bold text-[#1A1917]">
                {title}
              </RadixDialog.Title>
              {description && (
                <RadixDialog.Description className="text-xs text-[#9B9994] mt-0.5">
                  {description}
                </RadixDialog.Description>
              )}
            </div>
            <RadixDialog.Close
              className="p-1.5 rounded-lg text-[#9B9994] hover:bg-[#F3F1ED] hover:text-[#1A1917] transition-colors flex-shrink-0"
              aria-label="Close"
            >
              <X size={15} />
            </RadixDialog.Close>
          </div>

          {children}
        </RadixDialog.Content>
      </RadixDialog.Portal>
    </RadixDialog.Root>
  );
}

/** Trigger wrapper — pass asChild to wrap your own button */
export function DialogTrigger({ children, asChild }: { children: React.ReactNode; asChild?: boolean }) {
  return <RadixDialog.Trigger asChild={asChild}>{children}</RadixDialog.Trigger>;
}

/** Confirm dialog — standardised two-button layout */
interface ConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  confirmLabel?: string;
  confirmDestructive?: boolean;
  onConfirm: () => void;
}

export function ConfirmDialog({
  open, onOpenChange, title, description,
  confirmLabel = 'Confirm', confirmDestructive = false, onConfirm,
}: ConfirmDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={title} description={description} maxWidth="max-w-sm">
      <div className="flex gap-3 justify-end mt-2">
        <RadixDialog.Close className="px-4 py-2 text-sm rounded-xl border border-[#E8E5DF] text-[#6B6860] hover:bg-[#F3F1ED] transition-colors">
          Cancel
        </RadixDialog.Close>
        <button
          onClick={() => { onConfirm(); onOpenChange(false); }}
          className={cn(
            'px-4 py-2 text-sm rounded-xl font-semibold transition-colors',
            confirmDestructive
              ? 'bg-[#EF4444] text-white hover:bg-[#DC2626]'
              : 'bg-[#5B4EFF] text-white hover:bg-[#4840D4]'
          )}
        >
          {confirmLabel}
        </button>
      </div>
    </Dialog>
  );
}
