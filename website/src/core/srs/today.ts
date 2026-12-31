/** Today's progress: done = reviews + problem attempts so far, left = cards and re-solves still queued. */
export function todayCounts(x: {reviewsToday: number; attemptsToday: number; cardsLeft: number; resolvesLeft: number}) {
  const done = x.reviewsToday + x.attemptsToday;
  const left = x.cardsLeft + x.resolvesLeft;
  return {done, left, total: done + left};
}
