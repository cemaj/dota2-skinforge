import { resolveArmoryEntry } from '../../../../shared/armory/armoryCatalog'
import { SPECIAL_SLOTS, type HeroStance } from '../../../../shared/constants/dotaConstants'
import i18n from '../../../i18n'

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
  const slotsLong = slotCount > 0 ? i18n.t('armory.sidebar.slotBadge', { count: slotCount }) : ''
  const iconsLong = iconCount > 0 ? i18n.t('armory.sidebar.abilityIconBadge', { count: iconCount }) : ''
  const effectsLong = effectCount > 0 ? i18n.t('armory.sidebar.abilityEffectBadge', { count: effectCount }) : ''
  const badgeLabel =
    kinds <= 1
      ? slotCount > 0
        ? slotsLong
        : iconCount > 0
          ? i18n.t('armory.sidebar.iconBadge', { count: iconCount })
          : effectCount > 0
            ? i18n.t('armory.sidebar.effectBadge', { count: effectCount })
            : ''
      : [slotCount > 0 ? `${slotCount}s` : '', iconCount > 0 ? `${iconCount}i` : '', effectCount > 0 ? `${effectCount}e` : '']
          .filter(Boolean)
          .join(' · ')
  return {
    hasMods: kinds > 0,
    badgeLabel,
    badgeTitle: [slotsLong, iconsLong, effectsLong].filter(Boolean).join(', ')
  }
}
