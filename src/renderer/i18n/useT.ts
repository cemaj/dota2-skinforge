import { useCallback } from 'react'
import { useAppStore } from '../state/useAppStore'
import { translate, type TranslateParams } from './translate'

/** Reactive translator bound to `settings.language`. */
export function useT() {
  const language = useAppStore((s) => s.settings.language)
  return useCallback((text: string, params?: TranslateParams) => translate(language, text, params), [language])
}
