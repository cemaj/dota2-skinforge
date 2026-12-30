import { Pencil, RotateCcw } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { abilityEffectLabel, filterVisibleAbilityEffects, type HeroAbilityEffects } from '../../../shared/armory/abilityEffects'
import { useAppStore } from '../../state/useAppStore'
import AbilityEffectImage from './AbilityEffectImage'
import AbilityEffectPicker from './AbilityEffectPicker'

interface AbilityEffectsBarProps {
  hero: string
}

function AbilityEffectsBar({ hero }: AbilityEffectsBarProps) {
  const { t } = useTranslation()
  const dotaPath = useAppStore((state) => state.dotaPath)
  const slots = useAppStore((state) => state.heroSlots[hero])
  const styles = useAppStore((state) => state.heroCustomizations[hero])
  const overrides = useAppStore((state) => state.heroAbilityEffects[hero])
  const setAbilityEffect = useAppStore((state) => state.setAbilityEffect)
  const resetHeroAbilityEffects = useAppStore((state) => state.resetHeroAbilityEffects)
  const [data, setData] = useState<HeroAbilityEffects | null>()
  const [editing, setEditing] = useState<string>()

  useEffect(() => {
    let active = true
    if (!window.skinforge?.getHeroAbilityEffects) {
      setData(null)
      return
    }
    window.skinforge.getHeroAbilityEffects(dotaPath, hero, slots ?? {}, styles ?? {}).then(
      (preview) => {
        if (active) setData(preview)
      },
      () => {
        if (active) setData(null)
      }
    )
    return () => {
      active = false
    }
  }, [dotaPath, hero, slots, styles])

  const visibleAbilities = data ? filterVisibleAbilityEffects(data.abilities, overrides) : []
  const ability = visibleAbilities.find(({ id }) => id === editing)

  return (
    <section className="rounded-xl border border-white/10 bg-white/5 px-3 py-2.5" aria-label={t('armory.abilityEffects.title')}>
      <div className="mb-2 flex items-center justify-between gap-2">
        <h3 className="text-xs font-semibold text-slate-200">{t('armory.abilityEffects.title')}</h3>
        {overrides && Object.keys(overrides).length > 0 && (
          <button
            type="button"
            onClick={() => resetHeroAbilityEffects(hero)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded text-xs text-slate-300 hover:text-white focus-visible:outline-2 focus-visible:outline-purple-300"
          >
            <RotateCcw aria-hidden="true" className="size-3" /> {t('armory.abilityEffects.resetEffects')}
          </button>
        )}
      </div>
      {visibleAbilities.length ? (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(124px,1fr))] gap-2">
          {visibleAbilities.map((entry) => {
            const override = overrides?.[entry.id]
            const overrideOption = override ? entry.options.find((option) => option.value === override) : undefined
            const changed = Boolean(entry.equipped)
            // Only abilities with donor options, an equipped effect, or a saved override are
            // rendered so the bar never shows dead tiles for untargeted abilities.
            const selectable = entry.options.length > 0 || changed || Boolean(override)
            const detail = override
              ? overrideOption
                ? abilityEffectLabel(overrideOption)
                : t('armory.abilityEffects.customEffect')
              : changed
                ? (entry.equipped?.name ?? t('armory.abilityEffects.loadoutEffect'))
                : entry.options.length
                  ? t('armory.abilityEffects.defaultEffect')
                  : t('armory.abilityEffects.noEffectsAvailable')
            const image = overrideOption?.image ?? entry.equipped?.image
            const statusLabel = override
              ? t('armory.abilityEffects.customEffect')
              : changed
                ? t('armory.abilityEffects.fromName', { name: detail })
                : detail
            const ariaDetail = statusLabel
            return (
              <button
                key={entry.id}
                type="button"
                disabled={!selectable}
                aria-label={`${entry.name}. ${ariaDetail}${selectable ? `. ${t('armory.abilityEffects.changeEffect')}` : ''}`}
                title={`${entry.name} · ${statusLabel}`}
                onClick={() => selectable && setEditing(entry.id)}
                className={`group flex flex-col overflow-hidden rounded-lg border-2 bg-black/25 text-left transition-colors focus-visible:outline-2 focus-visible:outline-purple-300 ${
                  !selectable
                    ? 'cursor-default border-white/5 opacity-55'
                    : override
                      ? 'cursor-pointer border-purple-400'
                      : changed
                        ? 'cursor-pointer border-amber-400/80'
                        : 'cursor-pointer border-white/10 hover:border-white/40'
                }`}
              >
                <span className="relative flex aspect-video w-full items-center justify-center overflow-hidden bg-black/30">
                  <AbilityEffectImage key={image} image={image} />
                  {selectable && (
                    <Pencil
                      aria-hidden="true"
                      className="absolute end-1 top-1 size-4 rounded bg-slate-950/80 p-0.5 text-white opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100"
                    />
                  )}
                </span>
                <span className="flex flex-col gap-0.5 px-1.5 py-1">
                  <span className="truncate text-[11px] font-semibold text-white" title={entry.name}>
                    {entry.name}
                  </span>
                  <span
                    className={`truncate text-[10px] ${
                      override ? 'text-purple-200' : changed ? 'text-amber-200' : selectable ? 'text-slate-400' : 'text-slate-500'
                    }`}
                    title={detail}
                  >
                    {detail}
                  </span>
                </span>
              </button>
            )
          })}
        </div>
      ) : (
        <p className="text-xs text-slate-400">
          {data === undefined ? t('armory.abilityEffects.loading') : t('armory.abilityEffects.empty')}
        </p>
      )}
      {data && ability && (
        <AbilityEffectPicker
          key={ability.id}
          ability={ability}
          override={overrides?.[ability.id]}
          onChoose={(value) => {
            setAbilityEffect(hero, ability.id, value)
            setEditing(undefined)
          }}
          onClose={() => setEditing(undefined)}
        />
      )}
    </section>
  )
}

export default AbilityEffectsBar
