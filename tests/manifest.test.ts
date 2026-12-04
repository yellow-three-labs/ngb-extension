import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const manifestPath = fileURLToPath(new URL('../public/manifest.json', import.meta.url))
const manifest = JSON.parse(readFileSync(manifestPath, 'utf8')) as {
  background: { service_worker: string; type?: string }
}

describe('manifest background service worker', () => {
  it('arka plan service worker\'ı ES modülü olarak bildirir', () => {
    expect(manifest.background.type).toBe('module')
  })

  it('service worker dosyası Vite çıktısıyla eşleşir', () => {
    expect(manifest.background.service_worker).toBe('background.js')
  })
})
