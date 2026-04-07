import { useState } from 'react'
import {
  Dialog, DialogContent, DialogHeader, DialogFooter,
  DialogTitle, DialogDescription,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Alert } from '@/components/ui/alert'
import { Spinner } from '@/components/ui/spinner'
import { CategorySelector, SubtypeSelector } from './AssetTypeSelector'
import { AssetForm, validateAssetForm, splitFormValues } from './AssetForm'
import { useAssetStore } from '@/stores/assetStore'
import { CATEGORY_META, getCategoryForSubtype, getSubtypeLabel } from '@/lib/constants'
import { ChevronLeft, CheckCircle2 } from 'lucide-react'

const STEPS = { CATEGORY: 1, SUBTYPE: 2, DETAILS: 3, DONE: 4 }

export function AddAssetModal({ open, onClose }) {
  const [step, setStep] = useState(STEPS.CATEGORY)
  const [selectedCategory, setSelectedCategory] = useState(null)
  const [selectedSubtype, setSelectedSubtype] = useState(null)
  const [formValues, setFormValues] = useState({})
  const [formErrors, setFormErrors] = useState({})
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState(null)

  const addAsset = useAssetStore(s => s.addAsset)

  const reset = () => {
    setStep(STEPS.CATEGORY)
    setSelectedCategory(null)
    setSelectedSubtype(null)
    setFormValues({})
    setFormErrors({})
    setSaving(false)
    setSaveError(null)
  }

  const handleClose = () => {
    reset()
    onClose()
  }

  const handleCategorySelect = (cat) => {
    setSelectedCategory(cat)
    // If only one subtype, skip step 2
    const subs = CATEGORY_META[cat]?.subtypes
    if (subs?.length === 1) {
      setSelectedSubtype(subs[0].value)
      setStep(STEPS.DETAILS)
    } else {
      setStep(STEPS.SUBTYPE)
    }
  }

  const handleSubtypeSelect = (sub) => {
    setSelectedSubtype(sub)
    setStep(STEPS.DETAILS)
  }

  const handleSave = async () => {
    const { isValid, errors } = validateAssetForm(selectedSubtype, formValues)
    if (!isValid) {
      setFormErrors(errors)
      return
    }
    setFormErrors({})
    setSaving(true)
    setSaveError(null)
    try {
      const { assetData, holdingData } = splitFormValues(selectedSubtype, formValues)
      await addAsset(assetData, holdingData)
      setStep(STEPS.DONE)
    } catch (err) {
      setSaveError(err.message || 'Failed to save asset. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  const meta = selectedCategory ? CATEGORY_META[selectedCategory] : null

  const stepTitles = {
    [STEPS.CATEGORY]: 'Add New Asset',
    [STEPS.SUBTYPE]: `Select ${meta?.label ?? ''} Type`,
    [STEPS.DETAILS]: `Add ${selectedSubtype ? getSubtypeLabel(selectedSubtype) : 'Asset'}`,
    [STEPS.DONE]: 'Asset Added!',
  }

  const stepDescriptions = {
    [STEPS.CATEGORY]: 'Choose the category for your investment',
    [STEPS.SUBTYPE]: 'Select the specific type of asset',
    [STEPS.DETAILS]: 'Enter the details of your investment',
    [STEPS.DONE]: 'Your asset has been saved securely',
  }

  return (
    <Dialog open={open} onOpenChange={open => !open && handleClose()}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <div className="flex items-center gap-2">
            {step > STEPS.CATEGORY && step < STEPS.DONE && (
              <button
                onClick={() => setStep(s => s - 1)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
            )}
            <DialogTitle>{stepTitles[step]}</DialogTitle>
          </div>
          <DialogDescription>{stepDescriptions[step]}</DialogDescription>
          {/* Step indicator */}
          {step < STEPS.DONE && (
            <div className="flex gap-1.5 mt-3">
              {[STEPS.CATEGORY, STEPS.SUBTYPE, STEPS.DETAILS].map(s => (
                <div
                  key={s}
                  className={`h-1 rounded-full flex-1 transition-colors ${
                    step >= s ? 'bg-emerald-500' : 'bg-slate-700'
                  }`}
                />
              ))}
            </div>
          )}
        </DialogHeader>

        <div className="px-6 py-4">
          {step === STEPS.CATEGORY && (
            <CategorySelector selected={selectedCategory} onSelect={handleCategorySelect} />
          )}

          {step === STEPS.SUBTYPE && selectedCategory && (
            <SubtypeSelector
              category={selectedCategory}
              selected={selectedSubtype}
              onSelect={handleSubtypeSelect}
            />
          )}

          {step === STEPS.DETAILS && selectedSubtype && (
            <div className="space-y-4">
              {saveError && <Alert variant="destructive" title="Save failed">{saveError}</Alert>}
              <AssetForm
                subtype={selectedSubtype}
                values={formValues}
                onChange={setFormValues}
                errors={formErrors}
              />
            </div>
          )}

          {step === STEPS.DONE && (
            <div className="flex flex-col items-center py-8 gap-4">
              <div className="w-16 h-16 rounded-full bg-emerald-500/10 flex items-center justify-center">
                <CheckCircle2 className="w-8 h-8 text-emerald-400" />
              </div>
              <div className="text-center">
                <p className="text-slate-200 font-medium">
                  {formValues.name || getSubtypeLabel(selectedSubtype)} added
                </p>
                <p className="text-slate-500 text-sm mt-1">
                  Encrypted and saved to your local vault
                </p>
              </div>
              <div className="flex gap-3 mt-2">
                <Button variant="outline" onClick={() => { reset() }}>
                  Add Another
                </Button>
                <Button onClick={handleClose}>Done</Button>
              </div>
            </div>
          )}
        </div>

        {step === STEPS.DETAILS && (
          <DialogFooter>
            <Button variant="outline" onClick={handleClose} disabled={saving}>
              Cancel
            </Button>
            <Button onClick={handleSave} disabled={saving} className="min-w-24">
              {saving ? <Spinner size="sm" /> : 'Save Asset'}
            </Button>
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  )
}
