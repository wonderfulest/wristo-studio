import { expect, it, vi } from 'vitest'
import FabricRadialText from './radialText'

vi.mock('@/utils/dataSimulator', () => ({ resolveDataTextTemplate: (text: string) => text }))
vi.mock('fabric', () => ({
  FabricText: class {
    width = 20
    set(props: object) { Object.assign(this, props) }
    rotate(angle: number) { Object.assign(this, { angle }) }
  },
  Group: class {
    constructor(public _objects: unknown[]) {}
    set(props: object) { Object.assign(this, props) }
    setCoords() {}
  },
}))

it.each([45, 135, 225, 315])('centers upright text at %i degrees before and after layout', (startAngle) => {
  const direction = startAngle < 180 ? -1 : 1
  const group = new FabricRadialText({ text: '123', fill: 'white', startAngle, direction, radius: 174 }).render() as any
  for (const phase of ['initial', 'refresh']) {
    if (phase === 'refresh') group.updateRadialLayout()
    const [first, middle, last] = group._objects
    expect(first.left).toBeLessThan(last.left)
    expect(middle.left).toBeCloseTo(174 * Math.cos(startAngle * Math.PI / 180))
    expect(middle.top).toBeCloseTo(174 * Math.sin(startAngle * Math.PI / 180))
    expect(Math.cos(middle.angle * Math.PI / 180)).toBeGreaterThan(0)
  }
})
