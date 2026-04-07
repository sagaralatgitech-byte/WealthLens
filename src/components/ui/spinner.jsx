import { cn } from '@/lib/utils'

export function Spinner({ className, size = 'md' }) {
  const sizes = { sm: 'h-4 w-4', md: 'h-6 w-6', lg: 'h-8 w-8', xl: 'h-12 w-12' }
  return (
    <div
      className={cn(
        'animate-spin rounded-full border-2 border-slate-600 border-t-emerald-500',
        sizes[size],
        className
      )}
    />
  )
}
