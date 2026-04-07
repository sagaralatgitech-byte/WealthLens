import { cn } from '@/lib/utils'
import { CATEGORY_META, ASSET_CATEGORIES } from '@/lib/constants'
import {
  TrendingUp, PieChart, Landmark, Coins, Building2,
  Shield, Zap, Banknote,
} from 'lucide-react'

const CATEGORY_ICONS = {
  [ASSET_CATEGORIES.EQUITY]: TrendingUp,
  [ASSET_CATEGORIES.MUTUAL_FUND]: PieChart,
  [ASSET_CATEGORIES.FIXED_INCOME]: Landmark,
  [ASSET_CATEGORIES.GOLD]: Coins,
  [ASSET_CATEGORIES.REAL_ESTATE]: Building2,
  [ASSET_CATEGORIES.INSURANCE]: Shield,
  [ASSET_CATEGORIES.ALTERNATIVES]: Zap,
  [ASSET_CATEGORIES.CASH]: Banknote,
}

/**
 * Step 1: Pick a category
 */
export function CategorySelector({ selected, onSelect }) {
  return (
    <div className="grid grid-cols-2 gap-3">
      {Object.entries(CATEGORY_META).map(([cat, meta]) => {
        const Icon = CATEGORY_ICONS[cat]
        const isSelected = selected === cat
        return (
          <button
            key={cat}
            onClick={() => onSelect(cat)}
            className={cn(
              'flex flex-col gap-1.5 p-4 rounded-xl border text-left transition-all duration-150',
              isSelected
                ? `${meta.bgColor} ${meta.borderColor} ${meta.textColor}`
                : 'bg-slate-800/50 border-slate-700/50 text-slate-400 hover:border-slate-600 hover:bg-slate-800'
            )}
          >
            <div className="flex items-center gap-2">
              {Icon && <Icon className={cn('w-4 h-4', isSelected ? meta.textColor : 'text-slate-500')} />}
              <span className="text-sm font-semibold">{meta.label}</span>
            </div>
            <span className="text-xs opacity-70">{meta.description}</span>
          </button>
        )
      })}
    </div>
  )
}

/**
 * Step 2: Pick a subtype within a category
 */
export function SubtypeSelector({ category, selected, onSelect }) {
  const meta = CATEGORY_META[category]
  if (!meta) return null

  return (
    <div className="space-y-2">
      <p className="text-xs text-slate-500 uppercase tracking-wider font-medium px-1">
        Select {meta.label} type
      </p>
      <div className="grid grid-cols-1 gap-2">
        {meta.subtypes.map(({ value, label }) => (
          <button
            key={value}
            onClick={() => onSelect(value)}
            className={cn(
              'flex items-center gap-3 px-4 py-3 rounded-xl border text-left text-sm transition-all',
              selected === value
                ? `${meta.bgColor} ${meta.borderColor} ${meta.textColor} font-medium`
                : 'bg-slate-800/50 border-slate-700/50 text-slate-300 hover:bg-slate-800 hover:border-slate-600'
            )}
          >
            <div className={cn('w-2 h-2 rounded-full flex-shrink-0', selected === value ? 'bg-current' : 'bg-slate-600')} />
            {label}
          </button>
        ))}
      </div>
    </div>
  )
}
