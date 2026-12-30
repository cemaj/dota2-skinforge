import path from 'path'
import type { UpdateAsset, ReleaseInfo } from '../../../shared/ipc/updatePayloads.types'

/**
 * Parses sha256 checksums from manifest text or release notes.
 * Matches standard format: `<64-hex-hash> [* ]<filename>`
 */
export function parseChecksums(manifestText: string): Record<string, string> {
  const result: Record<string, string> = {}
  if (!manifestText) return result
  for (const line of manifestText.split(/\r?\n/)) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue
    const match = trimmed.match(/^([a-fA-F0-9]{64})\s+[*]?(.+)$/)
    if (match) {
      result[path.basename(match[2].trim())] = match[1].toLowerCase()
    }
  }
  return result
}

interface ParsedVersion {
  base: number[]
  prerelease: string[]
}

function parseVersion(version: string): ParsedVersion {
  const clean = version.trim().replace(/^v/i, '').split('+')[0]
  const dashIndex = clean.indexOf('-')
  const main = dashIndex >= 0 ? clean.slice(0, dashIndex) : clean
  const pre = dashIndex >= 0 ? clean.slice(dashIndex + 1) : ''
  const base = main.split('.').map((part) => parseInt(part, 10) || 0)
  while (base.length < 3) base.push(0)
  return { base, prerelease: pre ? pre.split('.').filter(Boolean) : [] }
}

function comparePrereleaseIdentifiers(a: string, b: string): number {
  if (a === b) return 0
  const aNumeric = /^\d+$/.test(a)
  const bNumeric = /^\d+$/.test(b)
  if (aNumeric && bNumeric) return Number(a) - Number(b)
  if (aNumeric) return -1
  if (bNumeric) return 1
  return a < b ? -1 : 1
}

function comparePrerelease(a: string[], b: string[]): number {
  if (a.length === 0 && b.length === 0) return 0
  if (a.length === 0) return 1
  if (b.length === 0) return -1
  const length = Math.max(a.length, b.length)
  for (let i = 0; i < length; i++) {
    if (a[i] === undefined) return -1
    if (b[i] === undefined) return 1
    const cmp = comparePrereleaseIdentifiers(a[i], b[i])
    if (cmp !== 0) return cmp
  }
  return 0
}

/**
 * Compare two semver strings (e.g. `'1.3.1'` vs `'v1.4.0'`, or fork builds like
 * `'1.8.0-fork.1'` vs `'1.8.0-fork.2'`).
 * Returns true if `latestVersion` is strictly newer than `currentVersion`.
 */
export function isNewerVersion(currentVersion: string, latestVersion: string): boolean {
  const current = parseVersion(currentVersion)
  const latest = parseVersion(latestVersion)

  for (let i = 0; i < 3; i++) {
    if (latest.base[i] > current.base[i]) return true
    if (latest.base[i] < current.base[i]) return false
  }

  return comparePrerelease(latest.prerelease, current.prerelease) > 0
}

export function parseReleaseInfo(release: Record<string, unknown>, currentVersion: string): ReleaseInfo {
  const tagName = String(release?.tag_name || '').trim()
  const cleanVersion = tagName.replace(/^v/i, '')
  const rawAssets = Array.isArray(release?.assets) ? (release.assets as Record<string, unknown>[]) : []
  const assets: UpdateAsset[] = rawAssets.map((a) => ({
    name: String(a.name || ''),
    size: Number(a.size || 0),
    browser_download_url: String(a.browser_download_url || '')
  }))

  const portableAsset = assets.find((a) => a.name.toLowerCase().includes('portable') && a.name.endsWith('.exe'))
  const installerAsset = assets.find(
    (a) => (a.name.toLowerCase().includes('setup') || a.name.toLowerCase().includes('installer')) && a.name.endsWith('.exe')
  )
  const checksumsAsset = assets.find((a) => a.name.toLowerCase() === 'sha256sums.txt' || a.name.toLowerCase() === 'checksums.txt')

  const bodyChecksums = parseChecksums(String(release?.body || ''))
  if (portableAsset && bodyChecksums[portableAsset.name]) portableAsset.sha256 = bodyChecksums[portableAsset.name]
  if (installerAsset && bodyChecksums[installerAsset.name]) installerAsset.sha256 = bodyChecksums[installerAsset.name]

  return {
    updateAvailable: isNewerVersion(currentVersion, cleanVersion),
    version: cleanVersion,
    displayVersion: tagName.startsWith('v') ? tagName : `v${cleanVersion}`,
    currentVersion,
    name: String(release?.name || tagName),
    releaseNotes: String(release?.body || ''),
    publishedAt: String(release?.published_at || ''),
    htmlUrl: String(release?.html_url || ''),
    assets,
    portableAsset,
    installerAsset,
    checksumsAsset
  }
}
