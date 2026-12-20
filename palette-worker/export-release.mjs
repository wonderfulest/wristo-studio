import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { render } from './browser.mjs'

const [iq, configFile, catalogFile, directory] = process.argv.slice(2)
const json = path => JSON.parse(readFileSync(path, 'utf8'))
const metadata = json(iq + '.metadata.json')
const bytes = readFileSync(iq)
const hash = algorithm => createHash(algorithm).update(bytes).digest('hex')
if (!Number.isSafeInteger(metadata.appId) || hash('sha256') !== metadata.sha256) throw Error('IQ identity mismatch')
const config = json(configFile)
const properties = config.properties
const order = key => Number.isSafeInteger(properties[key].sortOrder) && properties[key].sortOrder >= 0
  ? properties[key].sortOrder : Number.MAX_VALUE
const keys = Object.keys(properties).filter(k => properties[k].type === 'color').sort((a,b) => order(a)-order(b))
const colors = keys.map(k => properties[k].value.replace(/^(0x|#)/i,'').toUpperCase())
if (!keys.length || keys.length > 128 || colors.some(c => !/^[0-9A-F]{6}$/.test(c))) throw Error('Invalid colors')
const schema = createHash('sha256').update(keys.join('\0')).digest('hex').slice(0,12)
const preview = await render({config, keys, catalog:json(catalogFile)})
// Hidden slots (e.g. ambient-only colors) still occupy a position in ColorCode.
if (!Array.isArray(preview.layers) || preview.layers.length !== keys.length ||
    keys.some((_, i) => typeof preview.layers[i] !== 'string')) throw Error('Invalid palette layers')
if (!preview.layers.some(layer => layer.trim())) throw Error('Missing visible layer')
const output = join(directory, metadata.appId + '-' + hash('md5') + '.json')
writeFileSync(output, JSON.stringify({colors,schema,preview:{pending:false,...preview}}), {flag:'wx'})
console.log(output, schema, colors)
