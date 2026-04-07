import { cn } from '@/lib/utils'
import { AlertCircle, CheckCircle2, Info, XCircle } from 'lucide-react'

const variants = {
  default: { container: 'border-slate-700 bg-slate-800/50', icon: Info, iconClass: 'text-slate-400' },
  success: { container: 'border-emerald-800/50 bg-emerald-950/30', icon: CheckCircle2, iconClass: 'text-emerald-400' },
  destructive: { container: 'border-red-800/50 bg-red-950/30', icon: XCircle, iconClass: 'text-red-400' },
  warning: { container: 'border-amber-800/50 bg-amber-950/30', icon: AlertCircle, iconClass: 'text-amber-400' },
}

export function Alert({ className, variant = 'default', title, children }) {
  const { container, icon: Icon, iconClass } = variants[variant]
  return (
    <div className={cn('flex gap-3 rounded-xl border p-4', container, className)}>
      <Icon className={cn('w-4 h-4 mt-0.5 flex-shrink-0', iconClass)} />
      <div className="flex-1 min-w-0">
        {title && <p className={cn('text-sm font-medium mb-1', iconClass)}>{title}</p>}
        <div className="text-sm text-slate-400">{children}</div>
      </div>
    </div>
  )
}
