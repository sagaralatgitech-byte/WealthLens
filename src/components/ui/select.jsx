import * as RadixSelect from '@radix-ui/react-select'
import { Check, ChevronDown } from 'lucide-react'
import { cn } from '@/lib/utils'

export function Select({ value, onValueChange, children, disabled, placeholder }) {
  return (
    <RadixSelect.Root value={value} onValueChange={onValueChange} disabled={disabled}>
      <RadixSelect.Trigger
        className={cn(
          'flex h-10 w-full items-center justify-between rounded-lg border border-slate-700',
          'bg-slate-800 px-3 py-2 text-sm text-slate-100',
          'focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent',
          'disabled:cursor-not-allowed disabled:opacity-50',
          'data-[placeholder]:text-slate-500'
        )}
      >
        <RadixSelect.Value placeholder={placeholder ?? 'Select...'} />
        <RadixSelect.Icon>
          <ChevronDown className="h-4 w-4 text-slate-400" />
        </RadixSelect.Icon>
      </RadixSelect.Trigger>

      <RadixSelect.Portal>
        <RadixSelect.Content
          className={cn(
            'relative z-50 min-w-[8rem] overflow-hidden',
            'rounded-xl border border-slate-700 bg-slate-800 shadow-xl',
            'animate-in fade-in-0 zoom-in-95'
          )}
          position="popper"
          sideOffset={4}
        >
          <RadixSelect.Viewport className="p-1 max-h-60 overflow-y-auto">
            {children}
          </RadixSelect.Viewport>
        </RadixSelect.Content>
      </RadixSelect.Portal>
    </RadixSelect.Root>
  )
}

export function SelectItem({ value, children, className }) {
  return (
    <RadixSelect.Item
      value={value}
      className={cn(
        'relative flex cursor-pointer select-none items-center rounded-lg py-2 pl-8 pr-3',
        'text-sm text-slate-200 outline-none',
        'hover:bg-slate-700 focus:bg-slate-700',
        'data-[disabled]:pointer-events-none data-[disabled]:opacity-50',
        className
      )}
    >
      <span className="absolute left-2 flex h-3.5 w-3.5 items-center justify-center">
        <RadixSelect.ItemIndicator>
          <Check className="h-4 w-4 text-emerald-400" />
        </RadixSelect.ItemIndicator>
      </span>
      <RadixSelect.ItemText>{children}</RadixSelect.ItemText>
    </RadixSelect.Item>
  )
}

export function SelectGroup({ label, children }) {
  return (
    <RadixSelect.Group>
      {label && (
        <RadixSelect.Label className="py-1.5 pl-3 pr-2 text-xs font-semibold text-slate-500 uppercase tracking-wider">
          {label}
        </RadixSelect.Label>
      )}
      {children}
    </RadixSelect.Group>
  )
}
