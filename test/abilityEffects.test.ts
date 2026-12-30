import assert from 'node:assert/strict'
import test from 'node:test'
import {
  abilityEffectLabel,
  countAbilityEffectOverrides,
  encodeAbilityEffectValue,
  filterVisibleAbilityEffects,
  matchAbilitiesForParticle,
  parseAbilityEffectValue,
  type AbilityEffectPreview
} from '../src/shared/armory/abilityEffects'
import {
  collectAbilityEffectOptions,
  readParticleModifiers,
  selectParticleRedirects
} from '../src/main/services/assets/abilityEffectResolver'
import type { VpkEntry, VpkIndex } from '../src/main/services/dota/vpkService'
import type { VpkPackEntry } from '../src/main/services/dota/vpkService'
import { buildSchema } from '../src/main/services/modifier/schema'
import { readItemsSection } from '../src/main/services/modifier/itemBlocks'
import { getNode, getString, parseVdf } from '../src/main/services/modifier/vdf'
import { applyAbilityEffectOverrides } from '../src/main/services/pipeline/passes/applyUserAbilityEffects'
import { computeLoadoutSignature } from '../src/renderer/state/slices/loadoutSignature'
import { isHeroPresetActive } from '../src/renderer/features/presets/state/readSavedPresets'
import { formatLoadoutBadge } from '../src/renderer/features/armory/state/loadoutSlots'
import i18n from '../src/renderer/i18n'
import { createTestStore } from './helpers/loadoutStoreFixture'

const resource = (data: Buffer | string): VpkEntry => ({
  archive: 0x7fff,
  offset: 0,
  length: 0,
  preload: typeof data === 'string' ? Buffer.from(data, 'utf8') : data
})

function buildRerlResource(refs: string[]): Buffer {
  // Minimal Valve Resource v12 header (16B) + 1 block entry (12B) + RERL block.
  const rerlHeaderSize = 8
  const entryTableSize = refs.length * 16
  const stringBuffers = refs.map((ref) => Buffer.from(`${ref}\0`, 'utf8'))
  const stringsSize = stringBuffers.reduce((sum, b) => sum + b.length, 0)
  const rerlSize = rerlHeaderSize + entryTableSize + stringsSize
  const totalSize = 16 + 12 + rerlSize
  const buf = Buffer.alloc(totalSize)
  buf.writeUInt32LE(totalSize, 0)
  buf.writeUInt16LE(12, 4)
  buf.writeUInt16LE(1, 6)
  buf.writeUInt32LE(8, 8)
  buf.writeUInt32LE(1, 12)
  buf.write('RERL', 16, 'ascii')
  buf.writeUInt32LE(8, 20)
  buf.writeUInt32LE(rerlSize, 24)
  const rerlStart = 28
  buf.writeUInt32LE(rerlHeaderSize, rerlStart)
  buf.writeUInt32LE(refs.length, rerlStart + 4)
  let strCursor = rerlStart + rerlHeaderSize + entryTableSize
  for (let i = 0; i < refs.length; i++) {
    const entryPos = rerlStart + rerlHeaderSize + i * 16
    buf.writeUInt32LE(strCursor - (entryPos + 8), entryPos + 8)
    stringBuffers[i].copy(buf, strCursor)
    strCursor += stringBuffers[i].length
  }
  return buf
}

test('ability effect values encode, parse, count, and label donor styles', () => {
  assert.equal(encodeAbilityEffectValue('23697'), '23697')
  assert.equal(encodeAbilityEffectValue(23697, 0), '23697')
  assert.equal(encodeAbilityEffectValue('23697', 1), '23697:1')
  assert.deepEqual(parseAbilityEffectValue('23697:1'), { itemId: '23697', style: 1 })
  assert.deepEqual(parseAbilityEffectValue('23697'), { itemId: '23697', style: 0 })
  assert.equal(parseAbilityEffectValue('23697:-1'), null)
  assert.equal(parseAbilityEffectValue('foo'), null)
  assert.equal(parseAbilityEffectValue(''), null)

  assert.equal(countAbilityEffectOverrides({ a: { x: '1', y: '2' }, b: {} }), 2)
  assert.equal(countAbilityEffectOverrides({}), 0)
  assert.equal(abilityEffectLabel({ name: 'Bloodfeather Frock', styleName: 'Royal' }), 'Bloodfeather Frock · Royal')
  assert.equal(abilityEffectLabel({ name: 'Bloodfeather Frock' }), 'Bloodfeather Frock')
})

test('particle paths map to hero abilities despite abbreviated, lengthy, or slightly misspelled filenames', () => {
  const qop = ['queenofpain_shadow_strike', 'queenofpain_blink', 'queenofpain_scream_of_pain', 'queenofpain_sonic_wave']
  assert.deepEqual(matchAbilitiesForParticle('queenofpain', qop, 'particles/units/heroes/hero_queenofpain/queen_scream_of_pain.vpcf'), [
    'queenofpain_scream_of_pain'
  ])
  assert.deepEqual(matchAbilitiesForParticle('queenofpain', qop, 'particles/units/heroes/hero_queenofpain/queen_shadowstrike.vpcf'), [
    'queenofpain_shadow_strike'
  ])
  assert.deepEqual(matchAbilitiesForParticle('queenofpain', qop, 'particles/units/heroes/hero_queenofpain/queen_sonic_wave.vpcf'), [
    'queenofpain_sonic_wave'
  ])
  assert.deepEqual(
    matchAbilitiesForParticle(
      'axe',
      ['axe_berserkers_call', 'axe_culling_blade'],
      'particles/units/heroes/hero_axe/axe_beserkers_call.vpcf'
    ),
    ['axe_berserkers_call']
  )
  assert.deepEqual(matchAbilitiesForParticle('queenofpain', qop, 'particles/units/heroes/hero_queenofpain/queen_base_attack.vpcf'), [])
  assert.deepEqual(matchAbilitiesForParticle('queenofpain', qop, 'particles/units/heroes/hero_queenofpain/queen_blink.vtex'), [])
  // Abbreviated ability tokens act as prefixes (`heartstop` -> `heartstopper_aura`).
  const necro = ['necrolyte_death_pulse', 'necrolyte_ghost_shroud', 'necrolyte_heartstopper_aura']
  assert.deepEqual(
    matchAbilitiesForParticle('necrolyte', necro, 'particles/units/heroes/hero_necrolyte/necrolyte_heartstop_target_null.vpcf'),
    ['necrolyte_heartstopper_aura']
  )
  // Non-lexical stock particles use the cosmetic's single ability-icon hint (Ghost Shroud
  // redirects `necrolyte_spirit.vpcf`), but never for attack/loadout particles or ambiguous hints.
  const spiritAsset = 'particles/units/heroes/hero_necrolyte/necrolyte_spirit.vpcf'
  assert.deepEqual(matchAbilitiesForParticle('necrolyte', necro, spiritAsset), [])
  assert.deepEqual(matchAbilitiesForParticle('necrolyte', necro, spiritAsset, ['necrolyte_ghost_shroud']), ['necrolyte_ghost_shroud'])
  assert.deepEqual(
    matchAbilitiesForParticle('necrolyte', necro, 'particles/units/heroes/hero_necrolyte/necrolyte_base_attack.vpcf', [
      'necrolyte_ghost_shroud'
    ]),
    []
  )
  assert.deepEqual(matchAbilitiesForParticle('necrolyte', necro, spiritAsset, ['necrolyte_ghost_shroud', 'necrolyte_death_pulse']), [])
})

test('particle modifier extraction skips visual markers and criteria, and style redirects resolve per schema style', () => {
  const visuals = parseVdf(`"visuals" {
    "asset_modifier" { "type" "particle" "asset" "particles/a.vpcf" "modifier" "particles/a_base.vpcf" }
    "asset_modifier" { "type" "particle" "asset" "particles/a.vpcf" "modifier" "particles/a_style0.vpcf" "style" "0" }
    "asset_modifier" { "type" "particle" "asset" "particles/a.vpcf" "modifier" "particles/a_style1.vpcf" "style" "1" "minimum_priority" "1" }
    "asset_modifier" { "type" "particle" "asset" "particles/b.vpcf" "modifier" "particles/b.vpcf" }
    "asset_modifier" { "type" "particle" "asset" "particles/c.vpcf" "modifier" "particles/c2.vpcf" "replacement_type" "PARTICLE_REPLACE_NONE" }
    "asset_modifier" { "type" "particle" "asset" "particles/d.vpcf" "modifier" "particles/d2.vpcf" "criteria" "true" }
    "asset_modifier" { "type" "ability_icon" "asset" "particles/e.vpcf" "modifier" "particles/e2.vpcf" }
  }`).root
  const redirects = readParticleModifiers(visuals)
  assert.deepEqual(
    redirects.map(({ asset, donor, style, priority }) => ({ asset, donor, style, priority })),
    [
      { asset: 'particles/a.vpcf', donor: 'particles/a_base.vpcf', style: undefined, priority: 0 },
      { asset: 'particles/a.vpcf', donor: 'particles/a_style0.vpcf', style: 0, priority: 0 },
      { asset: 'particles/a.vpcf', donor: 'particles/a_style1.vpcf', style: 1, priority: -1 }
    ]
  )
  assert.deepEqual(
    selectParticleRedirects(redirects, 0).map(({ donor }) => donor),
    ['particles/a_style0.vpcf']
  )
  assert.deepEqual(
    selectParticleRedirects(redirects, 1).map(({ donor }) => donor),
    ['particles/a_style1.vpcf']
  )
  assert.deepEqual(
    selectParticleRedirects(redirects, 2).map(({ donor }) => donor),
    ['particles/a_base.vpcf']
  )
})

test('option collection collapses synthetic styles that resolve to the same redirects and labels distinct styles', () => {
  const blinkStock = 'particles/units/heroes/hero_queenofpain/queen_blink.vpcf'
  const blinkKnife = 'particles/econ/items/queen_of_pain/knife.vpcf'
  const blinkRoyal = 'particles/econ/items/queen_of_pain/royal.vpcf'
  const source = `"items_game" { "items" {
    "12930" { "name" "Eminence of Ristul" "prefab" "wearable" "item_slot" "shoulder" "rarity" "arcana"
      "used_by_heroes" { "npc_dota_hero_queenofpain" "1" }
      "visuals" {
        "styles" {
          "0" { "name" "#DOTA_Style_Queen_of_Pain_Arcana_Style0" "skin" "0" }
          "1" { "name" "#DOTA_Style_Queen_of_Pain_Arcana_Style1" "skin" "1" }
        }
        "asset_modifier" { "type" "particle" "asset" "${blinkStock}" "modifier" "${blinkKnife}" "style" "0" }
        "asset_modifier" { "type" "particle" "asset" "${blinkStock}" "modifier" "${blinkRoyal}" "style" "1" }
      } }
  } }`
  const schema = buildSchema(source)
  const optionsByAbility = collectAbilityEffectOptions(source, schema, 'queenofpain', ['queenofpain_blink'])
  const options = optionsByAbility.get('queenofpain_blink') ?? []
  assert.deepEqual(
    options.map(({ value, itemId, name, styleName }) => ({ value, itemId, name, styleName })),
    [
      { value: '12930', itemId: '12930', name: 'Eminence of Ristul', styleName: 'Knife' },
      { value: '12930:1', itemId: '12930', name: 'Eminence of Ristul', styleName: 'Royal Decree (Knife)' }
    ]
  )
  assert.equal(abilityEffectLabel(options[0]), 'Eminence of Ristul · Knife')
  assert.ok(options[0].image?.startsWith('skinforge-icon://econ/items/queenofpain/queenofpain_arcana/'))
})

function effectSource(donorId: string, donorName: string, donorModifier: string, extraVisuals = ''): string {
  return `"items_game" { "items" {
    "10" { "name" "Default Drow Head" "prefab" "default_item" "item_slot" "head"
      "used_by_heroes" { "npc_dota_hero_drow_ranger" "1" } "model_player" "models/drow_head.vmdl"
      "visuals" {
        "asset_modifier" { "type" "particle" "asset" "${waveAsset}" "modifier" "particles/units/heroes/hero_drow_ranger/old.vpcf" "style" "1" "minimum_priority" "1" "apply_when_equipped_in_ability_effects_slot" "head" }
      } }
    "11" { "name" "Default Drow Base" "prefab" "default_item" "item_slot" "hero_base"
      "used_by_heroes" { "npc_dota_hero_drow_ranger" "1" } }
    "12" { "name" "Default Drow Back" "prefab" "default_item" "item_slot" "back"
      "used_by_heroes" { "npc_dota_hero_drow_ranger" "1" } "model_player" "models/drow_back.vmdl" }
    "${donorId}" { "name" "${donorName}" "prefab" "wearable" "item_slot" "back"
      "used_by_heroes" { "npc_dota_hero_drow_ranger" "1" } "model_player" "models/drow_immortal.vmdl"
      "visuals" {
        "asset_modifier" { "type" "particle" "asset" "${waveAsset}" "modifier" "${waveDonorA}" "style" "0" "apply_when_equipped_in_ability_effects_slot" "back" }
        "asset_modifier" { "type" "particle" "asset" "${waveAsset}" "modifier" "${donorModifier}" "style" "1" "apply_when_equipped_in_ability_effects_slot" "back" }
        "asset_modifier" { "type" "particle" "asset" "${otherAsset}" "modifier" "${otherDonor}" }
        "asset_modifier" { "type" "particle" "asset" "particles/units/heroes/hero_drow_ranger/removed.vpcf" "modifier" "particles/econ/items/drow/removed.vpcf" "replacement_type" "PARTICLE_REPLACE_NONE" }
        "asset_modifier" { "type" "particle" "asset" "particles/units/heroes/hero_drow_ranger/criteria.vpcf" "modifier" "particles/econ/items/drow/criteria.vpcf" "criteria" "isbetween( style, 1, 2 )" }
        ${extraVisuals}
      } }
    "30" { "name" "Axe Item" "prefab" "wearable" "item_slot" "back"
      "used_by_heroes" { "npc_dota_hero_axe" "1" }
      "visuals" { "asset_modifier" { "type" "particle" "asset" "${waveAsset}" "modifier" "${waveDonorA}" } } }
  } }`
}

const waveAsset = 'particles/units/heroes/hero_drow_ranger/drow_wave.vpcf'
const waveDonorA = 'particles/econ/items/drow/drow_wave_a.vpcf'
const waveDonorB = 'particles/econ/items/drow/drow_wave_b.vpcf'
const otherAsset = 'particles/units/heroes/hero_drow_ranger/drow_other.vpcf'
const otherDonor = 'particles/econ/items/drow/drow_other.vpcf'

function stockIndex(extra: Array<[string, Buffer | string]>, includeWaveStock = true): VpkIndex {
  const entries = new Map<string, VpkEntry>()
  for (const [name, data] of extra) entries.set(name, resource(data))
  entries.set(
    'scripts/npc/heroes/npc_dota_hero_drow_ranger.txt',
    resource(
      `"DOTAHeroes" { "npc_dota_hero_drow_ranger" { "Ability1" "drow_ranger_frost_arrows" "Ability2" "drow_ranger_wave_of_silence" } }`
    )
  )
  if (includeWaveStock) entries.set(`${waveAsset}_c`, resource('stock-wave'))
  return { dir: '', entries }
}

test('ability effect overrides add or replace carrier redirects and stage the donor particle over stock bytes', () => {
  const source = effectSource('20', 'Drow Wave Immortal', waveDonorB)
  const schema = buildSchema(source)
  const stock = stockIndex([
    [`${waveDonorB}_c`, 'donor-b'],
    [`${waveDonorA}_c`, 'donor-a'],
    [`${otherDonor}_c`, 'other']
  ])
  const entries = new Map<string, VpkPackEntry>()
  const warnings: string[] = []

  const result = applyAbilityEffectOverrides(
    source,
    source,
    schema,
    stock,
    { 'drow ranger': { drow_ranger_wave_of_silence: '20:1', drow_ranger_frost_arrows: '20:1' } },
    entries,
    warnings
  )

  assert.deepEqual(result.targets.sort(), ['10', '12', '20'])
  assert.match(warnings.join('\n'), /frost_arrows/)
  assert.equal(readEntryFromStock(stock, `${waveAsset}_c`).toString(), 'stock-wave')
  assert.deepEqual(entries.get(`${waveAsset}_c`)?.source, Buffer.from('donor-b'))
  // The unmodeled default base block is not a usable carrier; an unrelated hero's item stays untouched.
  const originalBlocks = readItemsSection(source).blocks
  const resultBlocks = readItemsSection(result.content).blocks
  const axeSpan = originalBlocks.get('30')!
  const resultAxeSpan = resultBlocks.get('30')!
  const originalAxe = source.slice(axeSpan.start, axeSpan.end)
  const resultAxe = result.content.slice(resultAxeSpan.start, resultAxeSpan.end)
  assert.equal(resultAxe, originalAxe)

  function readItem(id: string) {
    const span = resultBlocks.get(id)
    assert.ok(span, `missing item ${id}`)
    return parseVdf(result.content.slice(span.start, span.end)).root
  }
  for (const id of ['10', '12', '20']) {
    const root = readItem(id)
    const visuals = getNode(root, 'visuals')
    const mods = (visuals ? readParticleModifiers(visuals) : []).filter(({ asset }) => asset === waveAsset)
    assert.ok(mods.length > 0, `item ${id} should redirect ${waveAsset}`)
    for (const mod of mods) {
      assert.equal(mod.donor, waveDonorB)
      assert.equal(getString(mod.node, 'style'), undefined)
      assert.equal(getString(mod.node, 'minimum_priority'), undefined)
      assert.equal(getString(mod.node, 'apply_when_equipped_in_ability_effects_slot'), undefined)
    }
  }
  // No-op for empty overrides and never touches the input text.
  const untouched = applyAbilityEffectOverrides(source, source, schema, stock, {}, new Map(), [])
  assert.equal(untouched.content, source)

  // The output remains a valid items_game document.
  readItemsSection(result.content)
})

function readEntryFromStock(stock: VpkIndex, name: string): Buffer {
  const entry = stock.entries.get(name)
  assert.ok(entry, `missing stock entry ${name}`)
  return entry.preload
}

test('ability effect overrides only use redirects matching the chosen donor style', () => {
  const source = effectSource('20', 'Drow Wave Immortal', waveDonorB)
  const schema = buildSchema(source)
  const stock = stockIndex([
    [`${waveDonorB}_c`, 'donor-b'],
    [`${waveDonorA}_c`, 'donor-a'],
    [`${otherDonor}_c`, 'other']
  ])
  const entries = new Map<string, VpkPackEntry>()
  const warnings: string[] = []
  const result = applyAbilityEffectOverrides(
    source,
    source,
    schema,
    stock,
    { drow_ranger: { drow_ranger_wave_of_silence: '20' } },
    entries,
    warnings
  )
  assert.deepEqual(warnings, [])
  assert.deepEqual(entries.get(`${waveAsset}_c`)?.source, Buffer.from('donor-a'))
  const blocks = readItemsSection(result.content).blocks
  const root = parseVdf(result.content.slice(blocks.get('12')!.start, blocks.get('12')!.end)).root
  const visuals = getNode(root, 'visuals')
  assert.equal(visuals ? readParticleModifiers(visuals)[0]?.donor : undefined, waveDonorA)
})

test('ability effect overrides warn and skip missing donor particles, missing stock paths, and cyclic wrappers', () => {
  const missingDonor = 'particles/econ/items/drow/missing_donor.vpcf'
  const missingSource = effectSource('20', 'Drow Wave Immortal', missingDonor)
  const missingSchema = buildSchema(missingSource)
  const missingStock = stockIndex([])
  const missingEntries = new Map<string, VpkPackEntry>()
  const missingWarnings: string[] = []
  const missingResult = applyAbilityEffectOverrides(
    missingSource,
    missingSource,
    missingSchema,
    missingStock,
    { drow_ranger: { drow_ranger_wave_of_silence: '20:1' } },
    missingEntries,
    missingWarnings
  )
  assert.deepEqual(missingResult.targets, [])
  assert.equal(missingResult.content, missingSource)
  assert.equal(missingEntries.has(`${waveAsset}_c`), false)
  assert.match(missingWarnings.join('\n'), /missing particle/i)

  const noStockSchema = buildSchema(missingSource)
  const noStock = stockIndex([[`${missingDonor}_c`, 'bytes']], false)
  const noStockEntries = new Map<string, VpkPackEntry>()
  const noStockWarnings: string[] = []
  const noStockResult = applyAbilityEffectOverrides(
    missingSource,
    missingSource,
    noStockSchema,
    noStock,
    { drow_ranger: { drow_ranger_wave_of_silence: '20:1' } },
    noStockEntries,
    noStockWarnings
  )
  assert.deepEqual(noStockResult.targets, [])
  assert.equal(noStockEntries.has(`${waveAsset}_c`), false)
  assert.match(noStockWarnings.join('\n'), /stock particle is missing/i)

  const cycleDonor = 'particles/econ/items/drow/cycle_wave.vpcf'
  const cycleSource = effectSource('20', 'Drow Wave Immortal', cycleDonor)
  const cycleSchema = buildSchema(cycleSource)
  const cycleStock = stockIndex([[`${cycleDonor}_c`, buildRerlResource([waveAsset])]])
  const cycleEntries = new Map<string, VpkPackEntry>()
  const cycleWarnings: string[] = []
  const cycleResult = applyAbilityEffectOverrides(
    cycleSource,
    cycleSource,
    cycleSchema,
    cycleStock,
    { drow_ranger: { drow_ranger_wave_of_silence: '20:1' } },
    cycleEntries,
    cycleWarnings
  )
  assert.deepEqual(cycleResult.targets, [])
  assert.equal(cycleResult.content, cycleSource)
  assert.equal(cycleEntries.has(`${waveAsset}_c`), false)
  assert.match(cycleWarnings.join('\n'), /references the stock particle/i)

  const invalidSchema = buildSchema(effectSource('20', 'Drow Wave Immortal', waveDonorB))
  const invalidEntries = new Map<string, VpkPackEntry>()
  const invalidWarnings: string[] = []
  const invalidResult = applyAbilityEffectOverrides(
    effectSource('20', 'Drow Wave Immortal', waveDonorB),
    effectSource('20', 'Drow Wave Immortal', waveDonorB),
    invalidSchema,
    stockIndex([[`${waveDonorB}_c`, 'donor-b']]),
    { drow_ranger: { not_an_ability: '20', drow_ranger_wave_of_silence: '99999' } },
    invalidEntries,
    invalidWarnings
  )
  assert.deepEqual(invalidResult.targets, [])
  assert.equal(invalidEntries.size, 0)
  assert.match(invalidWarnings.join('\n'), /not a known ability/)
  assert.match(invalidWarnings.join('\n'), /unavailable in this Dota 2 installation/)
})

const shroudStock = 'particles/units/heroes/hero_necrolyte/necrolyte_spirit.vpcf'
const shroudDonor = 'particles/econ/items/necrolyte/necro_ti9_immortal/necro_ti9_immortal_shroud.vpcf'
const attackStock = 'particles/units/heroes/hero_necrolyte/necrolyte_base_attack.vpcf'
const attackDonor = 'particles/econ/items/necrolyte/necronub/necrolyte_base_attack_ka.vpcf'
const heartStock = 'particles/units/heroes/hero_necrolyte/necrolyte_heartstop_target_null.vpcf'
const heartDonor = 'particles/econ/items/necrolyte/necro_2022_head_immortal/necro_head_immortal_target.vpcf'

function necroEffectSource(): string {
  return `"items_game" { "items" {
    "100" { "name" "Default Necro Base" "prefab" "default_item" "item_slot" "hero_base"
      "used_by_heroes" { "npc_dota_hero_necrolyte" "1" } "model_player" "models/necrolyte.vmdl" }
    "12932" { "name" "Sullen Rampart" "prefab" "wearable" "item_slot" "legs"
      "used_by_heroes" { "npc_dota_hero_necrolyte" "1" } "model_player" "models/necrolyte_legs.vmdl"
      "visuals" {
        "asset_modifier" { "type" "ability_icon" "asset" "necrolyte_ghost_shroud" "modifier" "necrolyte/ti9_immortal_legs/necrophos_ghost_shroud_immortal" }
        "asset_modifier" { "type" "particle" "asset" "${shroudStock}" "modifier" "${shroudDonor}" }
        "asset_modifier" { "type" "particle" "asset" "${attackStock}" "modifier" "${attackDonor}" }
      } }
    "23345" { "name" "Sullen Shrine" "prefab" "wearable" "item_slot" "head"
      "used_by_heroes" { "npc_dota_hero_necrolyte" "1" } "model_player" "models/necrolyte_head.vmdl"
      "visuals" {
        "asset_modifier" { "type" "ability_icon" "asset" "necrolyte_heartstopper_aura" "modifier" "necrolyte/necro_2022_immortal/necro_2022_immortal_heartstopper_aura" }
        "asset_modifier" { "type" "particle" "asset" "${heartStock}" "modifier" "${heartDonor}" }
      } }
  } }`
}

function necroStockIndex(extra: Array<[string, Buffer | string]>, includeShroudStock = true): VpkIndex {
  const entries = new Map<string, VpkEntry>()
  for (const [name, data] of extra) entries.set(name, resource(data))
  entries.set(
    'scripts/npc/heroes/npc_dota_hero_necrolyte.txt',
    resource(
      `"DOTAHeroes" { "npc_dota_hero_necrolyte" { "Ability1" "necrolyte_death_pulse" "Ability2" "necrolyte_ghost_shroud" "Ability3" "necrolyte_heartstopper_aura" "Ability6" "necrolyte_reapers_scythe" } }`
    )
  )
  if (includeShroudStock) {
    entries.set(`${shroudStock}_c`, resource('stock-shroud'))
    entries.set(`${heartStock}_c`, resource('stock-heart'))
  }
  return { dir: '', entries }
}

test('ability icon hints attribute non-lexical particles without leaking attack visuals and compile through the pass', () => {
  const source = necroEffectSource()
  const schema = buildSchema(source)
  const abilityIds = ['necrolyte_death_pulse', 'necrolyte_ghost_shroud', 'necrolyte_heartstopper_aura', 'necrolyte_reapers_scythe']
  const optionsByAbility = collectAbilityEffectOptions(source, schema, 'necrolyte', abilityIds)
  assert.deepEqual(
    optionsByAbility.get('necrolyte_ghost_shroud')?.map(({ itemId }) => itemId),
    ['12932']
  )
  assert.deepEqual(
    optionsByAbility.get('necrolyte_heartstopper_aura')?.map(({ itemId }) => itemId),
    ['23345']
  )
  assert.equal(optionsByAbility.get('necrolyte_death_pulse'), undefined)
  assert.equal(optionsByAbility.get('necrolyte_reapers_scythe'), undefined)

  const stock = necroStockIndex([
    [`${shroudDonor}_c`, 'shroud-donor'],
    [`${heartDonor}_c`, 'heart-donor']
  ])
  const entries = new Map<string, VpkPackEntry>()
  const warnings: string[] = []
  const result = applyAbilityEffectOverrides(
    source,
    source,
    schema,
    stock,
    {
      necrolyte: {
        necrolyte_ghost_shroud: '12932',
        necrolyte_heartstopper_aura: '23345'
      }
    },
    entries,
    warnings
  )
  assert.deepEqual(warnings, [])
  assert.deepEqual(result.targets.sort(), ['100', '12932', '23345'])
  assert.equal(entries.get(`${shroudStock}_c`)?.source.toString(), 'shroud-donor')
  assert.equal(entries.has(`${attackStock}_c`), false)
  assert.equal(entries.get(`${heartStock}_c`)?.source.toString(), 'heart-donor')

  const blocks = readItemsSection(result.content).blocks
  const rampRoot = parseVdf(result.content.slice(blocks.get('12932')!.start, blocks.get('12932')!.end)).root
  const rampVisuals = getNode(rampRoot, 'visuals')
  const rampRedirects = rampVisuals ? readParticleModifiers(rampVisuals) : []
  const attackRedirect = rampRedirects.find(({ asset }) => asset === attackStock)
  assert.equal(attackRedirect?.donor, attackDonor)
  assert.ok(
    rampVisuals ? readParticleModifiers(rampVisuals).some(({ asset, donor }) => asset === shroudStock && donor === shroudDonor) : false
  )
  const defaultBlock = result.content.slice(blocks.get('100')!.start, blocks.get('100')!.end)
  const defaultVisuals = getNode(parseVdf(defaultBlock).root, 'visuals')
  assert.deepEqual(
    defaultVisuals
      ? readParticleModifiers(defaultVisuals)
          .map(({ asset }) => asset)
          .sort()
      : [],
    [heartStock, shroudStock]
  )
  readItemsSection(result.content)
})

test('filterVisibleAbilityEffects hides empty abilities while keeping options, equipped effects, or overrides', () => {
  const option = { value: '1', itemId: '1', name: 'Donor' }
  const abilities: AbilityEffectPreview[] = [
    { id: 'hero_empty', name: 'Empty', slot: 0, options: [] },
    {
      id: 'hero_option',
      name: 'Option',
      slot: 1,
      options: [option]
    },
    {
      id: 'hero_equipped',
      name: 'Equipped',
      slot: 2,
      options: [],
      equipped: { name: 'Loadout donor' }
    },
    {
      id: 'hero_override',
      name: 'Override',
      slot: 3,
      options: []
    }
  ]

  assert.deepEqual(
    filterVisibleAbilityEffects(abilities).map((entry) => entry.id),
    ['hero_option', 'hero_equipped']
  )
  assert.deepEqual(
    filterVisibleAbilityEffects(abilities, { hero_override: '5:1' }).map((entry) => entry.id),
    ['hero_option', 'hero_equipped', 'hero_override']
  )
  assert.deepEqual(filterVisibleAbilityEffects([abilities[0]]), [])
})

test('hero list badge counts ability effects alongside equipped slots and icon overrides', async (t) => {
  const previousLanguage = i18n.language
  await i18n.changeLanguage('en')
  t.after(() => i18n.changeLanguage(previousLanguage))
  assert.deepEqual(formatLoadoutBadge({ slotCount: 0, iconCount: 0, effectCount: 0 }), {
    hasMods: false,
    badgeLabel: '',
    badgeTitle: ''
  })
  assert.deepEqual(formatLoadoutBadge({ slotCount: 2, iconCount: 0, effectCount: 0 }), {
    hasMods: true,
    badgeLabel: '2 slots',
    badgeTitle: '2 slots'
  })
  assert.deepEqual(formatLoadoutBadge({ slotCount: 0, iconCount: 0, effectCount: 1 }), {
    hasMods: true,
    badgeLabel: '1 effect',
    badgeTitle: '1 ability effect'
  })
  assert.deepEqual(formatLoadoutBadge({ slotCount: 1, iconCount: 1, effectCount: 2 }), {
    hasMods: true,
    badgeLabel: '1s · 1i · 2e',
    badgeTitle: '1 slot, 1 ability icon, 2 ability effects'
  })
})

test('ability effect overrides persist, change the loadout signature, and round-trip global and hero presets', (t) => {
  const values = new Map<string, string>()
  const reopen = createTestStore(t, values)
  const state = reopen()
  const hero = 'drow ranger'
  const ability = 'drow_ranger_wave_of_silence'
  const value = '23697:1'

  state().setAbilityEffect(hero, ability, value)
  assert.equal(reopen()().heroAbilityEffects[hero]?.[ability], value)
  assert.deepEqual(JSON.parse(values.get('skinforge_ability_effects') ?? '{}'), { [hero]: { [ability]: value } })

  state().setHeroSlot(hero, 'back', 'Tyrian Silent Wake')
  assert.equal(reopen()().heroAbilityEffects[hero]?.[ability], value)

  const baseSig = computeLoadoutSignature({}, {}, {}, {})
  const effectSig = computeLoadoutSignature({}, {}, {}, {}, { [hero]: { [ability]: value } })
  assert.notEqual(baseSig, effectSig)

  state().addPreset('Effect Snapshot')
  state().setAbilityEffect(hero, ability)
  assert.deepEqual(reopen()().heroAbilityEffects, {})
  state().applyPreset(state().presets[0])
  assert.equal(reopen()().heroAbilityEffects[hero]?.[ability], value)

  state().addHeroPreset(hero, 'Wave Royal')
  const heroPreset = state().heroPresets[hero][0]
  assert.equal(heroPreset.abilityEffects?.[ability], value)
  state().setAbilityEffect(hero, ability)
  state().applyHeroPreset(hero, heroPreset)
  assert.equal(reopen()().heroAbilityEffects[hero]?.[ability], value)
  assert.equal(
    isHeroPresetActive(heroPreset, 'default', state().heroSlots[hero] || {}, undefined, undefined, state().heroAbilityEffects[hero]),
    true
  )
  assert.equal(
    isHeroPresetActive(heroPreset, 'default', state().heroSlots[hero] || {}, undefined, undefined, { [ability]: '12322' }),
    false
  )

  state().resetHeroAbilityEffects(hero)
  assert.deepEqual(reopen()().heroAbilityEffects, {})
  state().setAbilityEffect(hero, ability, value)
  state().resetAllHeroSlots(hero)
  assert.deepEqual(reopen()().heroAbilityEffects, {})
})
