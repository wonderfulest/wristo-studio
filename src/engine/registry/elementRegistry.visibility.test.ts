import { describe, expect, it } from 'vitest'
import { parseExpression } from '@/engine/expression/parser'
import { DEFAULT_EXPRESSION_TOKEN_CATALOG } from '@/engine/expression/tokenCatalog'
import { decodeElementConfig, encodeElementByRegistry, registerElement } from './elementRegistry'

describe('element registry dynamic visibility', () => {
  it('round-trips visibility through the shared registry boundary', () => {
    const eleType = 'dynamic-visibility-test'
    registerElement(eleType, {
      add: () => ({}) as any,
      encode: (element) => ({
        id: String(element.id),
        eleType,
        left: 10,
        top: 20,
        originX: 'center',
        originY: 'center',
      }),
      decode: () => ({}),
    })
    const visibility = {
      mode: 'expression' as const,
      expression: parseExpression('(ds3) <= 20', DEFAULT_EXPRESSION_TOKEN_CATALOG),
      fallback: true,
    }

    const encoded = encodeElementByRegistry({
      id: 'battery-warning',
      eleType,
      left: 10,
      top: 20,
      displayStates: { active: true, ambient: false },
      visibility,
      layoutVisibility: { propertyKey: 'layout', values: [1, 2] },
    } as any)
    const decoded = decodeElementConfig(encoded!)

    expect((encoded as any).visibility).toEqual(visibility)
    expect((decoded as any).visibility).toEqual(visibility)
    expect(encoded?.layoutVisibility).toEqual({ propertyKey: 'layout', values: [1, 2] })
    expect(decoded?.layoutVisibility).toEqual(encoded?.layoutVisibility)
  })

  it('preserves a custom layer name through the shared encoder', () => {
    const eleType = 'named-layer-test'
    registerElement(eleType, {
      add: () => ({}) as any,
      encode: (element) => ({
        id: String(element.id),
        eleType,
        left: 0,
        top: 0,
        originX: 'center',
        originY: 'center',
      }),
    })

    expect(encodeElementByRegistry({ id: 'snow', eleType, layerName: 'Snow' } as any)).toMatchObject({
      layerName: 'Snow',
    })
  })
})


describe('ambient defaults at the config boundary', () => {
  it.each([false, true])('loads old configs and preserves saved settings (decoder: %s)', withDecoder => {
    for (const eleType of ['time', 'date', 'image']) {
      registerElement(eleType, {
        add: () => ({}) as any,
        encode: element => ({ ...element }) as any,
        ...(withDecoder ? { decode: () => ({}) } : {}),
      })
    }
    const cases = [
      { id: 'hour', eleType: 'time', formatter: 2, ambient: true },
      { id: 'minute', eleType: 'time', formatter: 3, ambient: true },
      { id: 'second', eleType: 'time', formatter: 4, ambient: false },
      { id: 'date', eleType: 'date', ambient: true },
      { id: 'image', eleType: 'image', ambient: false },
    ]
    for (const { ambient, ...config } of cases) {
      const decoded = decodeElementConfig(config as any)!
      expect(decoded.displayStates).toEqual({ active: true, ambient })
      expect(encodeElementByRegistry(decoded as any)?.displayStates).toEqual(decoded.displayStates)
      const explicit = { ...config, displayStates: { active: false, ambient: !ambient } }
      expect(decodeElementConfig(explicit as any)?.displayStates).toEqual(explicit.displayStates)
      expect(encodeElementByRegistry(explicit as any)?.displayStates).toEqual(explicit.displayStates)
    }
  })
})
