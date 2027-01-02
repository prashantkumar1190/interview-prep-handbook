// "Progress changed" signal for the top bar. Kept apart from todayPlan so senders and listeners don't pull it into main.
export const PROGRESS_EVENT = 'prep:progress';
export const notifyProgress = () => window.dispatchEvent(new Event(PROGRESS_EVENT));
