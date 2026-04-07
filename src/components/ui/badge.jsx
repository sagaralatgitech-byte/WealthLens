import { cn } from '@/lib/utils'

const variants = {
  default: 'bg-slate-700 text-slate-200',
  primary: 'bg-emerald-900/50 text-emerald-400 border border-emerald-800',
  destructive: 'bg-red-900/50 text-red-400 border border-red-800',
  warning: 'bg-amber-900/50 text-amber-400 border border-amber-800',
  info: 'bg-blue-900/50 text-blue-400 border border-blue-800',
  outline: 'border border-slate-600 text-slate-300',
}

export function Badge({ className, variant = 'default', children, ...props }) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium',
        variants[variant],
        className
      )}
      {...props}
    >
      {children}
    </span>
  )
}
