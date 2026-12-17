import { describe, expect, it } from 'vitest'
import { decodeBarChart, encodeBarChart } from './barChart.encoder'

describe('encodeBarChart', () => {
  it('encodes the displayed size while Fabric scaling is still active', () => {
    const encoded = encodeBarChart({
      id: 'bar-chart-test',
      eleType: 'barChart',
      left: 10,
      top: 20,
      originX: 'center',
      originY: 'center',
      width: 100,
      height: 80,
      scaleX: 1.5,
      scaleY: 0.5,
      chartProperty: 'steps',
      barWidth: 6,
      colors: ['#000000', '#111111', '#222222', '#333333', '#444444'],
    } as any)

    expect(encoded).toMatchObject({ width: 150, height: 40 })
  })
})

it('persists heart history without leaking a weekly chart binding or preview samples', () => {
  const encoded = encodeBarChart({
    id: 'history', left: 141, top: 354, width: 114, height: 24,
    originY: 'top', barWidth: 4, heartRateHistory: true, chartProperty: 'steps', __simData: [88],
  } as any)
  expect(encoded).not.toHaveProperty('chartProperty')
  expect(encoded).not.toHaveProperty('__simData')
  expect(encodeBarChart(decodeBarChart(encoded) as any)).toEqual(encoded)
})

it('keeps history and latest theme bindings separate across a round trip', () => {
  const bindings = { color: '#FF389B', colorProperty: 'color_2', pointColor: '#FFFFFF', pointColorProperty: 'color_1' }
  const chart = { eleType: 'barChart', heartRateHistory: true, width: 274, height: 40, ...bindings }
  expect(encodeBarChart(decodeBarChart(chart as any) as any)).toMatchObject(bindings)
})
