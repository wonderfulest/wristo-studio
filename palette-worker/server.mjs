import {createServer} from 'node:http'
import {createHash} from 'node:crypto'
import {render} from './browser.mjs'

// A fresh browser per source isolates fonts, Pinia state and design assets.
// Coalesce polls for an identical snapshot, including property order and bundle.
const cache = new Map()
let running = 0
function start(key, job) {
  running++
  const entry = {status:202, expires:Infinity}
  cache.set(key,entry)
  render(job).then(data => {
    const body = JSON.stringify(data)
    if (body.length > 4000000) throw Error('Preview too large')
    Object.assign(entry,{body,status:200,expires:Date.now()+3600000})
  }).catch(error => {
    console.error('Palette render failed',key.slice(0,12),error.name)
    Object.assign(entry,{status:422,expires:Date.now()+60000})
  }).finally(() => { running-- })
  return entry
}

createServer(async (req,res) => {
  function send(status,body='') {
    res.writeHead(status,{'content-type':'application/json','cache-control':'no-store'})
    res.end(body)
  }
  if (req.method !== 'POST' || req.url !== '/preview' || req.headers.origin ||
      req.headers['content-type'] !== 'application/json') return send(403)
  try {
    const parts = []
    let size = 0
    for await (const chunk of req) {
      size += chunk.length
      if (size > 16*1024*1024) return send(413)
      parts.push(chunk)
    }
    const source = Buffer.concat(parts)
    const key = createHash('sha256').update(source).digest('hex')
    for (const [id,item] of cache) if (item.expires <= Date.now()) cache.delete(id)
    let entry = cache.get(key)
    if (!entry) {
      if (running >= 2) return send(202)
      const job = JSON.parse(source)
      if (!Array.isArray(job.keys) || job.keys.length > 128 || !Array.isArray(job.config?.elements)) return send(400)
      if (cache.size >= 64) {
        for (const [id,item] of cache) if (item.status !== 202) { cache.delete(id); break }
      }
      entry = start(key,job)
    }
    send(entry.status, entry.body)
  } catch { send(400) }
}).listen(17854,process.env.PALETTE_LISTEN || '127.0.0.1')
