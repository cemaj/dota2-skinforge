import { resolveArmoryEntry } from '../../../../shared/armory/armoryCatalog'
import { SPECIAL_SLOTS, type HeroStance } from '../../../../shared/constants/dotaConstants'
import { t } from '../../../i18n/translate'

export type { HeroStance }

export function splitStanceSlots(slots: Record<string, string>): Record<HeroStance, Record<string, string>> {
  const result: Record<HeroStance, Record<string, string>> = { default: {}, persona: {} }
  for (const [slot, item] of Object.entries(slots)) {
    result[isPersonaSlotId(slot) ? 'persona' : 'default'][slot] = item
  }
  return result
}

/** Return only the slots belonging to `stance` (`persona` vs `default`). */
export function filterSlotsForStance(slots: Record<string, string>, stance: HeroStance): Record<string, string> {
  const filtered: Record<string, string> = {}
  for (const [slot, item] of Object.entries(slots)) {
    if (!item) continue
    if (stance === 'persona' ? isPersonaSlotId(slot) : !isPersonaSlotId(slot)) {
      filtered[slot] = item
    }
  }
  return filtered
}

export function getDefaultPersonaModName(heroTag: string): string | undefined {
  const armory = resolveArmoryEntry(heroTag)
  return armory?.slots.find((s) => s.slot === SPECIAL_SLOTS.PERSONA)?.mods?.[0]?.name
}

/** True for persona selector or persona variant slot IDs (`persona`, `persona_selector`, `persona_*`, `*_persona_*`). */
export function isPersonaSlotId(slotId: string): boolean {
  return (
    slotId === SPECIAL_SLOTS.PERSONA ||
    slotId === SPECIAL_SLOTS.PERSONA_SELECTOR ||
    slotId.startsWith('persona_') ||
    slotId.includes('_persona_')
  )
}

/** Total number of equipped cosmetic slots across all heroes and categories. */
export function countEquippedSlots(heroSlots?: Record<string, Record<string, string>> | null): number {
  return Object.values(heroSlots || {}).reduce((acc, slots) => acc + Object.keys(slots || {}).length, 0)
}

export interface LoadoutBadgeCounts {
  slotCount: number
  iconCount: number
  effectCount: number
}

/**
 * Hero-list badge text for equipped slots plus ability icon/effect overrides. A single kind
 * keeps its readable label (`2 slots`, `1 effect`); mixed kinds stay compact for the sidebar.
 */
export function formatLoadoutBadge({ slotCount, iconCount, effectCount }: LoadoutBadgeCounts): {
  hasMods: boolean
  badgeLabel: string
  badgeTitle: string
} {
  const kinds = [slotCount, iconCount, effectCount].filter((count) => count > 0).length
  const slotsLong =
    slotCount > 0 ? (slotCount === 1 ? t('{count} slot', { count: slotCount }) : t('{count} slots', { count: slotCount })) : ''
  const iconsLong =
    iconCount > 0
      ? iconCount === 1
        ? t('{count} ability icon', { count: iconCount })
        : t('{count} ability icons', { count: iconCount })
      : ''
  const effectsLong =
    effectCount > 0
      ? effectCount === 1
        ? t('{count} ability effect', { count: effectCount })
        : t('{count} ability effects', { count: effectCount })
      : ''
  const badgeLabel =
    kinds <= 1
      ? slotCount > 0
        ? slotsLong
        : iconCount > 0
          ? `${iconCount} ${iconCount === 1 ? t('icon') : t('icons')}`
          : effectCount > 0
            ? `${effectCount} ${effectCount === 1 ? t('effect') : t('effects')}`
            : ''
      : [
          slotCount > 0 ? t('{count}s', { count: slotCount }) : '',
          iconCount > 0 ? t('{count}i', { count: iconCount }) : '',
          effectCount > 0 ? t('{count}e', { count: effectCount }) : ''
        ]
          .filter(Boolean)
          .join(' · ')
  return {
    hasMods: kinds > 0,
    badgeLabel,
    badgeTitle: [slotsLong, iconsLong, effectsLong].filter(Boolean).join(', ')
  }
}
