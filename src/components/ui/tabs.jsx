import * as RadixTabs from '@radix-ui/react-tabs'
import { cn } from '@/lib/utils'

export const Tabs = RadixTabs.Root
export const TabsContent = RadixTabs.Content

export function TabsList({ className, ...props }) {
  return (
    <RadixTabs.List
      className={cn(
        'inline-flex items-center gap-1 rounded-xl bg-slate-800/60 p-1',
        className
      )}
      {...props}
    />
  )
}

export function TabsTrigger({ className, ...props }) {
  return (
    <RadixTabs.Trigger
      className={cn(
        'inline-flex items-center justify-center whitespace-nowrap rounded-lg px-3 py-1.5',
        'text-sm font-medium text-slate-400 transition-all',
        'hover:text-slate-200',
        'data-[state=active]:bg-slate-700 data-[state=active]:text-white data-[state=active]:shadow-sm',
        'focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500',
        className
      )}
      {...props}
    />
  )
}
