/** Validate actual PNG bytes, including portable bundle URLs and local blobs. */
export async function validateImageSequenceAssets(elements: readonly any[], read: (url: string) => Promise<Blob>): Promise<void> {
  for (const element of elements) {
    if (element.eleType !== 'imageSequence') continue
    let expected = ''
    for (const item of element.items ?? []) {
      const bytes = new Uint8Array(await (await read(item.imageUrl)).arrayBuffer())
      if (bytes.length < 24 || ![137,80,78,71,13,10,26,10].every((value, i) => bytes[i] === value) || String.fromCharCode(...bytes.slice(12,16)) !== 'IHDR') throw new Error('Image sequence frames must be PNG images.')
      const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
      const width = view.getUint32(16), height = view.getUint32(20)
      if (!width || !height) throw new Error('Image sequence frame dimensions are invalid.')
      const dimensions = `${width}x${height}`
      if (expected && dimensions !== expected) throw new Error('Image sequence frames must have identical dimensions.')
      expected = dimensions
    }
  }
}
