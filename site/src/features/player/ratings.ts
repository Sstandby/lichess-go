import type { RatingHistory } from './api'

export interface RatingPoint {
  date: number
  rating: number
}

export function ratingSeries(entries: RatingHistory[]) {
  const series = new Map<string, RatingPoint[]>()
  for (const { name, points } of entries) {
    if (!points?.length) continue
    const days = new Map<number, number>()
    for (const [year, month, day, rating] of points) {
      const date = Date.UTC(year, month, day)
      if (Number.isFinite(date) && Number.isFinite(rating)) days.set(date, rating)
    }
    series.set(name, Array.from(days, ([date, rating]) => ({ date, rating })).sort((a, b) => a.date - b.date))
  }
  return series
}

// Space rated days equally so a long break doesn't imply a gradual rating change.
export function ratingPlot(points: RatingPoint[]) {
  const ratings = points.map(point => point.rating)
  const peak = Math.max(...ratings)
  const low = Math.min(...ratings)
  const padding = Math.max(5, (peak - low) * 0.045)
  const bottom = Math.max(0, peak === low ? low - 10 : Math.floor((low - padding) / 10) * 10)
  const step = Math.ceil((peak + padding - bottom) / 20) * 5
  const ticks = [4, 3, 2, 1, 0].map(n => bottom + n * step)
  const coordinates = points.map(({ rating }, index) => ({
    x: points.length === 1 ? 50 : index * 100 / (points.length - 1),
    y: (ticks[0] - rating) * 100 / (4 * step),
  }))
  const path = coordinates.map(({ x, y }, i) => `${i ? 'L' : 'M'}${x.toFixed(2)},${y.toFixed(2)}`).join(' ')
  return { ticks, peak, coordinates, path, change: ratings[ratings.length - 1] - ratings[0] }
}
