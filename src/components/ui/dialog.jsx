import * as RadixDialog from '@radix-ui/react-dialog'
import { X } from 'lucide-react'
import { cn } from '@/lib/utils'

export const Dialog = RadixDialog.Root
export const DialogTrigger = RadixDialog.Trigger
export const DialogClose = RadixDialog.Close

export function DialogPortal({ children }) {
  return <RadixDialog.Portal>{children}</RadixDialog.Portal>
}

export function DialogOverlay({ className, ...props }) {
  return (
    <RadixDialog.Overlay
      className={cn(
        'fixed inset-0 z-50 bg-black/70 backdrop-blur-sm',
        'data-[state=open]:animate-in data-[state=closed]:animate-out',
        'data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0',
        className
      )}
      {...props}
    />
  )
}

export function DialogContent({ className, children, showClose = true, ...props }) {
  return (
    <DialogPortal>
      <DialogOverlay />
      <RadixDialog.Content
        className={cn(
          'fixed left-1/2 top-1/2 z-50 -translate-x-1/2 -translate-y-1/2',
          'w-full max-w-lg max-h-[90vh] overflow-y-auto',
          'bg-slate-900 border border-slate-700/60 rounded-2xl shadow-2xl',
          'focus:outline-none',
          className
        )}
        {...props}
      >
        {children}
        {showClose && (
          <RadixDialog.Close className="absolute right-4 top-4 rounded-lg p-1 text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition-colors focus:outline-none focus:ring-2 focus:ring-emerald-500">
            <X className="h-4 w-4" />
          </RadixDialog.Close>
        )}
      </RadixDialog.Content>
    </DialogPortal>
  )
}

export function DialogHeader({ className, ...props }) {
  return <div className={cn('px-6 pt-6 pb-4', className)} {...props} />
}

export function DialogFooter({ className, ...props }) {
  return (
    <div
      className={cn('px-6 pb-6 pt-2 flex gap-3 justify-end border-t border-slate-800', className)}
      {...props}
    />
  )
}

export function DialogTitle({ className, ...props }) {
  return (
    <RadixDialog.Title
      className={cn('text-lg font-semibold text-slate-100', className)}
      {...props}
    />
  )
}

export function DialogDescription({ className, ...props }) {
  return (
    <RadixDialog.Description
      className={cn('text-sm text-slate-400 mt-1', className)}
      {...props}
    />
  )
}
