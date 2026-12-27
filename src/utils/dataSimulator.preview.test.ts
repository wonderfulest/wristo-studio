import { afterEach, expect, it } from 'vitest'
import { getSimulatedBarChartSeries, clearPreviewPins, getPreviewPins, getSimulatedDataByName, getSimulatedDataByTokenCode, pinPreviewMetric, setDataSimulatorScenario, tickSimulatedData } from './dataSimulator'

afterEach(() => { clearPreviewPins(); setDataSimulatorScenario('default') })

it('pins manual values across ticks and exposes the same numbers in data and expression fields', () => {
  pinPreviewMetric('steps', 16000)
  pinPreviewMetric('hr', 221)
  pinPreviewMetric('battery', 0)
  tickSimulatedData()
  expect(getSimulatedDataByName('heart').numeric).toBe(221)
  expect(getSimulatedDataByName('distance').numeric).toBe(10)
  expect(getSimulatedDataByName('batteryDays').numeric).toBe(0)
  expect(getSimulatedDataByTokenCode('ds9')?.numeric).toBe(221)
  expect(getSimulatedDataByTokenCode('ds3')?.numeric).toBe(0)
  expect(getSimulatedDataByTokenCode('ai12')?.numeric).toBe(16000)
  pinPreviewMetric('hr', null)
  expect(getSimulatedDataByName('hr').numeric).toBeLessThanOrEqual(165)
  expect(getSimulatedDataByName('steps').numeric).toBe(16000)
})
it('bounds inputs, honors missing-data scenarios and clears overrides', () => {
  pinPreviewMetric('hr', 280)
  pinPreviewMetric('stress', -10)
  pinPreviewMetric('calories', NaN)
  pinPreviewMetric('bodyBattery', 50.8)
  expect(getPreviewPins()).toEqual({ hr: 240, stress: 0, bodyBattery: 51 })
  setDataSimulatorScenario('missing-data')
  expect(getSimulatedDataByName('hr').display).toBe('--')
  clearPreviewPins()
  expect(getPreviewPins()).toEqual({})
})

it('keeps the chart history stable during manual edits between ticks', () => {
  const history = getSimulatedBarChartSeries('steps')
  pinPreviewMetric('hr', 123)
  expect(getSimulatedBarChartSeries('steps')).toEqual(history)
})
