import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const exporter = fileURLToPath(new URL('./export-release.mjs', import.meta.url))

function exportFixture(t, visible) {
  const dir = mkdtempSync(join(tmpdir(), 'palette-release-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const iq = join(dir, 'fixture.iq')
  const hash = algorithm => createHash(algorithm).update('fixture').digest('hex')
  writeFileSync(iq, 'fixture')
  writeFileSync(iq + '.metadata.json', JSON.stringify({ appId: 1, sha256: hash('sha256') }))
  const config = join(dir, 'config.json')
  const catalog = join(dir, 'catalog.json')
  const rect = { eleType: 'rectangle', top: 227, width: 50, height: 50, fill: '#ffffff' }
  writeFileSync(config, JSON.stringify({
    properties: {
      active: { type: 'color', value: '#00ff00', sortOrder: 2 },
      ambient: { type: 'color', value: '#ff0000', sortOrder: 1 },
    },
    elements: [
      { ...rect, id: 'aod', left: 110, fillProperty: 'ambient', displayStates: { active: false, ambient: true } },
      { ...rect, id: 'normal', left: 220, fillProperty: visible ? 'active' : null },
    ],
  }))
  writeFileSync(catalog, 'null')
  const result = spawnSync(process.execPath, [exporter, iq, config, catalog, dir], { encoding: 'utf8' })
  return { result, output: join(dir, '1-' + hash('md5') + '.json') }
}

test('keeps the hidden slot before the visible slot in ColorCode order', t => {
  const { result, output } = exportFixture(t, true)
  assert.equal(result.status, 0, result.stderr)
  const { colors, preview } = JSON.parse(readFileSync(output, 'utf8'))
  assert.deepEqual(colors, ['FF0000', '00FF00'])
  assert.equal(preview.pending, false)
  assert.equal(preview.layers.length, 2)
  assert.equal(preview.layers[0], '')
  assert.ok(preview.layers[1].length > 0)
})

test('rejects a preview with no visible slots before writing a release file', t => {
  const { result, output } = exportFixture(t, false)
  assert.notEqual(result.status, 0)
  assert.match(result.stderr, /Missing visible layer/)
  assert.equal(existsSync(output), false)
})
