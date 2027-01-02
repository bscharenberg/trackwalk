/**
 * worlds-elite.mjs: keep juniors out of the elite World Championships results.
 *
 * DataRide files the 2011 and 2012 Worlds juniors in the elite sheets, ranked together. Juniors
 * race their own title at Worlds, so they come out and the elites are ranked among themselves.
 * World Cups are left alone: juniors appear in the
 * elite event there until 2016 and the podiums check out (docs/historical-data.md).
 */

// UCI points for an elite Worlds final, by finishing place. Place 61 and below scores 5.
function worldsPoints(rank) {
  const top = [300, 250, 200, 180, 160, 140, 130, 120, 110, 100, 95, 90, 85, 80]
  if (rank <= 14) return top[rank - 1]
  if (rank <= 33) return 108 - 2 * rank
  if (rank <= 60) return 75 - rank
  return 5
}

/**
 * rows: one final, ranked riders first. isJunior(row) → true for a rider aged 18 or under that year.
 * Returns the same array when there is nothing to remove. Ties stay ties.
 */
export function dropWorldsJuniors(rows, isJunior) {
  const elite = rows.filter(r => !isJunior(r))
  if (elite.length === rows.length) return rows
  let place = 0, lastOld = null, lastNew = null
  return elite.map(r => {
    if (r.rank == null) return r
    place++
    if (r.rank !== lastOld) { lastOld = r.rank; lastNew = place }
    return { ...r, rank: lastNew, points: worldsPoints(lastNew) }
  })
}
