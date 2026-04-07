import { useState } from 'react'
import { SUBTYPE_FIELDS, CATEGORY_META, getCategoryForSubtype } from '@/lib/constants'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import { Select, SelectItem } from '@/components/ui/select'
import { cn } from '@/lib/utils'

/**
 * Dynamic form that renders fields based on asset subtype.
 * Renders both asset fields and holding fields in two sections.
 */
export function AssetForm({ subtype, values, onChange, errors = {} }) {
  const fieldConfig = SUBTYPE_FIELDS[subtype]
  if (!fieldConfig) return <p className="text-slate-500 text-sm">Select an asset type to continue.</p>

  const category = getCategoryForSubtype(subtype)
  const meta = CATEGORY_META[category] || {}

  const handleChange = (name, value) => {
    onChange({ ...values, [name]: value })
  }

  const renderField = (field) => {
    const { name, label, type, required, placeholder, options } = field
    const value = values[name] ?? ''
    const hasError = !!errors[name]

    return (
      <div key={name} className="space-y-1.5">
        <Label htmlFor={name} className={hasError ? 'text-red-400' : ''}>
          {label}
          {required && <span className="text-red-400 ml-1">*</span>}
        </Label>

        {type === 'select' ? (
          <Select
            value={value}
            onValueChange={(v) => handleChange(name, v)}
            placeholder={`Select ${label.toLowerCase()}`}
          >
            {(options || []).map(opt => (
              <SelectItem key={opt} value={opt}>{opt}</SelectItem>
            ))}
          </Select>
        ) : (
          <Input
            id={name}
            type={type === 'number' ? 'number' : type === 'date' ? 'date' : 'text'}
            value={value}
            onChange={(e) => handleChange(name, type === 'number' ? e.target.value : e.target.value)}
            placeholder={placeholder}
            min={type === 'number' ? '0' : undefined}
            step={type === 'number' ? 'any' : undefined}
            className={cn(hasError && 'border-red-500 focus:ring-red-500')}
          />
        )}

        {hasError && <p className="text-red-400 text-xs">{errors[name]}</p>}
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Asset details section */}
      <div className="space-y-4">
        <div className={cn('flex items-center gap-2 pb-2 border-b border-slate-800')}>
          <div className={cn('w-2 h-2 rounded-full', meta.bgColor?.replace('/10', ''), 'bg-current')} style={{ color: meta.color }} />
          <h4 className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
            Asset Details
          </h4>
        </div>
        <div className="grid grid-cols-2 gap-4">
          {fieldConfig.asset.map(renderField)}
        </div>
      </div>

      {/* Holding details section */}
      {fieldConfig.holding && fieldConfig.holding.length > 0 && (
        <div className="space-y-4">
          <div className="flex items-center gap-2 pb-2 border-b border-slate-800">
            <div className="w-2 h-2 rounded-full bg-emerald-500" />
            <h4 className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
              Holding / Investment Details
            </h4>
          </div>
          <div className="grid grid-cols-2 gap-4">
            {fieldConfig.holding.map(renderField)}
          </div>
        </div>
      )}
    </div>
  )
}

/**
 * Validate form values against field config
 * Returns { isValid, errors }
 */
export function validateAssetForm(subtype, values) {
  const fieldConfig = SUBTYPE_FIELDS[subtype]
  if (!fieldConfig) return { isValid: false, errors: { _global: 'Invalid asset type' } }

  const errors = {}
  const allFields = [...(fieldConfig.asset || []), ...(fieldConfig.holding || [])]

  for (const field of allFields) {
    if (field.required && !values[field.name] && values[field.name] !== 0) {
      errors[field.name] = `${field.label} is required`
    }
    if (field.type === 'number' && values[field.name] && isNaN(Number(values[field.name]))) {
      errors[field.name] = 'Must be a valid number'
    }
  }

  return { isValid: Object.keys(errors).length === 0, errors }
}

/**
 * Split form values into asset and holding parts
 */
export function splitFormValues(subtype, values) {
  const fieldConfig = SUBTYPE_FIELDS[subtype]
  if (!fieldConfig) return { assetData: {}, holdingData: {} }

  const assetKeys = new Set(fieldConfig.asset.map(f => f.name))
  const holdingKeys = new Set(fieldConfig.holding.map(f => f.name))

  const assetData = { subtype }
  const holdingData = {}

  for (const [key, value] of Object.entries(values)) {
    const fieldDef = [...(fieldConfig.asset || []), ...(fieldConfig.holding || [])].find(f => f.name === key)
    const finalValue = fieldDef?.type === 'number' && value !== '' ? Number(value) : value

    if (assetKeys.has(key)) assetData[key] = finalValue
    else if (holdingKeys.has(key)) holdingData[key] = finalValue
  }

  return { assetData, holdingData }
}
