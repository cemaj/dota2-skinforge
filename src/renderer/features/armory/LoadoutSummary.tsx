import { Save, Trash2 } from 'lucide-react'
import type { HeroSet } from '../../../shared/armory/heroSets'
import { getRarityConfig } from '../../../shared/armory/rarityConfig'
import Button from '../../components/ui/Button'
import { useT } from '../../i18n'
import { useAppStore } from '../../state/useAppStore'
import { isHeroPresetActive } from '../presets/state/readSavedPresets'
import type { HeroStance } from './state/loadoutSlots'

interface LoadoutSummaryProps {
  heroTag: string
  isHero: boolean
  equippedSet?: HeroSet
  modifiedCount: number
  visibleSlotCount: number
  currentSlots: Record<string, string>
  currentStance: HeroStance
}

function LoadoutSummary({
  heroTag,
  isHero,
  equippedSet,
  modifiedCount,
  visibleSlotCount,
  currentSlots,
  currentStance
}: LoadoutSummaryProps) {
  const t = useT()
  const heroCustomizations = useAppStore((s) => s.heroCustomizations)
  const heroAbilityIcons = useAppStore((s) => s.heroAbilityIcons)
  const heroAbilityEffects = useAppStore((s) => s.heroAbilityEffects)
  const heroPresets = useAppStore((s) => s.heroPresets)
  const openPresetModal = useAppStore((s) => s.openPresetModal)
  const applyHeroPreset = useAppStore((s) => s.applyHeroPreset)
  const deleteHeroPreset = useAppStore((s) => s.deleteHeroPreset)
  const openConfirm = useAppStore((s) => s.openConfirm)
  const currentHeroPresets = isHero ? heroPresets[heroTag] || [] : []
  const currentCustomizations = heroCustomizations[heroTag]
  const currentAbilityIcons = heroAbilityIcons[heroTag]
  const currentAbilityEffects = heroAbilityEffects[heroTag]

  return (
    <>
      {/* Active Set Preview */}
      <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-white/5 border border-white/10 mt-auto">
        <div className="flex items-center gap-2 text-xs">
          <span className="text-slate-400">{t('Active cosmetic set:')}</span>
          <span id="asbSetName" className="font-semibold text-purple-300">
            {equippedSet
              ? t('{set} ({rarity} Set)', {
                  set: equippedSet.name,
                  rarity: getRarityConfig({ rarity: equippedSet.rarity }).name
                })
              : modifiedCount > 0
                ? t('Custom Loadout ({modified}/{total} modified)', { modified: modifiedCount, total: visibleSlotCount })
                : t('Default Equipment Loadout')}
          </span>
        </div>
        {isHero && (
          <Button id="btnSaveAsPreset" variant="ghost" size="sm" onClick={() => openPresetModal(heroTag)}>
            <Save className="w-3.5 h-3.5" />
            <span>{t('Save as Hero Preset')}</span>
          </Button>
        )}
      </div>

      {/* Saved Hero Presets */}
      {isHero && currentHeroPresets.length > 0 && (
        <div id="heroPresetsList" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {currentHeroPresets.map((preset) => {
            const slotCount = Object.keys(preset.slots).length
            const iconCount = Object.keys(preset.abilityIcons || {}).length
            const effectCount = Object.keys(preset.abilityEffects || {}).length
            const isActive = isHeroPresetActive(
              preset,
              currentStance,
              currentSlots,
              currentCustomizations,
              currentAbilityIcons,
              currentAbilityEffects
            )
            const subtitleParts = [
              preset.stance === 'persona' ? t('Persona preset') : t('Hero preset'),
              slotCount > 0
                ? slotCount === 1
                  ? t('{count} slot', { count: slotCount })
                  : t('{count} slots', { count: slotCount })
                : t('Default')
            ]
            if (iconCount > 0) {
              subtitleParts.push(iconCount === 1 ? t('{count} icon', { count: iconCount }) : t('{count} icons', { count: iconCount }))
            }
            if (effectCount > 0) {
              subtitleParts.push(
                effectCount === 1
                  ? t('{count} ability effect', { count: effectCount })
                  : t('{count} ability effects', { count: effectCount })
              )
            }

            return (
              <div
                key={preset.id}
                className={`group flex items-center justify-between gap-2 rounded-xl border transition-all ${
                  isActive
                    ? 'bg-purple-500/15 border-purple-500/50 shadow-[0_0_12px_rgba(139,92,246,0.18)]'
                    : 'bg-white/5 border-white/10 hover:border-white/25 hover:bg-white/8'
                }`}
              >
                <button
                  type="button"
                  className="flex-1 min-w-0 p-3 text-left cursor-pointer"
                  onClick={() => applyHeroPreset(heroTag, preset)}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-sm font-bold text-white truncate">{preset.name}</span>
                    {isActive && (
                      <span className="shrink-0 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-purple-500/25 text-purple-200 border border-purple-400/30">
                        {t('Active')}
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-slate-400 truncate mt-0.5">{subtitleParts.join(' · ')}</div>
                </button>
                <button
                  type="button"
                  aria-label={t('Delete hero preset {name}', { name: preset.name })}
                  className="mr-2 p-1.5 rounded-lg text-slate-400 opacity-70 hover:opacity-100 hover:text-rose-400 hover:bg-rose-500/15 transition-colors cursor-pointer shrink-0"
                  onClick={() => {
                    void (async () => {
                      if (
                        await openConfirm({
                          title: t('Delete Hero Preset'),
                          message: t('Delete hero preset "{name}"?', { name: preset.name }),
                          confirmText: t('Delete'),
                          danger: true
                        })
                      ) {
                        deleteHeroPreset(heroTag, preset.id)
                      }
                    })()
                  }}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            )
          })}
        </div>
      )}
    </>
  )
}

export default LoadoutSummary
