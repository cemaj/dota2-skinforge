import { Check, RotateCcw, Search } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { abilityEffectLabel, type AbilityEffectPreview } from '../../../shared/armory/abilityEffects'
import { getRarityConfig } from '../../../shared/armory/rarityConfig'
import Button from '../../components/ui/Button'
import Modal from '../../components/ui/Modal'
import AbilityEffectImage from './AbilityEffectImage'

const PAGE_SIZE = 60

interface AbilityEffectPickerProps {
  ability: AbilityEffectPreview
  override?: string
  onChoose: (value?: string) => void
  onClose: () => void
}

function AbilityEffectPicker({ ability, override, onChoose, onClose }: AbilityEffectPickerProps) {
  const { t } = useTranslation()
  const [query, setQuery] = useState('')
  const [limit, setLimit] = useState(PAGE_SIZE)
  const active = override ?? ability.equipped?.value
  const terms = query.toLowerCase().trim().split(/\s+/).filter(Boolean)
  const filtered = ability.options.filter((option) => {
    const rarity = option.rarity ? getRarityConfig({ rarity: option.rarity }) : null
    const haystack = [option.name, option.styleName, option.slot, option.itemId, option.rarity, rarity?.name]
    return terms.every((term) => haystack.some((value) => value?.toLowerCase().includes(term)))
  })

  return (
    <Modal isOpen onClose={onClose} title={ability.name} subtitle={t('armory.abilityEffects.pickerSubtitle')} maxWidth="max-w-4xl">
      <div className="space-y-3 p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex min-w-40 flex-1 items-center gap-2 rounded-lg border border-white/10 bg-black/25 px-3 py-2 focus-within:border-purple-400">
            <Search aria-hidden="true" className="size-4 text-slate-400" />
            <input
              autoFocus
              aria-label={t('armory.abilityEffects.searchAria')}
              placeholder={t('armory.abilityEffects.searchPlaceholder')}
              className="w-full bg-transparent text-sm text-white outline-none placeholder:text-slate-400"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value)
                setLimit(PAGE_SIZE)
              }}
            />
          </label>
          <span className="text-xs text-slate-400" title={t('armory.abilityEffects.loadoutEffectTitle')}>
            {t('armory.abilityEffects.loadoutEffectName', {
              name: ability.equipped?.name ?? t('armory.abilityEffects.defaultEffect')
            })}
          </span>
          <Button variant="ghost" size="sm" disabled={!override} onClick={() => onChoose()}>
            <RotateCcw className="size-3.5" /> {t('armory.abilityEffects.useLoadoutEffect')}
          </Button>
        </div>
        <p className="text-xs text-slate-400" aria-live="polite">
          {t('armory.abilityEffects.effectCount', { count: filtered.length })}
        </p>
        {filtered.length ? (
          <div className="grid grid-cols-[repeat(auto-fill,minmax(156px,1fr))] gap-2">
            {filtered.slice(0, limit).map((option) => {
              const selected = option.value === active
              const rarity = option.rarity ? getRarityConfig({ rarity: option.rarity }) : null
              const detail = [rarity?.name, option.slot?.replaceAll('_', ' ')].filter(Boolean).join(' · ')
              return (
                <button
                  key={option.value}
                  type="button"
                  title={abilityEffectLabel(option)}
                  aria-label={abilityEffectLabel(option)}
                  aria-pressed={selected}
                  onClick={() => onChoose(option.value)}
                  className={`flex cursor-pointer flex-col overflow-hidden rounded-lg border-2 bg-black/20 text-left transition-colors focus-visible:outline-2 focus-visible:outline-purple-300 ${
                    selected ? 'border-purple-400' : 'border-white/10 hover:border-white/40'
                  }`}
                >
                  <span className="relative flex aspect-video w-full items-center justify-center overflow-hidden bg-black/30">
                    <AbilityEffectImage image={option.image} />
                    {selected && (
                      <Check aria-hidden="true" className="absolute end-1 top-1 size-4 rounded-full bg-purple-600 p-0.5 text-white" />
                    )}
                  </span>
                  <span className="flex flex-col gap-0.5 px-2 py-1.5">
                    <span className="truncate text-xs font-semibold text-white">{abilityEffectLabel(option)}</span>
                    <span className="truncate text-[10px] text-slate-400">
                      {detail || t('armory.abilityEffects.itemId', { id: option.itemId })}
                    </span>
                  </span>
                </button>
              )
            })}
          </div>
        ) : (
          <p className="py-6 text-center text-sm text-slate-400">{t('armory.abilityEffects.noMatches')}</p>
        )}
        {filtered.length > limit && (
          <Button variant="ghost" size="sm" onClick={() => setLimit(limit + PAGE_SIZE)}>
            {t('armory.abilityIcons.showMore')}
          </Button>
        )}
      </div>
    </Modal>
  )
}

export default AbilityEffectPicker
