import { Check, Plus, Trash2 } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { countEquippedSlots } from '../armory/state/loadoutSlots'
import { countAbilityIconOverrides } from '../../../shared/armory/abilityIcons'
import { countAbilityEffectOverrides } from '../../../shared/armory/abilityEffects'
import Button from '../../components/ui/Button'
import { useAppStore } from '../../state/useAppStore'

const PresetsView = () => {
  const { t } = useTranslation()
  const presets = useAppStore((s) => s.presets)
  const openPresetModal = useAppStore((s) => s.openPresetModal)
  const applyPreset = useAppStore((s) => s.applyPreset)
  const deletePreset = useAppStore((s) => s.deletePreset)
  const openConfirm = useAppStore((s) => s.openConfirm)

  return (
    <section id="tabPresets" className="flex-1 h-full overflow-y-auto p-8">
      <div className="max-w-4xl mx-auto flex flex-col gap-6">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-xl font-extrabold text-white">{t('presets.title')}</h3>
            <p className="text-xs text-slate-400 mt-1">{t('presets.subtitle')}</p>
          </div>
          <Button id="btnNewPreset" variant="primary" onClick={() => openPresetModal()}>
            <Plus className="w-4 h-4" />
            <span>{t('presets.newPreset')}</span>
          </Button>
        </div>

        <div id="presetsList" className="flex flex-col gap-3">
          {presets.map((preset) => {
            const activeSlotHeroes = Object.entries(preset.heroSlots || {})
              .filter(([, slots]) => slots && Object.keys(slots).length > 0)
              .map(([hero]) => hero)
            const activeIconHeroes = Object.entries(preset.abilityIcons ?? {})
              .filter(([, icons]) => icons && Object.keys(icons).length > 0)
              .map(([hero]) => hero)
            const activeEffectHeroes = Object.entries(preset.abilityEffects ?? {})
              .filter(([, effects]) => effects && Object.keys(effects).length > 0)
              .map(([hero]) => hero)
            const heroCount = new Set([...activeSlotHeroes, ...activeIconHeroes, ...activeEffectHeroes]).size
            const totalSlots = countEquippedSlots(preset.heroSlots)
            const totalIcons = countAbilityIconOverrides(preset.abilityIcons ?? {})
            const totalEffects = countAbilityEffectOverrides(preset.abilityEffects ?? {})

            return (
              <div
                key={preset.id}
                className="p-4 rounded-xl bg-white/5 border border-white/10 flex items-center justify-between gap-4 transition-all hover:border-white/20"
              >
                <div className="flex flex-col gap-1 min-w-0">
                  <div className="text-sm font-bold text-white truncate">{preset.name}</div>
                  <div className="flex items-center gap-2 text-xs text-slate-400">
                    <span>{new Date(preset.timestamp).toLocaleDateString()}</span>
                    <span>·</span>
                    <span>
                      {t('presets.summaryHeroes', { count: heroCount })} · {t('presets.summarySlots', { count: totalSlots })}
                      {totalIcons > 0 && ` · ${t('presets.summaryIcons', { count: totalIcons })}`}
                      {totalEffects > 0 && ` · ${t('presets.summaryEffects', { count: totalEffects })}`}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Button variant="primary" size="sm" onClick={() => applyPreset(preset)}>
                    <Check className="w-3.5 h-3.5" />
                    <span>{t('presets.applyLoadout')}</span>
                  </Button>
                  <Button
                    variant="danger"
                    size="sm"
                    onClick={() => {
                      void (async () => {
                        if (
                          await openConfirm({
                            title: t('presets.deleteTitle'),
                            message: t('presets.deleteMessage', { name: preset.name }),
                            confirmText: t('common.delete'),
                            danger: true
                          })
                        ) {
                          deletePreset(preset.id)
                        }
                      })()
                    }}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </Button>
                </div>
              </div>
            )
          })}
        </div>

        <div
          id="presetsEmpty"
          className={`text-center py-16 text-slate-400 flex flex-col items-center justify-center ${presets.length === 0 ? '' : 'hidden'}`}
        >
          <div className="text-4xl mb-3">📦</div>
          <h4 className="text-base font-bold text-white mb-1">{t('presets.emptyTitle')}</h4>
          <p className="text-xs text-slate-400">{t('presets.emptyDescription')}</p>
        </div>
      </div>
    </section>
  )
}

export default PresetsView
