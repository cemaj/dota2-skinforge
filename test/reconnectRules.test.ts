import assert from 'node:assert/strict'
import { test } from 'node:test'
import { buildSchema } from '../src/main/services/modifier/schema'
import { retargetAttachedParticlesToParent } from '../src/main/services/modifier/retargetAttachedParticles'
import { getNode, parseVdf } from '../src/main/services/modifier/vdf'
import { assetModifiers } from '../src/main/services/modifier/visuals'
import { applyMergedWearable } from '../src/main/services/pipeline/passes/applyMergedWearable'
import { buildHostCandidates } from '../src/main/services/pipeline/passes/mergeReconnectWearables'
import { findReconnectRule, type ReconnectRule } from '../src/shared/armory/reconnectRules'

test('findReconnectRule normalizes hero aliases and returns matching slot override', () => {
  const rules: ReconnectRule[] = [
    {
      hero: 'witch doctor',
      slot: 'back',
      preferredHosts: ['weapon', 'body'],
      preserveGuestVisuals: true,
      recommendedSlot: 'weapon'
    }
  ]
  const match = findReconnectRule(rules, 'witch_doctor', 'back')
  assert.ok(match)
  assert.deepEqual(match.preferredHosts, ['weapon', 'body'])
  assert.equal(match.preserveGuestVisuals, true)
  assert.equal(match.recommendedSlot, 'weapon')
  assert.equal(findReconnectRule(rules, 'witch_doctor', 'head'), undefined)
  assert.equal(findReconnectRule([], 'witch_doctor', 'back'), undefined)
})

test('buildHostCandidates orders preferred hosts, equipped slots, remaining stock slots, and hero body without duplicates', () => {
  const vdf = [
    '"items_game"',
    '{',
    '\t"items"',
    '\t{',
    '\t\t"100" { "name" "Earthshaker\'s Head" "prefab" "default_item" "item_slot" "head" "used_by_heroes" { "npc_dota_hero_earthshaker" "1" } }',
    '\t\t"101" { "name" "Earthshaker\'s Weapon" "prefab" "default_item" "item_slot" "weapon" "model_player" "models/heroes/earthshaker/totem.vmdl" "used_by_heroes" { "npc_dota_hero_earthshaker" "1" } }',
    '\t\t"102" { "name" "Earthshaker\'s Belt" "prefab" "default_item" "item_slot" "belt" "model_player" "models/heroes/earthshaker/belt.vmdl" "used_by_heroes" { "npc_dota_hero_earthshaker" "1" } }',
    '\t\t"103" { "name" "Earthshaker\'s Arms" "prefab" "default_item" "item_slot" "arms" "model_player" "models/heroes/earthshaker/arms.vmdl" "used_by_heroes" { "npc_dota_hero_earthshaker" "1" } }',
    '\t}',
    '}'
  ].join('\n')
  const schema = buildSchema(vdf)
  const applied = [
    {
      hero: 'earthshaker',
      slot: 'weapon',
      itemName: 'Custom Totem',
      targetId: '101',
      reason: 'model-swap' as const,
      style: 0
    }
  ]

  // Without override: equipped slot (weapon) -> remaining stock slots sorted (arms, belt) -> body
  const auto = buildHostCandidates('earthshaker', 'head', schema, applied)
  assert.deepEqual(auto, [
    { kind: 'slot', hostSlot: 'weapon' },
    { kind: 'slot', hostSlot: 'arms' },
    { kind: 'slot', hostSlot: 'belt' },
    { kind: 'body', hostModel: 'models/heroes/earthshaker/earthshaker.vmdl' }
  ])

  // With override: preferredHosts (belt, body) -> equipped (weapon) -> remaining stock (arms)
  const withOverride = buildHostCandidates('earthshaker', 'head', schema, applied, {
    hero: 'earthshaker',
    slot: 'head',
    preferredHosts: ['belt', 'body']
  })
  assert.deepEqual(withOverride, [
    { kind: 'slot', hostSlot: 'belt' },
    { kind: 'body', hostModel: 'models/heroes/earthshaker/earthshaker.vmdl' },
    { kind: 'slot', hostSlot: 'weapon' },
    { kind: 'slot', hostSlot: 'arms' }
  ])
})

test('retargetAttachedParticlesToParent rewrites matching self-attached entries to parent without touching others', () => {
  const schema = [
    '"items_game"',
    '{',
    '\t"items"',
    '\t{',
    '\t\t"576"',
    '\t\t{',
    '\t\t\t"name"\t\t"Morphling\'s Arms"',
    '\t\t}',
    '\t}',
    '\t"attribute_controlled_attached_particles"',
    '\t{',
    '\t\t"236"',
    '\t\t{',
    '\t\t\t"system"\t\t"particles/econ/items/morphling/morphling_ethereal/morphling_ethereal_ambient.vpcf"',
    '\t\t\t"attach_type"\t\t"customorigin"',
    '\t\t\t"attach_entity"\t\t"self"',
    '\t\t\t"control_points"',
    '\t\t\t{',
    '\t\t\t\t"0"',
    '\t\t\t\t{',
    '\t\t\t\t\t"control_point_index"\t\t"0"',
    '\t\t\t\t\t"attach_type"\t\t"point_follow"',
    '\t\t\t\t\t"attachment"\t\t"attach_blade_r"',
    '\t\t\t\t}',
    '\t\t\t}',
    '\t\t}',
    '\t\t"661"',
    '\t\t{',
    '\t\t\t"system"\t\t"particles/econ/items/morphling/morphling_crown_of_tears/morphling_crown_ambient.vpcf"',
    '\t\t\t"attach_type"\t\t"customorigin"',
    '\t\t\t"attach_entity"\t\t"self"',
    '\t\t}',
    '\t}',
    '}'
  ].join('\n')

  const result = retargetAttachedParticlesToParent(
    schema,
    new Set(['particles/econ/items/morphling/morphling_ethereal/morphling_ethereal_ambient.vpcf'])
  )
  assert.equal(result.updated, 1)
  assert.deepEqual([...result.retargeted], ['particles/econ/items/morphling/morphling_ethereal/morphling_ethereal_ambient.vpcf'])
  assert.match(result.text, /"236"\s*\{[^}]*"attach_entity"\s+"parent"/s)
  assert.match(result.text, /"661"\s*\{[^}]*"attach_entity"\s+"self"/s)
})

test('buildHostCandidates never selects persona default slots for non-persona empty slots (e.g. Morphling)', () => {
  const vdf = [
    '"items_game"',
    '{',
    '\t"items"',
    '\t{',
    '\t\t"573" { "name" "Morphling\'s Head" "prefab" "default_item" "item_slot" "head" "used_by_heroes" { "npc_dota_hero_morphling" "1" } }',
    '\t\t"860" { "name" "Morphling\'s Persona" "prefab" "default_item" "item_slot" "persona_selector" "used_by_heroes" { "npc_dota_hero_morphling" "1" } }',
    '\t\t"870" { "name" "Automaton Morphling\'s Neck" "prefab" "default_item" "item_slot" "neck_persona_1" "model_player" "models/items/morphling/morphling_automaton/morphling_automaton_back.vmdl" "used_by_heroes" { "npc_dota_hero_morphling" "1" } }',
    '\t}',
    '}'
  ].join('\n')
  const schema = buildSchema(vdf)

  // Base hero empty slot must skip neck_persona_1 and fall back directly to hero body.
  assert.deepEqual(buildHostCandidates('morphling', 'head', schema, []), [
    { kind: 'body', hostModel: 'models/heroes/morphling/morphling.vmdl' }
  ])
})

test('findReconnectRule prefers item-specific skipMerge rules over slot-wide rules', () => {
  const rules: ReconnectRule[] = [
    { hero: 'morphling', slot: 'head', preferredHosts: ['body'] },
    { hero: 'morphling', slot: 'head', itemIds: ['33035'], skipMerge: true }
  ]
  assert.equal(findReconnectRule(rules, 'morphling', 'head', '33035')?.skipMerge, true)
  assert.equal(findReconnectRule(rules, 'morphling', 'head', '19164')?.skipMerge, undefined)
  assert.deepEqual(findReconnectRule(rules, 'morphling', 'head', '19164')?.preferredHosts, ['body'])
})

test('applyMergedWearable drops consumed host refit modifier while moving guest particles onto host', () => {
  const hostText = [
    '{',
    '\t"name"\t\t"Phantom Lancer\'s Head"',
    '\t"model_player"\t\t"models/heroes/phantom_lancer/phantom_lancer_head.vmdl"',
    '}'
  ].join('\n')
  const guestText = [
    '{',
    '\t"name"\t\t"Phantom Lancer\'s Hat"',
    '\t"model_player"\t\t"models/items/phantom_lancer/anubis_phantom_lancer_head/anubis_phantom_lancer_head.vmdl"',
    '\t"visuals"',
    '\t{',
    '\t\t"skip_model_combine"\t\t"1"',
    '\t\t"asset_modifier"',
    '\t\t{',
    '\t\t\t"type"\t\t"model"',
    '\t\t\t"asset"\t\t"models/heroes/phantom_lancer/phantom_lancer_head.vmdl"',
    '\t\t\t"modifier"\t\t"models/items/phantom_lancer/anubis_phantom_lancer_head/anubis_phantom_lancer_head_refit.vmdl"',
    '\t\t}',
    '\t\t"asset_modifier"',
    '\t\t{',
    '\t\t\t"type"\t\t"particle_create"',
    '\t\t\t"modifier"\t\t"particles/econ/items/phantom_lancer/phantom_lancer_anubis/pl_anubis_head_ambient.vpcf"',
    '\t\t}',
    '\t}',
    '}'
  ].join('\n')

  const host = parseVdf(hostText).root
  const guest = parseVdf(guestText).root
  const guestVisuals = getNode(guest, 'visuals')
  const guestModifiers = assetModifiers(guestVisuals)
  const refitMod = guestModifiers[0]

  const changes = applyMergedWearable({
    content: guestText,
    pick: {
      hero: 'phantom_lancer',
      slot: 'head',
      itemName: 'Scales of the Shadow Walker - Head',
      targetId: '637',
      reason: 'requested',
      style: 0
    },
    host,
    hostId: '127',
    guest,
    guestVisuals,
    guestModifiers,
    guestAdditions: [],
    stockModifiers: [],
    guestSkins: new Set(),
    hasNonZeroSkin: false,
    preserveVisuals: false,
    bodyMergedParticles: [],
    consumedRefitModifier: refitMod
  })

  const updatedHost = changes.get('127') ?? ''
  const updatedGuest = changes.get('637') ?? ''
  assert.match(updatedHost, /pl_anubis_head_ambient\.vpcf/)
  assert.match(updatedHost, /"skip_model_combine"\s+"1"/)
  assert.doesNotMatch(updatedGuest, /anubis_phantom_lancer_head_refit\.vmdl/)
  assert.doesNotMatch(updatedGuest, /pl_anubis_head_ambient\.vpcf/)
  assert.doesNotMatch(updatedGuest, /"model_player"/)
})
