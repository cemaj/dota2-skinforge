/**
 * Applies explicit user ability-effect overrides (chosen in the Ability Effects bar).
 *
 * Runs after overlay particle conflict resolution and before user ability-icon overrides.
 * Two mechanisms deliver the selected donor effect independently of equipped models:
 * 1. Schema redirects: rewrite matching `particle` asset_modifiers on the hero's default items
 *    (adding unconditional ones to modelled defaults) and on every other hero-exclusive item
 *    that redirects the same stock particle, so an equipped cosmetic or overlay cannot win.
 * 2. File staging: stage the donor `.vpcf_c` over the hero's stock `.vpcf_c` path, covering
 *    server-side particle resolution that bypasses client `asset_modifier` substitution.
 */

import {
  matchAbilitiesForParticle,
  parseAbilityEffectValue,
  type HeroAbilityEffectOverrides
} from '../../../../shared/armory/abilityEffects'
import { getHeroAbilitySlots, resolveSchemaStyle } from '../../assets/abilityIconResolver'
import { abilityHintsForStyle, readParticleModifiers, selectParticleRedirects } from '../../assets/abilityEffectResolver'
import { readEntry, type VpkIndex, type VpkPackEntry } from '../../dota/vpkService'
import { ownerFor, type SchemaIndex, type SchemaItem } from '../../modifier'
import { readItemsSection } from '../../modifier/itemBlocks'
import {
  applySplices,
  detectEol,
  escapeToken,
  getNode,
  getString,
  isNode,
  materializeDeep,
  parseVdf,
  serializeValue,
  setEntry,
  type Splice,
  type VdfNode
} from '../../modifier/vdf'
import { assetModifiers, mergeAssetModifiers, staticSocketModifiers } from '../../modifier/visuals'
import { referencesParticle } from './resolveOverlayParticles'

function particleModifierNode(asset: string, donor: string): VdfNode {
  return parseVdf(`"asset_modifier" { "type" "particle" "asset" ${escapeToken(asset)} "modifier" ${escapeToken(donor)} }`).root
}

export function applyAbilityEffectOverrides(
  content: string,
  baseText: string,
  schema: SchemaIndex,
  stock: VpkIndex,
  overrides: HeroAbilityEffectOverrides,
  entries: Map<string, VpkPackEntry>,
  warnings: string[]
): { content: string; targets: string[] } {
  if (!overrides || !Object.keys(overrides).length) return { content, targets: [] }

  const { blocks } = readItemsSection(content)
  const eol = detectEol(content)
  const edits: Splice[] = []
  const targets = new Set<string>()
  const abilitySlotsByHero = new Map<string, Array<{ id: string; slot: number }>>()

  for (const [tag, choices] of Object.entries(overrides)) {
    const hero = ownerFor(schema, tag)
    if (!hero || !choices || typeof choices !== 'object') continue
    let abilitySlots = abilitySlotsByHero.get(hero)
    if (!abilitySlots) {
      abilitySlots = getHeroAbilitySlots(stock, hero)
      abilitySlotsByHero.set(hero, abilitySlots)
    }
    const abilityIds = abilitySlots.map(({ id }) => id)
    if (!abilityIds.length) {
      warnings.push(`${tag}: ability effects could not be applied because this hero's ability list is unavailable.`)
      continue
    }

    // One redirect per stock asset per hero. Conflicting picks for an asset (two abilities
    // sharing a particle) keep the first selection rather than guessing.
    const heroAssets = new Map<string, { donor: string }>()
    for (const [ability, raw] of Object.entries(choices)) {
      if (!abilityIds.includes(ability)) {
        warnings.push(`${tag}/${ability}: ability effect is not a known ability for this hero.`)
        continue
      }
      const parsed = parseAbilityEffectValue(raw)
      if (!parsed) {
        warnings.push(`${tag}/${ability}: invalid ability effect selection.`)
        continue
      }
      const item: SchemaItem | undefined = schema.items.get(parsed.itemId)
      if (!item || item.prefab === 'default_item' || item.prefab === 'baseitem' || !item.heroes.includes(hero)) {
        warnings.push(
          `${tag}/${ability}: the selected ability effect source "${parsed.itemId}" is unavailable in this Dota 2 installation.`
        )
        continue
      }
      const node = item.entry.value
      if (!isNode(node)) {
        warnings.push(`${tag}/${ability}: the selected ability effect source "${item.name}" has no readable visuals.`)
        continue
      }
      materializeDeep(baseText, node)
      const visuals = getNode(node, 'visuals')
      const schemaStyle = resolveSchemaStyle(schema, visuals, item.name, parsed.style)
      const extraModifiers = staticSocketModifiers(schema, node).modifiers
      const redirects = selectParticleRedirects(readParticleModifiers(visuals, extraModifiers), schemaStyle)
      const hints = abilityHintsForStyle(visuals, extraModifiers, abilityIds, schemaStyle)
      const matching = redirects.filter(({ asset }) => matchAbilitiesForParticle(hero, abilityIds, asset, hints).includes(ability))
      if (!matching.length) {
        warnings.push(`${tag}/${ability}: "${item.name}" has no particle effect for this ability.`)
        continue
      }
      for (const { asset, donor } of matching) {
        const existing = heroAssets.get(asset)
        if (existing && existing.donor !== donor) {
          warnings.push(`${tag}/${ability}: conflicting ability effect selections for ${asset}; keeping the first one.`)
          continue
        }
        if (!existing) heroAssets.set(asset, { donor })
      }
    }
    if (!heroAssets.size) continue

    // Validate donor files and stage them over the stock `.vpcf_c` paths before editing the
    // schema, so a missing or cyclic donor never ships a redirect to a broken effect.
    const usable: Array<{ asset: string; donor: string }> = []
    for (const [asset, { donor }] of heroAssets) {
      const destination = `${asset}_c`
      if (!entries.has(destination) && !stock.entries.has(destination)) {
        warnings.push(`${tag}: skipped ability effect for ${asset} because the stock particle is missing from this Dota 2 installation.`)
        continue
      }
      const source = entries.get(`${donor}_c`)?.source ?? readEntry(stock, `${donor}_c`)
      if (!source) {
        warnings.push(`${tag}: missing particle ${donor} for ${asset}.`)
        continue
      }
      // Never overwrite a stock particle with a wrapper that references it, or Source 2 hits a
      // self-reference cycle on load (same guard as overlay particle resolution).
      if (referencesParticle(donor, asset, entries, stock)) {
        warnings.push(`${tag}: skipped ability effect ${donor} for ${asset} because it references the stock particle it replaces.`)
        continue
      }
      usable.push({ asset, donor })
      entries.set(destination, { vpkPath: destination, source })
    }
    if (!usable.length) continue

    const redirectsByAsset = new Map(usable.map(({ asset, donor }) => [asset, donor]))
    const heroItems: Array<{ item: SchemaItem; allowAdd: boolean }> = []
    const seenItemIds = new Set<string>()
    for (const item of schema.defaults.get(hero)?.values() ?? []) {
      if (item.heroes.length !== 1 || seenItemIds.has(item.id)) continue
      seenItemIds.add(item.id)
      heroItems.push({ item, allowAdd: Boolean(item.model) })
    }
    for (const item of schema.items.values()) {
      if (item.prefab === 'default_item' || item.heroes.length !== 1 || item.heroes[0] !== hero) continue
      if (seenItemIds.has(item.id)) continue
      seenItemIds.add(item.id)
      heroItems.push({ item, allowAdd: false })
    }

    for (const { item, allowAdd } of heroItems) {
      const span = blocks.get(item.id)
      if (!span) continue
      const blockText = content.slice(span.start, span.end)
      // Equipped items only need edits when they already redirect a particle; skip parsing the
      // rest of the hero's hundreds of model/icon-only items.
      if (!allowAdd && !/\.vpcf"/i.test(blockText)) continue
      const { root } = parseVdf(blockText)
      const visuals = getNode(root, 'visuals')
      const replacedAssets = new Set<string>()
      for (const entry of visuals ? assetModifiers(visuals) : []) {
        const value = entry.value
        if (!isNode(value) || getString(value, 'type') !== 'particle') continue
        if (getString(value, 'criteria') !== undefined) continue
        if (getString(value, 'replacement_type')?.toUpperCase() === 'PARTICLE_REPLACE_NONE') continue
        const asset = getString(value, 'asset')?.toLowerCase()
        if (!asset) continue
        const donor = redirectsByAsset.get(asset)
        if (!donor) continue
        setEntry(value, 'modifier', donor)
        // A manual ability-effect override must apply regardless of the equipped item's own
        // style, slot gate, or fallback priority; those keys would otherwise silently block it.
        value.entries = value.entries.filter((child) => {
          const key = child.key.toLowerCase()
          return key !== 'style' && key !== 'minimum_priority' && !key.startsWith('apply_when_equipped')
        })
        replacedAssets.add(asset)
      }

      let changed = replacedAssets.size > 0
      if (allowAdd) {
        const added = usable.filter(({ asset }) => !replacedAssets.has(asset)).map(({ asset, donor }) => particleModifierNode(asset, donor))
        if (added.length) {
          mergeAssetModifiers(root, added)
          changed = true
        }
      }
      if (!changed) continue
      edits.push({ start: span.start, end: span.end, text: serializeValue(root, 2, eol) })
      targets.add(item.id)
    }
  }

  return { content: applySplices(content, edits), targets: [...targets] }
}
