import assert from 'node:assert/strict'
import { test } from 'node:test'
import { resolveAppSettings } from '../src/shared/settings/appSettings'
import { SUPPORTED_LANGUAGES, detectSystemLanguage, isRtlLanguage, isSupportedLanguage } from '../src/shared/settings/languages'

test('isSupportedLanguage accepts only supported locale codes', () => {
  for (const code of SUPPORTED_LANGUAGES) {
    assert.equal(isSupportedLanguage(code), true)
  }
  assert.equal(isSupportedLanguage('fr'), false)
  assert.equal(isSupportedLanguage('zh'), false)
  assert.equal(isSupportedLanguage(null), false)
  assert.equal(isSupportedLanguage(undefined), false)
})

test('isRtlLanguage identifies Persian and Arabic as RTL only', () => {
  assert.equal(isRtlLanguage('fa'), true)
  assert.equal(isRtlLanguage('ar'), true)
  for (const code of ['en', 'ru', 'zh-CN', 'es', 'de'] as const) {
    assert.equal(isRtlLanguage(code), false)
  }
})

test('detectSystemLanguage maps regional BCP-47 tags and falls back to en', () => {
  assert.equal(detectSystemLanguage(['ru-RU', 'en-US']), 'ru')
  assert.equal(detectSystemLanguage(['zh-Hans-CN']), 'zh-CN')
  assert.equal(detectSystemLanguage(['zh-SG']), 'zh-CN')
  assert.equal(detectSystemLanguage(['zh']), 'zh-CN')
  assert.equal(detectSystemLanguage(['fa-IR']), 'fa')
  assert.equal(detectSystemLanguage(['ar-SA']), 'ar')
  assert.equal(detectSystemLanguage(['es-419']), 'es')
  assert.equal(detectSystemLanguage(['de-AT']), 'de')
  assert.equal(detectSystemLanguage(['fr-FR', 'de-DE']), 'de')
  assert.equal(detectSystemLanguage(['fr-FR']), 'en')
  assert.equal(detectSystemLanguage([]), 'en')
  assert.equal(detectSystemLanguage(undefined), 'en')
})

test('resolveAppSettings preserves saved valid language and falls back to detectedLanguage', () => {
  assert.equal(resolveAppSettings({ language: 'fa' }, '', 'ru').language, 'fa')
  assert.equal(resolveAppSettings({}, '', 'ru').language, 'ru')
  assert.equal(resolveAppSettings({ language: 'invalid' as never }, '', 'de').language, 'de')
  assert.equal(resolveAppSettings({}).language, 'en')
})
