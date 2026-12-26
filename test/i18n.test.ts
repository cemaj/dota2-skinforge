import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import { resolveAppSettings } from '../src/shared/settings/appSettings'
import { SUPPORTED_LANGUAGES, detectSystemLanguage, isRtlLanguage, isSupportedLanguage } from '../src/shared/settings/languages'

const LOCALES_DIR = path.resolve(process.cwd(), 'src', 'renderer', 'i18n', 'locales')

function flattenLocale(obj: Record<string, unknown>, prefix = ''): Map<string, string> {
  const result = new Map<string, string>()
  for (const [key, value] of Object.entries(obj)) {
    const fullKey = prefix ? `${prefix}.${key}` : key
    if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
      for (const [nestedKey, nestedValue] of flattenLocale(value as Record<string, unknown>, fullKey)) {
        result.set(nestedKey, nestedValue)
      }
    } else if (typeof value === 'string') {
      result.set(fullKey, value)
    } else {
      throw new Error(`Non-string translation value at ${fullKey}`)
    }
  }
  return result
}

function extractPlaceholders(text: string): string[] {
  return [...text.matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1]).sort()
}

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

test('all 7 locale JSON files have exact key parity, non-empty strings, and matching placeholders', () => {
  const enRaw = JSON.parse(fs.readFileSync(path.join(LOCALES_DIR, 'en.json'), 'utf-8')) as Record<string, unknown>
  const enKeys = flattenLocale(enRaw)
  assert.ok(enKeys.size > 100, 'Expected en.json to contain UI translation keys')

  for (const lang of SUPPORTED_LANGUAGES) {
    const filePath = path.join(LOCALES_DIR, `${lang}.json`)
    assert.ok(fs.existsSync(filePath), `Missing locale file: ${lang}.json`)
    const raw = JSON.parse(fs.readFileSync(filePath, 'utf-8')) as Record<string, unknown>
    const entries = flattenLocale(raw)

    const missing = [...enKeys.keys()].filter((key) => !entries.has(key))
    assert.deepEqual(missing, [], `${lang}.json is missing keys from en.json`)

    const extra = [...entries.keys()].filter((key) => !enKeys.has(key))
    assert.deepEqual(extra, [], `${lang}.json has extra keys not in en.json`)

    for (const [key, value] of entries) {
      assert.ok(value.trim().length > 0, `${lang}.json has empty value for "${key}"`)
      const expectedVars = extractPlaceholders(enKeys.get(key) ?? '')
      const actualVars = extractPlaceholders(value)
      assert.deepEqual(actualVars, expectedVars, `${lang}.json placeholder mismatch for "${key}"`)
    }
  }
})
