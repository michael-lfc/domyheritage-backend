/**
 * Small helpers that turn raw numbers into text the UI can show
 * as-is, so every screen formats trips the same way.
 */

/** 2280 -> "38 min", 3900 -> "1 hr 5 min", 7200 -> "2 hr", 20 -> "1 min" */
export function formatDuration(totalSeconds: number): string {
  const totalMinutes = Math.max(1, Math.round(totalSeconds / 60));
  if (totalMinutes < 60) {
    return `${totalMinutes} min`;
  }

  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return minutes === 0 ? `${hours} hr` : `${hours} hr ${minutes} min`;
}

/** 450 -> "450 m", 12430 -> "12.4 km" */
export function formatDistance(meters: number): string {
  if (meters < 1000) {
    return `${Math.round(meters)} m`;
  }
  return `${(meters / 1000).toFixed(1)} km`;
}