/** Small binary-plist writer for the system-exported INAppIntent archive.
 * Only strings, nonnegative safe integers, arrays, dictionaries and UIDs are accepted.
 * No private Apple API is called. Keep the archive schema in nativeModularPackage.ts.
 */
export class PlistUID {
  constructor(readonly value: number) {}
}
type Plist = string | number | boolean | PlistUID | Plist[] | { [key: string]: Plist }
export function binaryPlist(value: Plist): Uint8Array {
  type Node = { value: Plist; refs?: number[]; count?: number }
  const nodes: Node[] = []
  function add(v: Plist): number {
    const id = nodes.length
    const node: Node = { value: v }
    nodes.push(node)
    if (Array.isArray(v)) node.refs = v.map(add)
    else if (typeof v === 'object' && !(v instanceof PlistUID)) {
      const entries = Object.entries(v)
      node.count = entries.length
      node.refs = [...entries.map(([k]) => add(k)), ...entries.map(([, entry]) => add(entry))]
    }
    return id
  }
  const root = add(value)
  const width = (v: number) => (v <= 0xff ? 1 : v <= 0xffff ? 2 : v <= 0xffffffff ? 4 : 8)
  const bytes = (v: number, size: number): number[] => {
    if (!Number.isSafeInteger(v) || v < 0) throw new Error('Invalid plist integer')
    const out = new Array<number>(size)
    let n = BigInt(v)
    for (let i = size - 1; i >= 0; i--) {
      out[i] = Number(n & 255n)
      n >>= 8n
    }
    return out
  }
  const integer = (v: number) => [0x10 | Math.log2(width(v)), ...bytes(v, width(v))]
  const marker = (kind: number, size: number) => (size < 15 ? [kind | size] : [kind | 15, ...integer(size)])
  const refWidth = width(nodes.length - 1)
  const output: number[] = [...new TextEncoder().encode('bplist00')]
  const offsets: number[] = []
  for (const node of nodes) {
    offsets.push(output.length)
    const v = node.value
    if (typeof v === 'string') {
      const ascii = [...v].every((c) => c.charCodeAt(0) < 128)
      output.push(...marker(ascii ? 0x50 : 0x60, v.length))
      for (let i = 0; i < v.length; i++) output.push(...bytes(v.charCodeAt(i), ascii ? 1 : 2))
    } else if (typeof v === 'boolean') output.push(v ? 0x09 : 0x08)
    else if (typeof v === 'number') output.push(...integer(v))
    else if (v instanceof PlistUID) output.push(0x80 | (width(v.value) - 1), ...bytes(v.value, width(v.value)))
    else {
      output.push(...marker(Array.isArray(v) ? 0xa0 : 0xd0, node.count ?? node.refs!.length))
      for (const ref of node.refs!) output.push(...bytes(ref, refWidth))
    }
  }
  const offsetTable = output.length,
    offsetWidth = width(offsetTable)
  for (const offset of offsets) output.push(...bytes(offset, offsetWidth))
  output.push(0, 0, 0, 0, 0, 0, offsetWidth, refWidth, ...bytes(nodes.length, 8), ...bytes(root, 8), ...bytes(offsetTable, 8))
  return Uint8Array.from(output)
}
