/**
 * Ability-effect preview for the Ability Effects bar.
 *
 * Dota ships no ability-definition file in the VPK, so the stock `asset` paths of
 * `type "particle"` redirects are matched to hero abilities heuristically. Donor cosmetics are
 * the same hero's schema items; each distinct visual style (after mapping synthetic UI styles
 * to schema styles) that redirects at least one stock ability particle becomes a selectable
 * option. Equipped effects are resolved from the active loadout the same way ability icons are.
 */

import path from 'node:path'
import {
  encodeAbilityEffectValue,
  matchAbilitiesForParticle,
  parseAbilityEffectValue,
  type AbilityEffectOption,
  type AbilityEffectPreview,
  type EquippedAbilityEffect,
  type HeroAbilityEffects
} from '../../../shared/armory/abilityEffects'
import { getIconKey } from '../../../shared/armory/iconKeys'
import { getStyleOptionsByName, resolveCosmeticStyle, type CatalogStyleOption } from '../../../shared/armory/itemStyles'
import { rarityRank } from '../../../shared/armory/rarityConfig'
import { ITEMS_GAME_VPK_PATH } from '../dota/vpkFormat'
import { getOrLoadVpkIndex, readEntry, type VpkIndex } from '../dota/vpkService'
import { buildPlan, buildSchema, ownerFor, type ModificationPlan, type SchemaIndex, type SchemaItem } from '../modifier'
import { getNode, getString, isNode, materializeDeep, type VdfNode } from '../modifier/vdf'
import { assetModifiers, staticSocketModifiers, styleOptions } from '../modifier/visuals'
import { isBaseHeroOverlay } from '../pipeline/passes/resolveOverlayAbilityIcons'
import { resolveModId } from './armoryService'
import { loadManifest } from './cosmeticAssets'
import { getHeroAbilitySlots, readAbilityIconModifiers, resolveSchemaStyle } from './abilityIconResolver'

export interface ParticleRedirect {
  /** Lowercased stock particle path from the redirect's `asset` key. */
  asset: string
  /** Lowercased replacement particle path from the redirect's `modifier` key. */
  donor: string
  /** Schema style the redirect is restricted to; `undefined` applies to every style. */
  style?: number
  /** `minimum_priority "1"` marks fallback redirects that yield to normal ones. */
  priority: number
  node: VdfNode
}

const PARTICLE_PATH = /^particles\/.+\.vpcf$/

/**
 * Collect unconditional, non-criteria particle redirects from a cosmetic's `visuals` and
 * `static_attributes` sockets. `PARTICLE_REPLACE_NONE` markers and criteria-gated entries are
 * deliberately excluded: the former hides an effect rather than replacing its look, and the
 * latter depend on runtime game state we cannot reproduce in the picker or compiler.
 */
export function readParticleModifiers(visuals: VdfNode | undefined, extraModifiers: readonly VdfNode[] = []): ParticleRedirect[] {
  const nodes = [...assetModifiers(visuals).map(({ value }) => value), ...extraModifiers]
  return nodes.flatMap((value) => {
    if (!isNode(value) || getString(value, 'type') !== 'particle') return []
    if (getString(value, 'criteria') !== undefined) return []
    if (getString(value, 'replacement_type')?.toUpperCase() === 'PARTICLE_REPLACE_NONE') return []
    const asset = getString(value, 'asset')?.toLowerCase()
    const donor = getString(value, 'modifier')?.toLowerCase()
    if (!asset || !donor || !PARTICLE_PATH.test(asset) || !PARTICLE_PATH.test(donor) || asset === donor) return []
    const rawStyle = getString(value, 'style')
    const parsedStyle = rawStyle === undefined ? undefined : Number.parseInt(rawStyle, 10)
    const minimumPriority = Number(getString(value, 'minimum_priority')) > 0
    return [
      {
        asset,
        donor,
        style: parsedStyle !== undefined && Number.isFinite(parsedStyle) ? parsedStyle : undefined,
        priority: minimumPriority ? -1 : 0,
        node: value
      }
    ]
  })
}

/**
 * Select the redirects in effect for one schema style. A style-specific redirect for a stock
 * asset wins over a style-less redirect for the same asset, mirroring what the client applies.
 */
export function selectParticleRedirects(redirects: readonly ParticleRedirect[], schemaStyle: number): ParticleRedirect[] {
  const byAsset = new Map<string, ParticleRedirect>()
  for (const redirect of redirects) {
    if (redirect.style !== undefined && redirect.style !== schemaStyle) continue
    const current = byAsset.get(redirect.asset)
    if (!current || (current.style === undefined && redirect.style !== undefined)) {
      byAsset.set(redirect.asset, redirect)
    }
  }
  return [...byAsset.values()]
}

function toIconUrl(rawPath: string | undefined): string | undefined {
  if (!rawPath) return undefined
  const key = getIconKey(rawPath)
  return key ? `skinforge-icon://${key}.webp` : rawPath
}

function styleImage(item: SchemaItem, style: CatalogStyleOption | undefined): string | undefined {
  return toIconUrl(style?.img ?? item.image)
}

// Catalog style names for some items repeat the item name (e.g. "Eminence of Ristul (Knife)");
// keep only the distinguishing part so the picker label does not read the name twice.
function shortStyleName(itemName: string, styleName: string | undefined): string | undefined {
  const trimmed = styleName?.trim()
  if (!trimmed) return undefined
  const lower = trimmed.toLowerCase()
  const itemLower = itemName.toLowerCase()
  if (lower === itemLower) return undefined
  if (lower.startsWith(itemLower)) {
    const rest = trimmed.slice(itemName.length).replace(/^[\s\-–—:()]+|[\s()]+$/g, '')
    return rest || undefined
  }
  return trimmed
}

function compareOptions(a: AbilityEffectOption, b: AbilityEffectOption): number {
  const rank = rarityRank(b.rarity) - rarityRank(a.rarity)
  if (rank !== 0) return rank
  const byName = a.name.localeCompare(b.name)
  if (byName !== 0) return byName
  return (a.styleName ?? '').localeCompare(b.styleName ?? '')
}

/**
 * Ability ids named by a cosmetic's `ability_icon` modifiers for one schema style. Used as a
 * hint for stock particles whose filenames do not contain the ability name (Ghost Shroud's
 * `necrolyte_spirit.vpcf`). Conditional/fallback icon modifiers only count for their style;
 * when several icons exist the matcher treats the hint as ambiguous and ignores it.
 */
export function abilityHintsForStyle(
  visuals: VdfNode | undefined,
  extraModifiers: readonly VdfNode[],
  abilityIds: readonly string[],
  schemaStyle: number
): string[] {
  const ids = new Set(abilityIds)
  const hints = new Set<string>()
  for (const modifier of readAbilityIconModifiers(visuals, extraModifiers)) {
    if (!ids.has(modifier.ability)) continue
    if (modifier.style !== undefined && Number(modifier.style) !== schemaStyle) continue
    hints.add(modifier.ability)
  }
  return [...hints]
}

function matchedRedirectsByAbility(
  hero: string,
  abilityIds: readonly string[],
  redirects: readonly ParticleRedirect[],
  hints: readonly string[]
): Map<string, Array<{ asset: string; donor: string }>> {
  const out = new Map<string, Array<{ asset: string; donor: string }>>()
  for (const { asset, donor } of redirects) {
    for (const ability of matchAbilitiesForParticle(hero, abilityIds, asset, hints)) {
      const list = out.get(ability) ?? []
      list.push({ asset, donor })
      out.set(ability, list)
    }
  }
  return out
}

/**
 * Scan every same-hero cosmetic for particle redirects and turn each distinct visual style into
 * a selectable option per ability. Styles that produce identical redirects (e.g. synthetic
 * QoP Arcana Whip styles 2/3 sharing schema styles 0/1) collapse into one option so the picker
 * does not list indistinguishable choices.
 */
export function collectAbilityEffectOptions(
  text: string,
  schema: SchemaIndex,
  hero: string,
  abilityIds: readonly string[]
): Map<string, AbilityEffectOption[]> {
  const optionsByAbility = new Map<string, AbilityEffectOption[]>()
  if (!abilityIds.length) return optionsByAbility
  for (const item of schema.items.values()) {
    if (item.prefab === 'default_item' || item.prefab === 'baseitem') continue
    if (item.heroes.length !== 1 || item.heroes[0] !== hero) continue
    const node = item.entry.value
    if (!isNode(node)) continue
    materializeDeep(text, node)
    const visuals = getNode(node, 'visuals')
    const extraModifiers = staticSocketModifiers(schema, node).modifiers
    const redirects = readParticleModifiers(visuals, extraModifiers)
    if (!redirects.length) continue

    const schemaStyles = styleOptions(schema, visuals)
    const catalogStyles = getStyleOptionsByName(item.name)
    const uiStyles: CatalogStyleOption[] = catalogStyles.length
      ? catalogStyles
      : schemaStyles.length
        ? schemaStyles.map((style) => ({ index: style.index, name: style.name }))
        : [{ index: 0, name: '' }]
    const seenSignatures = new Set<string>()

    for (const uiStyle of uiStyles) {
      const schemaStyle = resolveSchemaStyle(schema, visuals, item.name, uiStyle.index)
      const hints = abilityHintsForStyle(visuals, extraModifiers, abilityIds, schemaStyle)
      const abilityRedirects = matchedRedirectsByAbility(hero, abilityIds, selectParticleRedirects(redirects, schemaStyle), hints)
      if (!abilityRedirects.size) continue
      const signature = [...abilityRedirects.entries()]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([ability, list]) => {
          const pairs = [...list].sort((a, b) => a.asset.localeCompare(b.asset) || a.donor.localeCompare(b.donor))
          return `${ability}:${pairs.map(({ asset, donor }) => `${asset}>${donor}`).join(',')}`
        })
        .join('|')
      if (seenSignatures.has(signature)) continue
      seenSignatures.add(signature)

      const styleName = shortStyleName(item.name, catalogStyles.length > 1 ? uiStyle.name : undefined)
      const option: AbilityEffectOption = {
        value: encodeAbilityEffectValue(item.id, uiStyle.index),
        itemId: item.id,
        name: item.name,
        styleName,
        slot: item.resolvedSlot || undefined,
        rarity: item.rarity || undefined,
        image: styleImage(item, catalogStyles.length ? uiStyle : undefined)
      }
      for (const ability of abilityRedirects.keys()) {
        const list = optionsByAbility.get(ability) ?? []
        list.push(option)
        optionsByAbility.set(ability, list)
      }
    }
  }
  for (const list of optionsByAbility.values()) list.sort(compareOptions)
  return optionsByAbility
}

interface EquippedEffectWithPriority extends EquippedAbilityEffect {
  priority: number
}

function styleForSchemaStyle(
  schema: SchemaIndex,
  visuals: VdfNode | undefined,
  sourceName: string,
  schemaStyle: number,
  preferredStyle: number
): CatalogStyleOption | undefined {
  const catalogStyles = getStyleOptionsByName(sourceName)
  if (!catalogStyles.length) return undefined
  const mapped = (style: CatalogStyleOption) => resolveSchemaStyle(schema, visuals, sourceName, style.index) === schemaStyle
  const exact = catalogStyles.find((style) => style.index === preferredStyle)
  if (exact && mapped(exact)) return exact
  return catalogStyles.find(mapped)
}

/**
 * Find the effect each equipped cosmetic in `plan` contributes per ability. Priority mirrors
 * `resolveOverlayParticles`/ability icons: explicitly equipped wearables outrank base hero
 * overlays (Arcana/Persona), and `minimum_priority` fallback redirects always lose.
 */
function collectEquippedEffects(
  schema: SchemaIndex,
  text: string,
  hero: string,
  abilityIds: readonly string[],
  plan: ModificationPlan,
  optionsByAbility: ReadonlyMap<string, AbilityEffectOption[]>,
  displayNames: ReadonlyMap<string, string>
): Map<string, EquippedEffectWithPriority> {
  const equipped = new Map<string, EquippedEffectWithPriority>()
  for (const patch of plan.patches) {
    const cosmetic = patch.cosmetic
    if (!cosmetic) continue
    const node = cosmetic.entry.value
    if (!isNode(node)) continue
    materializeDeep(text, node)
    const visuals = getNode(node, 'visuals')
    const source = displayNames.get(cosmetic.id) ?? cosmetic.name
    const schemaStyle = resolveSchemaStyle(schema, visuals, source, patch.style)
    const extraModifiers = staticSocketModifiers(schema, node).modifiers
    const redirects = selectParticleRedirects(readParticleModifiers(visuals, extraModifiers), schemaStyle)
    if (!redirects.length) continue
    const hints = abilityHintsForStyle(visuals, extraModifiers, abilityIds, schemaStyle)

    const uiStyle = styleForSchemaStyle(schema, visuals, source, schemaStyle, patch.style)
    const catalogStyles = getStyleOptionsByName(source)
    const styleName = shortStyleName(source, catalogStyles.length > 1 ? uiStyle?.name : undefined)
    const baseName = displayNames.get(cosmetic.id) ?? cosmetic.name
    const baseLabel = styleName && !baseName.toLowerCase().includes(styleName.toLowerCase()) ? `${baseName} · ${styleName}` : baseName
    const image = styleImage(cosmetic, uiStyle)
    const overlayPriority = isBaseHeroOverlay(cosmetic) ? 0 : 1

    for (const redirect of redirects) {
      const priority = redirect.priority < 0 ? redirect.priority : overlayPriority
      for (const ability of matchAbilitiesForParticle(hero, abilityIds, redirect.asset, hints)) {
        const current = equipped.get(ability)
        if (current && current.priority >= priority) continue
        const options = optionsByAbility.get(ability) ?? []
        const matching =
          options.find((option) => {
            if (option.itemId !== cosmetic.id) return false
            const parsed = parseAbilityEffectValue(option.value)
            if (!parsed) return false
            if (uiStyle) return parsed.style === uiStyle.index
            return true
          }) ?? options.find((option) => option.itemId === cosmetic.id)
        equipped.set(ability, {
          priority,
          itemId: cosmetic.id,
          name: baseLabel,
          image,
          value: matching?.value
        })
      }
    }
  }
  return equipped
}

function abilityDisplayName(schema: SchemaIndex, hero: string, id: string): string {
  const token = `DOTA_Tooltip_ability_${id}`
  return (
    schema.localization.get(token) ??
    schema.localization.get(token.toLowerCase()) ??
    id
      .replace(new RegExp(`^${hero}_`), '')
      .replaceAll('_', ' ')
      .replace(/\b\w/g, (letter) => letter.toUpperCase())
  )
}

const previewSchemas = new WeakMap<
  VpkIndex,
  { text: string; schema: SchemaIndex; optionsByHero: Map<string, Map<string, AbilityEffectOption[]>> }
>()

function getOrBuildPreviewSchema(index: VpkIndex) {
  let current = previewSchemas.get(index)
  if (!current) {
    const text = readEntry(index, ITEMS_GAME_VPK_PATH)?.toString('utf8')
    if (!text) throw new Error('Dota item schema is missing.')
    const localizationText = readEntry(index, 'resource/localization/abilities_english.txt')?.toString('utf8')
    current = {
      text,
      schema: buildSchema(text, { localizationText }),
      optionsByHero: new Map()
    }
    previewSchemas.set(index, current)
  }
  return current
}

export function getHeroAbilityEffects(
  dota: string,
  heroTag: string,
  slots: Record<string, string>,
  styles: Record<string, { style?: number }>
): HeroAbilityEffects {
  const index = getOrLoadVpkIndex(path.join(dota, 'dota/pak01_dir.vpk'))
  const { schema, text, optionsByHero } = getOrBuildPreviewSchema(index)
  const hero = ownerFor(schema, heroTag)
  if (!hero) return { abilities: [] }
  const abilitySlots = getHeroAbilitySlots(index, hero)
  const abilityIds = abilitySlots.map(({ id }) => id)
  if (!abilityIds.length) return { abilities: [] }

  let optionsByAbility = optionsByHero.get(hero)
  if (!optionsByAbility) {
    optionsByAbility = collectAbilityEffectOptions(text, schema, hero, abilityIds)
    optionsByHero.set(hero, optionsByAbility)
  }

  const picks: Record<string, string> = {}
  const customizations: Record<string, { style: number }> = {}
  const displayNames = new Map<string, string>()
  for (const [slot, name] of Object.entries(slots)) {
    const id = resolveModId(heroTag, slot, name)
    const item = id && schema.items.get(String(id))
    if (!item) continue
    picks[slot] = item.name
    displayNames.set(item.id, name)
    customizations[slot] = { style: resolveCosmeticStyle(name, styles[slot]?.style) }
  }

  const manifest = loadManifest()
  const plan = buildPlan(schema, { [heroTag]: picks }, { [heroTag]: customizations }, { personaSlotsOnlyIds: manifest.personaSlotsOnlyIds })
  const equippedByAbility =
    Object.keys(picks).length > 0
      ? collectEquippedEffects(schema, text, hero, abilityIds, plan, optionsByAbility, displayNames)
      : new Map<string, EquippedEffectWithPriority>()

  // Every hero ability slot is returned, including abilities no cosmetic overrides, so the
  // bar mirrors the ability-icon bar and never hides a skill just because no option matches.
  const abilities: AbilityEffectPreview[] = abilitySlots.map(({ id, slot }) => {
    const options = optionsByAbility.get(id) ?? []
    const equipped = equippedByAbility.get(id)
    return {
      id,
      slot,
      name: abilityDisplayName(schema, hero, id),
      options,
      equipped: equipped
        ? {
            value: equipped.value,
            itemId: equipped.itemId,
            name: equipped.name,
            image: equipped.image
          }
        : undefined
    }
  })
  return { abilities }
}
