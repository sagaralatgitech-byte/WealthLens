import { cn } from '@/lib/utils'

const variants = {
  default: 'bg-emerald-600 text-white hover:bg-emerald-500 active:bg-emerald-700',
  destructive: 'bg-red-600 text-white hover:bg-red-500',
  outline: 'border border-slate-600 text-slate-200 hover:bg-slate-800',
  ghost: 'text-slate-300 hover:bg-slate-800 hover:text-white',
  secondary: 'bg-slate-700 text-slate-200 hover:bg-slate-600',
  link: 'text-emerald-400 underline-offset-4 hover:underline',
}

const sizes = {
  default: 'h-10 px-4 py-2 text-sm',
  sm: 'h-8 px-3 text-xs',
  lg: 'h-12 px-6 text-base',
  icon: 'h-10 w-10',
}

export function Button({
  className,
  variant = 'default',
  size = 'default',
  disabled,
  children,
  ...props
}) {
  return (
    <button
      className={cn(
        'inline-flex items-center justify-center rounded-lg font-medium transition-colors',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500',
        'disabled:pointer-events-none disabled:opacity-50',
        variants[variant],
        sizes[size],
        className
      )}
      disabled={disabled}
      {...props}
    >
      {children}
    </button>
  )
}
