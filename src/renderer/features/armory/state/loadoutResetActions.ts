import type { StateCreator } from 'zustand'
import { formatCatalogName } from '../../../../shared/armory/armoryCatalog'
import { countEquippedSlots } from './loadoutSlots'
import { countAbilityIconOverrides } from '../../../../shared/armory/abilityIcons'
import { countAbilityEffectOverrides } from '../../../../shared/armory/abilityEffects'
import { dropStaleStyles } from '../../../../shared/armory/customization'
import { t } from '../../../i18n/translate'
import { removeStorageKeys, STORAGE_KEYS, writeJsonStorage } from '../../../state/storage'
import type { AppStoreState } from '../../../state/useAppStore'
import type { LoadoutSlice } from './loadoutSlice'
import { getDefaultPersonaModName } from './loadoutSlots'

export const createLoadoutResetActions: StateCreator<
  AppStoreState,
  [],
  [],
  Pick<LoadoutSlice, 'resetHeroSlot' | 'resetAllHeroSlots' | 'clearAllEquippedSlots'>
> = (set, get) => ({
  resetHeroSlot: (heroTag, slotId) => {
    set((state) => {
      if (!state.heroSlots[heroTag]) return state
      const currentStance = state.heroActiveStance[heroTag] || 'default'
      const previousSlots = state.heroSlots[heroTag]
      const currentSlots = { ...previousSlots }
      delete currentSlots[slotId]
      const updatedHeroSlots = { ...state.heroSlots }
      if (Object.keys(currentSlots).length > 0) updatedHeroSlots[heroTag] = currentSlots
      else delete updatedHeroSlots[heroTag]
      const updatedStanceSlots = {
        ...state.heroStanceSlots,
        [heroTag]: { ...(state.heroStanceSlots[heroTag] || {}), [currentStance]: currentSlots }
      }

      const updatedCust = { ...dropStaleStyles(state.heroCustomizations, heroTag, previousSlots, currentSlots) }
      if (updatedCust[heroTag]) {
        const curCust = { ...updatedCust[heroTag] }
        delete curCust[slotId]
        updatedCust[heroTag] = curCust
      }

      writeJsonStorage(STORAGE_KEYS.heroSlots, updatedHeroSlots)
      writeJsonStorage(STORAGE_KEYS.heroStanceSlots, updatedStanceSlots)
      writeJsonStorage(STORAGE_KEYS.heroCustomizations, updatedCust)
      return { heroSlots: updatedHeroSlots, heroStanceSlots: updatedStanceSlots, heroCustomizations: updatedCust }
    })
  },

  resetAllHeroSlots: (heroTag) => {
    set((state) => {
      const currentStance = state.heroActiveStance[heroTag] || 'default'
      const updatedHeroSlots = { ...state.heroSlots }
      delete updatedHeroSlots[heroTag]

      const updatedStanceSlots = { ...state.heroStanceSlots }
      if (updatedStanceSlots[heroTag]) {
        const heroStances = { ...updatedStanceSlots[heroTag] }
        delete heroStances[currentStance]
        updatedStanceSlots[heroTag] = heroStances
      }

      // If resetting while in persona stance, keep the persona base model active.
      if (currentStance === 'persona') {
        const personaMod = getDefaultPersonaModName(heroTag)
        if (personaMod) {
          updatedHeroSlots[heroTag] = { persona: personaMod }
          updatedStanceSlots[heroTag] = { ...(updatedStanceSlots[heroTag] || {}), persona: { persona: personaMod } }
        }
      }

      const updatedCust = { ...state.heroCustomizations }
      delete updatedCust[heroTag]
      const heroAbilityIcons = { ...state.heroAbilityIcons }
      delete heroAbilityIcons[heroTag]
      const heroAbilityEffects = { ...state.heroAbilityEffects }
      delete heroAbilityEffects[heroTag]

      writeJsonStorage(STORAGE_KEYS.heroSlots, updatedHeroSlots)
      writeJsonStorage(STORAGE_KEYS.heroStanceSlots, updatedStanceSlots)
      writeJsonStorage(STORAGE_KEYS.heroCustomizations, updatedCust)
      writeJsonStorage(STORAGE_KEYS.abilityIcons, heroAbilityIcons)
      writeJsonStorage(STORAGE_KEYS.abilityEffects, heroAbilityEffects)
      return {
        heroSlots: updatedHeroSlots,
        heroStanceSlots: updatedStanceSlots,
        heroCustomizations: updatedCust,
        heroAbilityIcons,
        heroAbilityEffects
      }
    })
    get().addLog(t('Reset active slots for {hero} to default.', { hero: formatCatalogName(heroTag) }), 'info')
  },

  clearAllEquippedSlots: async () => {
    const state = get()
    const totalEquipped = countEquippedSlots(state.heroSlots)
    const totalIcons = countAbilityIconOverrides(state.heroAbilityIcons)
    const totalEffects = countAbilityEffectOverrides(state.heroAbilityEffects)
    if (totalEquipped + totalIcons + totalEffects === 0) {
      state.addLog(t('No cosmetics, ability icon overrides, or ability effects are selected.'), 'info')
      return
    }

    const confirmed = await state.openConfirm({
      title: t('Clear Loadout'),
      message: t('Clear all equipped cosmetics, ability icon overrides, and ability effects from your loadout?'),
      confirmText: t('Clear All'),
      danger: true
    })
    if (!confirmed) {
      return
    }

    set({
      heroSlots: {},
      heroStanceSlots: {},
      heroActiveStance: {},
      heroCustomizations: {},
      heroAbilityIcons: {},
      heroAbilityEffects: {}
    })
    removeStorageKeys(
      STORAGE_KEYS.heroSlots,
      STORAGE_KEYS.heroStanceSlots,
      STORAGE_KEYS.heroActiveStance,
      STORAGE_KEYS.heroCustomizations,
      STORAGE_KEYS.abilityIcons,
      STORAGE_KEYS.abilityEffects
    )
    get().addLog(
      t('Cleared {slots} equipped cosmetic slot(s), {icons} ability icon override(s), and {effects} ability effect(s).', {
        slots: totalEquipped,
        icons: totalIcons,
        effects: totalEffects
      }),
      'info'
    )
  }
})
