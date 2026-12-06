/** Posting-time formatting, ported from the web app. */

/** "HH:MM" 24h → "9:00 AM, 6:30 PM" for display. */
export function formatPostingTimes(times: string[]): string {
  if (times.length === 0) return "—";
  return times
    .map((t) => {
      const [h = 0, m = 0] = t.split(":").map(Number);
      const suffix = h < 12 ? "AM" : "PM";
      const hour = h % 12 === 0 ? 12 : h % 12;
      return `${hour}:${String(m).padStart(2, "0")} ${suffix}`;
    })
    .join(", ");
}

/** Auto schedule: evenly spread `perDay` posts across 24h starting at 00:00. */
export function autoPostingTimes(perDay: number): string[] {
  const n = Math.max(1, Math.min(6, Math.round(perDay) || 1));
  return Array.from({ length: n }, (_, i) => {
    const minutes = Math.round((i * 24 * 60) / n);
    const h = Math.floor(minutes / 60) % 24;
    const m = minutes % 60;
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
  });
}
