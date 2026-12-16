import assert from 'node:assert/strict'
import test from 'node:test'
import { ratingPlot, ratingSeries } from './ratings.ts'

test('rating history uses UTC dates, zero-based months and the last value on each day', () => {
  const series = ratingSeries([
    { name: 'rapid', points: [[2025, 0, 1, 1550], [2024, 11, 31, 1490], [2025, 0, 1, 1500]] },
    { name: 'blitz', points: [] }, { name: 'atomic' },
  ])
  assert.deepEqual([...series.keys()], ['rapid'])
  assert.deepEqual(series.get('rapid'), [
    { date: Date.parse('2024-12-31'), rating: 1490 },
    { date: Date.parse('2025-01-01'), rating: 1500 },
  ])
})

test('a quiet period leaves no extra observations on the chart', () => {
  const points = [1600, 1651, 1534].map((rating, i) => ({ rating, date: Date.UTC(2020 + i * i, 1, 5) }))
  const plot = ratingPlot(points)
  assert.deepEqual(plot.coordinates.map(p => p.x), [0, 50, 100])
  assert.ok(plot.coordinates.every(p => p.y >= 0 && p.y <= 100))
  assert.equal(plot.change, -66)
  assert.equal(plot.peak, 1651)
})

test('a single observation and a flat series stay centered vertically', () => {
  const point = { date: Date.UTC(2026, 1, 5), rating: 1400 }
  assert.deepEqual(ratingPlot([point]).coordinates, [{ x: 50, y: 50 }])
  assert.equal(ratingPlot([point, { ...point, date: point.date + 86400000 }]).path, 'M0.00,50.00 L100.00,50.00')
})
