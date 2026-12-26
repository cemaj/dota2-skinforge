import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  getActiveLanguage,
  hasRussianTranslation,
  RU_DICTIONARY,
  setActiveLanguage,
  t,
  translate,
  translateMainMessage
} from '../src/renderer/i18n/translate'
import { resolveAppSettings, type AppSettings } from '../src/shared/settings/appSettings'
import { buildConfigBackup, parseConfigBackup } from '../src/shared/settings/configBackup'

test('app language defaults to English, accepts Russian, and sanitizes unknown values', () => {
  assert.equal(resolveAppSettings().language, 'en')
  assert.equal(resolveAppSettings({ language: 'ru' }).language, 'ru')
  assert.equal(resolveAppSettings({ language: 'de' as AppSettings['language'] }).language, 'en')
})

test('translate interpolates params, falls back to the key, and follows the active language', () => {
  assert.equal(translate('en', 'Settings'), 'Settings')
  assert.equal(translate('ru', 'Settings'), 'Настройки')
  assert.equal(translate('ru', 'Unknown English string'), 'Unknown English string')
  assert.equal(translate('ru', 'Loaded {count} heroes from local database.', { count: 5 }), 'Загружено героев из локальной базы: 5.')
  assert.equal(translate('ru', 'Keep {missing} placeholder', { count: 1 }), 'Keep {missing} placeholder')
  assert.equal(translate('ru', 'Keep {missing} placeholder'), 'Keep {missing} placeholder')

  setActiveLanguage('ru')
  assert.equal(getActiveLanguage(), 'ru')
  assert.equal(t('Settings'), 'Настройки')
  setActiveLanguage('en')
  assert.equal(getActiveLanguage(), 'en')
  assert.equal(t('Settings'), 'Settings')
})

test('translateMainMessage translates static and dynamic main-process log messages', () => {
  setActiveLanguage('ru')
  try {
    assert.equal(translateMainMessage('Copying VPK into the game...'), 'Копирование VPK в игру...')
    assert.equal(
      translateMainMessage('dragon_knight/shoulder: "Dragon Knight" model is not in Valve\'s VPK (models/heroes/dk/dk.vmdl)'),
      'dragon_knight/shoulder: модели «Dragon Knight» нет в VPK Valve (models/heroes/dk/dk.vmdl)'
    )
    assert.equal(translateMainMessage('Downloading heroes assets (42%)...'), 'Загрузка ассетов: heroes (42%)...')
    assert.equal(translateMainMessage('Unmapped English warning'), 'Unmapped English warning')
  } finally {
    setActiveLanguage('en')
  }
})

test('every Russian translation only references placeholders present in its English key', () => {
  for (const [key, value] of Object.entries(RU_DICTIONARY)) {
    const keyTokens = new Set([...key.matchAll(/\{(\w+)\}/g)].map((match) => match[1]))
    for (const match of value.matchAll(/\{(\w+)\}/g)) {
      assert.ok(keyTokens.has(match[1]), `Unknown placeholder {${match[1]}} in translation for ${JSON.stringify(key)}`)
    }
  }
})

test('config backup round-trips language and ability effect overrides', () => {
  const effects = { 'drow ranger': { drow_ranger_wave_of_silence: '23697:1' } }
  const backup = buildConfigBackup(
    { skinforge_ability_effects: effects },
    { ...resolveAppSettings(), language: 'ru' },
    '2026-12-26T00:00:00.000Z'
  )

  const parsed = parseConfigBackup(JSON.stringify(backup))
  assert.equal(parsed.ok, true)
  if (!parsed.ok) return
  assert.deepEqual(parsed.backup.storage.skinforge_ability_effects, effects)
  assert.equal(parsed.backup.settings?.language, 'ru')

  const resolved = resolveAppSettings(parsed.backup.settings)
  assert.equal(resolved.language, 'ru')
  assert.equal(hasRussianTranslation('Settings'), true)
  assert.equal(hasRussianTranslation('not a translated key'), false)
})
