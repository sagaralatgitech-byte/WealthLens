import * as RadixLabel from '@radix-ui/react-label'
import { cn } from '@/lib/utils'

export function Label({ className, ...props }) {
  return (
    <RadixLabel.Root
      className={cn('text-xs font-medium text-slate-300 leading-none', className)}
      {...props}
    />
  )
}
