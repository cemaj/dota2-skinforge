/**
 * Ability-effect overrides: pick a cosmetic's visual/particle effect for one ability,
 * independently of which cosmetic models are equipped.
 *
 * Pure shared contracts and matching helpers (no Electron, fs, Node or DOM APIs) so both the
 * main-process resolver/pipeline and the renderer store can use the same shape.
 */

export type AbilityEffectOverrides = Record<string, string>
export type HeroAbilityEffectOverrides = Record<string, AbilityEffectOverrides>

export function countAbilityEffectOverrides(overrides: HeroAbilityEffectOverrides | undefined): number {
  if (!overrides) return 0
  let total = 0
  for (const choices of Object.values(overrides)) {
    if (choices) total += Object.keys(choices).length
  }
  return total
}

/**
 * Encode a donor cosmetic (`itemId`, optional schema style index) into the string stored in
 * `localStorage`/presets. Style 0 is omitted so plain donor ids stay readable.
 */
export function encodeAbilityEffectValue(itemId: string | number, style = 0): string {
  const id = String(itemId).trim()
  return style > 0 ? `${id}:${style}` : id
}

export function parseAbilityEffectValue(value: string): { itemId: string; style: number } | null {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  if (!/^\d+(?::\d+)?$/.test(trimmed)) return null
  const [id, rawStyle] = trimmed.split(':')
  const style = rawStyle === undefined ? 0 : Number.parseInt(rawStyle, 10)
  if (!Number.isInteger(style) || style < 0) return null
  return { itemId: id, style }
}

export interface AbilityEffectOption {
  /** Encoded override value (`itemId` or `itemId:style`). */
  value: string
  itemId: string
  name: string
  /** Style label when the donor has multiple visual styles. */
  styleName?: string
  slot?: string
  rarity?: string
  /** `skinforge-icon://...` URL for the donor item/style art, when available. */
  image?: string
}

export interface EquippedAbilityEffect {
  /** Matching option value, when the equipped cosmetic is also a selectable option. */
  value?: string
  itemId?: string
  name: string
  image?: string
}

export function abilityEffectLabel(option: { name: string; styleName?: string }): string {
  return option.styleName ? `${option.name} · ${option.styleName}` : option.name
}

export interface AbilityEffectPreview {
  id: string
  name: string
  slot: number
  options: AbilityEffectOption[]
  equipped?: EquippedAbilityEffect
}

export interface HeroAbilityEffects {
  abilities: AbilityEffectPreview[]
}

/**
 * Keep only abilities that have something to show or act on: donor options, an equipped
 * loadout effect, or a saved override. Abilities no cosmetic targets are hidden from the bar.
 */
export function filterVisibleAbilityEffects(
  abilities: readonly AbilityEffectPreview[],
  overrides?: AbilityEffectOverrides
): AbilityEffectPreview[] {
  return abilities.filter((entry) => entry.options.length > 0 || Boolean(entry.equipped) || Boolean(overrides?.[entry.id]))
}

// ---------------------------------------------------------------------------
// Particle path -> ability matching
//
// Dota does not ship ability-definition files in the VPK, so the link between a hero's
// stock particle path (the `asset` of a `type: "particle"` redirect) and the ability that
// spawns it has to be inferred from names. Ability ids are `<hero>_<words>`, while particle
// filenames abbreviate or extend those words, so matching is done on the file basename with
// token containment, fuzzy token resolution, and a guarded unique-token fallback.
// ---------------------------------------------------------------------------

const STOP_WORDS = new Set(['a', 'an', 'and', 'of', 'the', 'to', 'in', 'on', 'for', 'with', 'from', 'by'])
const GENERIC_TOKENS = new Set([
  'spell',
  'spells',
  'hero',
  'owner',
  'projectile',
  'cast',
  'impact',
  'hit',
  'buff',
  'debuff',
  'target',
  'tgt',
  'start',
  'end',
  'alt',
  'v2',
  'v3',
  'ambient',
  'loadout',
  'base',
  'attack'
])

function tokenize(value: string, dropGeneric = true): string[] {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter((token) => token && !STOP_WORDS.has(token) && !(dropGeneric && GENERIC_TOKENS.has(token)))
}

function compactTokens(tokens: readonly string[]): string {
  return tokens.join('')
}

function editDistanceAtMostOne(a: string, b: string): boolean {
  if (a === b) return true
  if (Math.abs(a.length - b.length) > 1) return false
  let i = 0
  let j = 0
  let edits = 0
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      i++
      j++
      continue
    }
    if (++edits > 1) return false
    if (a.length > b.length) i++
    else if (b.length > a.length) j++
    else {
      i++
      j++
    }
  }
  return true
}

function tokenMatch(a: string, b: string): boolean {
  if (a === b) return true
  const singularA = a.replace(/s$/, '')
  const singularB = b.replace(/s$/, '')
  if (singularA.length >= 4 && singularA === singularB) return true
  if (a.length >= 6 && b.length >= 6 && editDistanceAtMostOne(a, b)) return true
  // Abbreviated ability words look like prefixes: `heartstop_target` belongs to
  // `heartstopper_aura`, `wraith_king_reincarnate` to `skeleton_king_reincarnation`.
  const shorter = a.length <= b.length ? a : b
  const longer = shorter === a ? b : a
  if (shorter.length >= 6 && longer.length - shorter.length <= 4 && longer.startsWith(shorter)) return true
  return false
}

function longestCommonSubstring(a: string, b: string): number {
  let best = 0
  const row = new Array<number>(b.length + 1).fill(0)
  for (let i = 1; i <= a.length; i++) {
    for (let j = b.length; j >= 1; j--) {
      row[j] = a[i - 1] === b[j - 1] ? row[j - 1] + 1 : 0
      if (row[j] > best) best = row[j]
    }
  }
  return best
}

// Stock particle paths that can carry an ability's effect (as opposed to item, message,
// attack, loadout or ambient visuals that share the hero's particle folder).
const ABILITY_PARTICLE_PATH = /^particles\/(?:units\/heroes\/|status_fx\/|ability_modifier_placeholder\/)/
const NON_ABILITY_PARTICLE_STEM = /(?:^|_)(?:base_attack|attack|loadout|ambient|death|respawn|spawn|idle|run|crit|deny|glow|model)(?:_|$)/

function matchByAbilityHints(
  abilityIds: readonly string[],
  normalizedAsset: string,
  abilityHints: readonly string[] | undefined
): string[] {
  if (!abilityHints?.length || !ABILITY_PARTICLE_PATH.test(normalizedAsset)) return []
  const filename = normalizedAsset.split('/').pop() ?? ''
  if (!filename.endsWith('.vpcf')) return []
  const stem = filename.slice(0, -'.vpcf'.length)
  if (NON_ABILITY_PARTICLE_STEM.test(stem)) return []
  const canonical = new Map(abilityIds.map((id) => [id.toLowerCase(), id]))
  const unique = [...new Set(abilityHints.map((hint) => hint.toLowerCase()))].filter((hint) => canonical.has(hint))
  // Several icon modifiers (ability-icon sets) cannot tell which ability a non-lexical
  // particle belongs to, so only a single unambiguous hint is trusted.
  return unique.length === 1 ? [canonical.get(unique[0])!] : []
}

/**
 * Return the hero ability ids whose stock particle `asset` path belongs to that ability.
 * The caller can pass `asset` with directory components; only the filename is matched so
 * item folder names (e.g. `shadow_fiend`) cannot create false positives.
 *
 * Some abilities reuse unrelated particle names (`necrolyte_spirit` is Ghost Shroud).
 * `abilityHints` carries the ability ids declared by the same cosmetic's `ability_icon`
 * modifiers so a single unambiguous hint can attribute such a stock hero particle.
 */
export function matchAbilitiesForParticle(
  hero: string,
  abilityIds: readonly string[],
  asset: string,
  abilityHints?: readonly string[]
): string[] {
  const normalized = asset.toLowerCase().replace(/\\/g, '/')
  const filename = normalized.split('/').pop() ?? ''
  if (!filename.endsWith('.vpcf')) return []
  const stem = filename.slice(0, -'.vpcf'.length)
  const heroTokens = new Set([hero.toLowerCase(), ...tokenize(hero, false)])
  const fTokens = tokenize(stem).filter((token) => !heroTokens.has(token) && !token.startsWith('hero'))
  if (!fTokens.length) return matchByAbilityHints(abilityIds, normalized, abilityHints)
  const fCompact = compactTokens(fTokens)
  if (!fCompact) return matchByAbilityHints(abilityIds, normalized, abilityHints)

  const heroPrefix = `${hero.toLowerCase()}_`
  const infos = abilityIds.map((id) => {
    const lower = id.toLowerCase()
    const raw = lower.startsWith(heroPrefix) ? lower.slice(heroPrefix.length) : lower
    const suffix = raw.replace(/\d+$/, '')
    const sTokens = tokenize(suffix)
    return { id, sTokens, sCompact: compactTokens(sTokens) }
  })
  const tokenOwners = new Map<string, Set<string>>()
  for (const info of infos) {
    for (const token of info.sTokens) {
      let owners = tokenOwners.get(token)
      if (!owners) tokenOwners.set(token, (owners = new Set()))
      owners.add(info.id)
    }
  }

  const scores: Array<{ id: string; score: number }> = []
  for (const { id, sTokens, sCompact } of infos) {
    if (!sTokenLengthValid(sTokens, sCompact)) continue
    let score = 0
    if (fCompact.includes(sCompact)) {
      score = 100 + sCompact.length
    } else {
      const matchedTokens = sTokens.filter((st) => fTokens.some((ft) => tokenMatch(ft, st)))
      if (matchedTokens.length === sTokens.length) {
        score = 80 + sCompact.length
      } else {
        const lcs = longestCommonSubstring(fCompact, sCompact)
        // Accept a one-character spelling drift (e.g. `axe_beserkers_call`), not a partial prefix.
        if (sCompact.length >= 5 && lcs >= sCompact.length - 1) {
          score = 60 + lcs
        } else if (matchedTokens.length && /\/heroes\/|\/status_fx\//.test(normalized)) {
          // Partial match only counts on hero-scoped stock effects and when every matched token
          // uniquely identifies one ability (`silencer_curse` -> curse_of_the_silent).
          const unique = matchedTokens.filter(
            (token) => token.length >= 4 && (tokenOwners.get(token)?.size ?? 0) === 1 && !GENERIC_TOKENS.has(token)
          )
          const totalLength = unique.reduce((sum, token) => sum + token.length, 0)
          if (unique.length && totalLength >= 4) score = 30 + totalLength * 2
        }
      }
    }
    if (score > 0) scores.push({ id, score })
  }
  if (!scores.length) return matchByAbilityHints(abilityIds, normalized, abilityHints)
  const max = Math.max(...scores.map(({ score }) => score))
  return scores.filter(({ score }) => score >= max - 5).map(({ id }) => id)
}

function sTokenLengthValid(sTokens: readonly string[], sCompact: string): boolean {
  return sTokens.length > 0 && sCompact.length >= 3
}
