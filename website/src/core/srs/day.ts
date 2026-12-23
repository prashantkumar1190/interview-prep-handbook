/** Local midnight at or before `now`: daily limits reset here, not at UTC midnight or after 24 h. */
export const startOfLocalDay = (now: number) => new Date(now).setHours(0, 0, 0, 0);
