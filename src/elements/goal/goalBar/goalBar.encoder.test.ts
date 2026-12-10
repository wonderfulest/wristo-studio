import { afterEach, describe, expect, it, vi } from 'vitest'
import type { GoalBarElementConfig } from '@/types/elements/goal'
import { decodeGoalBar, encodeGoalBar } from './goalBar.encoder'

const square = [
  { x: 0, y: 0 },
  { x: 1, y: 0 },
  { x: 1, y: 1 },
  { x: 0, y: 1 }
]

function createConfig(overrides: Record<string, unknown> = {}): GoalBarElementConfig {
  return {
    id: 'goal-bar-test',
    eleType: 'goalBar',
    left: 10,
    top: 20,
    width: 200,
    height: 20,
    color: '#00FF00',
    bgColor: '#333333',
    variant: 'continuous',
    segments: 10,
    gap: 2,
    borderRadius: 5,
    progress: 0.5,
    padding: 2,
    originX: 'center',
    originY: 'center',
    borderWidth: 0,
    borderColor: '#FFFFFF',
    goalProperty: 'goal_1',
    progressAlign: 'left',
    ...overrides
  } as unknown as GoalBarElementConfig
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('goalBar encoder compatibility', () => {
  it('exports the renderer default background color when legacy config omits it', () => {
    const encoded = encodeGoalBar({
      id: 'legacy-goal-bar',
      __element: {
        config: createConfig({ bgColor: undefined })
      }
    } as any)

    expect(encoded.bgColor).toBe('#333333')
  })

  it.each([
    ['leftToRight', 'horizontal'],
    ['rightToLeft', 'horizontal'],
    ['bottomToTop', 'vertical'],
    ['topToBottom', 'vertical'],
  ] as const)('derives %s orientation for legacy configs', (progressDirection, orientation) => {
    const decoded = decodeGoalBar(createConfig({ progressDirection }))
    expect((decoded as any).orientation).toBe(orientation)
    expect(encodeGoalBar(decoded).orientation).toBe(orientation)
  })

  it('repairs an orientation that conflicts with the final direction', () => {
    const decoded = decodeGoalBar(createConfig({ orientation: 'vertical', progressDirection: 'rightToLeft' }))
    expect((decoded as any).orientation).toBe('horizontal')
  })

  it.each([
    [{ progressAlign: 'left' }, 'leftToRight'],
    [{ progressAlign: 'right' }, 'rightToLeft'],
    [{ progressDirection: 'bottomToTop', progressAlign: 'right' }, 'bottomToTop'],
    [{ progressDirection: 'topToBottom' }, 'topToBottom'],
  ] as const)('normalizes direction from %o', (input, expected) => {
    const decoded = decodeGoalBar(createConfig(input as unknown as Record<string, unknown>))
    expect((decoded as any).progressDirection).toBe(expected)
    expect((decoded as any).progressAlign).toBeUndefined()
    const encoded = encodeGoalBar(decoded)
    expect(encoded.progressDirection).toBe(expected)
    expect((encoded as any).progressAlign).toBeUndefined()
  })

  it.each([undefined, 'rectangle'])('decodes legacy shape %s as rectangle', (shape) => {
    const decoded = decodeGoalBar(createConfig({ shape }))

    expect(decoded.shape).toBe('rectangle')
    expect(decoded.polygonPoints).toEqual([])
  })

  it('round-trips valid custom polygon points without sharing input references', () => {
    const decoded = decodeGoalBar(createConfig({ shape: 'customPolygon', polygonPoints: square }))
    const encoded = encodeGoalBar(decoded)

    expect(decoded.shape).toBe('customPolygon')
    expect(decoded.polygonPoints).toEqual(square)
    expect(decoded.polygonPoints).not.toBe(square)
    expect(encoded.shape).toBe('customPolygon')
    expect(encoded.polygonPoints).toEqual(square)
    expect(encoded.polygonPoints).not.toBe(decoded.polygonPoints)
  })

  it.each([
    [
      'trapezoid',
      [
        { x: 0, y: 0 },
        { x: 0.75, y: 0 },
        { x: 1, y: 1 },
        { x: 0, y: 1 }
      ]
    ],
    [
      'reverseTrapezoid',
      [
        { x: 0.25, y: 0 },
        { x: 1, y: 0 },
        { x: 1, y: 1 },
        { x: 0, y: 1 }
      ]
    ],
    [
      'parallelogram',
      [
        { x: 0.25, y: 0 },
        { x: 1, y: 0 },
        { x: 0.75, y: 1 },
        { x: 0, y: 1 }
      ]
    ]
  ])('migrates legacy %s presets to persisted custom polygons', (shape, expectedPoints) => {
    const decoded = decodeGoalBar(createConfig({ shape, slantRatio: 0.25 }))
    const encoded = encodeGoalBar({
      id: 'goal-bar-test',
      __element: {
        config: createConfig({ shape, slantRatio: 0.25 })
      }
    } as any)

    expect(decoded.shape).toBe('customPolygon')
    expect(decoded.polygonPoints).toEqual(expectedPoints)
    expect(encoded.shape).toBe('customPolygon')
    expect(encoded.polygonPoints).toEqual(expectedPoints)
    expect(encoded).not.toHaveProperty('slantRatio')
    expect(encoded.shape).not.toBe(shape)
  })

  it.each([
    ['fewer than three points', square.slice(0, 2)],
    [
      'out-of-range coordinates',
      [
        { x: 0, y: 0 },
        { x: 1.1, y: 0 },
        { x: 1, y: 1 },
        { x: 0, y: 1 }
      ]
    ]
  ])('falls back and warns when decoding customPolygon with %s', (_case, polygonPoints) => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)

    const decoded = decodeGoalBar(createConfig({ shape: 'customPolygon', polygonPoints }))

    expect(decoded.shape).toBe('rectangle')
    expect(decoded.polygonPoints).toEqual([])
    expect(warn).toHaveBeenCalledTimes(1)
    expect(warn).toHaveBeenCalledWith('[GoalBar] Invalid polygonPoints; falling back to rectangle', { id: 'goal-bar-test' })
  })

  it('falls back and warns once when encoding an invalid persisted custom polygon', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const encoded = encodeGoalBar({
      id: 'goal-bar-test',
      __element: {
        config: createConfig({
          shape: 'customPolygon',
          polygonPoints: square.slice(0, 2)
        })
      }
    } as any)

    expect(encoded.shape).toBe('rectangle')
    expect(encoded.polygonPoints).toEqual([])
    expect(warn).toHaveBeenCalledTimes(1)
    expect(warn).toHaveBeenCalledWith('[GoalBar] Invalid polygonPoints; falling back to rectangle', { id: 'goal-bar-test' })
  })

  it('preserves valid historical polygon points while the active shape is rectangle', () => {
    const decoded = decodeGoalBar(createConfig({ shape: 'rectangle', polygonPoints: square }))
    const encoded = encodeGoalBar(decoded)

    expect(decoded.shape).toBe('rectangle')
    expect(decoded.polygonPoints).toEqual(square)
    expect(encoded.shape).toBe('rectangle')
    expect(encoded.polygonPoints).toEqual(square)
  })

  it('does not warn for rectangle or unknown persisted shapes', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)

    decodeGoalBar(createConfig({ shape: 'rectangle', polygonPoints: square }))
    decodeGoalBar(createConfig({ shape: 'futureShape', polygonPoints: square }))

    expect(warn).not.toHaveBeenCalled()
  })

  it('prefers the live polygon config over stale widget config values', () => {
    const livePolygonPoints = [
      { x: 0.1, y: 0 },
      { x: 1, y: 0 },
      { x: 0.9, y: 1 },
      { x: 0, y: 1 }
    ]
    const encoded = encodeGoalBar({
      id: 'goal-bar-test',
      shape: 'customPolygon',
      polygonPoints: livePolygonPoints,
      slantRatio: 0.35,
      __element: {
        config: createConfig({
          shape: 'rectangle',
          polygonPoints: square,
          slantRatio: 0.1
        })
      }
    } as any)

    expect(encoded.shape).toBe('customPolygon')
    expect(encoded.polygonPoints).toEqual(livePolygonPoints)
    expect(encoded.polygonPoints).not.toBe(livePolygonPoints)
    expect(encoded).not.toHaveProperty('slantRatio')
  })

  it('prefers the live goalProperty over the stale widget config value', () => {
    const encoded = encodeGoalBar({
      id: 'goal-bar-test',
      goalProperty: 'goal_live',
      __element: {
        config: createConfig({ goalProperty: 'goal_stale' })
      }
    } as any)

    expect(encoded.goalProperty).toBe('goal_live')
  })

  it('round-trips gradient foreground settings', () => {
    const decoded = decodeGoalBar(createConfig({
      gradientEnabled: true,
      gradientStartColor: '#112233',
      gradientEndColor: '#AABBCC',
    }))
    const encoded = encodeGoalBar(decoded)

    expect(encoded.gradientEnabled).toBe(true)
    expect(encoded.gradientStartColor).toBe('#112233')
    expect(encoded.gradientEndColor).toBe('#AABBCC')
  })

  it('preserves gradient for convex custom polygons', () => {
    const decoded = decodeGoalBar(createConfig({
      shape: 'customPolygon',
      polygonPoints: square,
      gradientEnabled: true,
      gradientStartColor: '#112233',
      gradientEndColor: '#AABBCC',
    }))
    const encoded = encodeGoalBar(decoded)

    expect(decoded.gradientEnabled).toBe(true)
    expect(encoded.gradientEnabled).toBe(true)
  })

  it('forces concave custom polygons to a solid foreground color', () => {
    const concave = [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0.5, y: 0.4 }, { x: 1, y: 1 }, { x: 0, y: 1 }]
    const decoded = decodeGoalBar(createConfig({ shape: 'customPolygon', polygonPoints: concave, gradientEnabled: true }))
    expect(decoded.gradientEnabled).toBe(false)
    expect(encodeGoalBar(decoded).gradientEnabled).toBe(false)
  })

  it('defaults legacy gradient settings to the foreground color', () => {
    const decoded = decodeGoalBar(createConfig({ color: '#123456' }))

    expect(decoded.gradientEnabled).toBe(false)
    expect(decoded.gradientStartColor).toBe('#123456')
    expect(decoded.gradientEndColor).toBe('#123456')
  })

  it('round-trips all color property bindings', () => {
    const decoded = decodeGoalBar(createConfig({
      colorProperty: 'Primary',
      bgColorProperty: 'Surface',
      borderColorProperty: 'Outline',
    }))

    expect(encodeGoalBar(decoded)).toMatchObject({
      colorProperty: 'Primary',
      bgColorProperty: 'Surface',
      borderColorProperty: 'Outline',
    })
  })

  it('prefers live color property bindings and preserves an explicit unlink', () => {
    const decoded = decodeGoalBar(createConfig({
      colorProperty: 'OldPrimary',
      bgColorProperty: 'OldSurface',
      borderColorProperty: 'OldOutline',
    }))

    const encoded = encodeGoalBar({
      ...decoded,
      colorProperty: 'Primary',
      bgColorProperty: null,
      borderColorProperty: 'Outline',
    } as any)

    expect(encoded.colorProperty).toBe('Primary')
    expect(encoded.bgColorProperty).toBeNull()
    expect(encoded.borderColorProperty).toBe('Outline')
  })

  it('keeps legacy configs without color bindings unbound', () => {
    const decoded = decodeGoalBar(createConfig())

    expect(decoded.colorProperty).toBeUndefined()
    expect(decoded.bgColorProperty).toBeUndefined()
    expect(decoded.borderColorProperty).toBeUndefined()
  })
})


it('roundtrips independent thickness including zero through JSON', () => {
  const config = createConfig({ strokeWidth: 0, bgStrokeWidth: 12 })
  const decoded = decodeGoalBar(JSON.parse(JSON.stringify(config)))
  const encoded = encodeGoalBar(decoded)
  expect(encoded.strokeWidth).toBe(0)
  expect(encoded.bgStrokeWidth).toBe(12)
})


it('does not mistake the Fabric group default stroke for a legacy foreground width', () => {
  const encoded = encodeGoalBar({ id: 'legacy', strokeWidth: 1,
    __element: { config: createConfig() } } as any)
  expect(encoded.strokeWidth).toBeUndefined()
  expect(encoded.bgStrokeWidth).toBeUndefined()
})


it('uses the persisted business snapshot after Fabric clone/history restoration', () => {
  const encoded = encodeGoalBar({ id: 'clone', strokeWidth: 0, getObjects: () => [],
    goalBarConfig: createConfig({ strokeWidth: 6, bgStrokeWidth: 12 }) } as any)
  expect(encoded.strokeWidth).toBe(6)
  expect(encoded.bgStrokeWidth).toBe(12)
})

it('never exports a legacy Fabric group stroke as foreground thickness', () => {
  const encoded = encodeGoalBar({ id: 'legacy', strokeWidth: 0, getObjects: () => [] } as any)
  expect(encoded.strokeWidth).toBeUndefined()
})
