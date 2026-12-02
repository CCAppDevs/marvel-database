/** Display helpers shared by the record pages. */

/** "1965-04-04" → "April 4, 1965"; null stays null. */
export function formatDate(iso: string | null): string | null {
  if (!iso) return null;
  const d = new Date(`${iso}T00:00:00`);
  return Number.isNaN(d.getTime())
    ? iso
    : d.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
}

/** A Series run: "2021–2024", "2021–" when still running is unknown, or just "2021". */
export function yearRange(start: number | null, end: number | null): string {
  if (start == null) return end == null ? '' : String(end);
  if (end == null || end === start) return String(start);
  return `${start}–${end}`;
}

/** "1 episode", "4 episodes". */
export function plural(n: number, one: string, many = `${one}s`): string {
  return `${n} ${n === 1 ? one : many}`;
}

/** An Episode's short label: "S1E3: Title", "S1E3", or its title alone when unnumbered. */
export function episodeLabel(e: { seasonNumber: number | null; episodeNumber: number | null; title: string | null }): string {
  const code =
    e.seasonNumber != null && e.episodeNumber != null ? `S${e.seasonNumber}E${e.episodeNumber}` : null;
  if (code && e.title) return `${code}: ${e.title}`;
  return code ?? e.title ?? 'Episode';
}

/** End a phrase with a full stop unless it already has one. */
export function sentence(s: string): string {
  return /[.!?]$/.test(s.trim()) ? s.trim() : `${s.trim()}.`;
}
