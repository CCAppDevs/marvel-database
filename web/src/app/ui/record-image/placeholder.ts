import type { Image } from '@marvel/shared';

/** The record kinds that carry an Image. */
export type RecordKind = 'person' | 'character' | 'movie' | 'series' | 'episode';

/** Frame of an Image: portrait (Person, Character), poster (Movie, Series) or still (Episode). */
export type ImageShape = 'portrait' | 'poster' | 'still';

export const DEFAULT_SHAPE: Record<RecordKind, ImageShape> = {
  person: 'portrait',
  character: 'portrait',
  movie: 'poster',
  series: 'poster',
  episode: 'still',
};

const SIZE: Record<ImageShape, [number, number]> = {
  portrait: [200, 300],
  poster: [200, 300],
  still: [320, 180],
};

/** Theatre palette per kind, so a placeholder still says what sort of record it stands for. */
const PALETTE: Record<RecordKind, { bg: string; accent: string; fg: string }> = {
  person: { bg: '#3a1420', accent: '#6b2a3a', fg: '#ECE9E4' },
  character: { bg: '#241018', accent: '#8a5a66', fg: '#FFC857' },
  movie: { bg: '#14060A', accent: '#FFC857', fg: '#FFC857' },
  series: { bg: '#1d070d', accent: '#8a5a66', fg: '#ECE9E4' },
  episode: { bg: '#2b0b14', accent: '#8a5a66', fg: '#ECE9E4' },
};

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

export function initials(name: string): string {
  const words = name.replace(/[^\p{L}\p{N} ]/gu, '').split(/\s+/).filter(Boolean);
  return (
    words
      .slice(0, 2)
      .map((w) => w[0])
      .join('')
      .toUpperCase() || '?'
  );
}

/** Break a name into at most `max` lines of about `width` characters. */
function wrap(name: string, width: number, max: number): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of name.split(/\s+/).filter(Boolean)) {
    if (line && (line + ' ' + word).length > width) {
      lines.push(line);
      line = word;
    } else line = line ? `${line} ${word}` : word;
  }
  if (line) lines.push(line);
  if (lines.length > max) {
    lines.length = max;
    lines[max - 1] = lines[max - 1]!.replace(/.{0,1}$/, '…');
  }
  return lines;
}

/**
 * A generated SVG placeholder (as a data URL) for a record with no Image: big initials,
 * a silhouette (portrait) or dashed frame (poster, still), and the name underneath.
 */
export function placeholderSrc(kind: RecordKind, name: string, shape: ImageShape = DEFAULT_SHAPE[kind]): string {
  const [w, h] = SIZE[shape];
  const { bg, accent, fg } = PALETTE[kind];
  const still = shape === 'still';
  const art =
    shape === 'portrait'
      ? `<circle cx="${w / 2}" cy="${h * 0.3}" r="${w * 0.18}" fill="${accent}"/>` +
        `<path d="M${w * 0.14} ${h * 0.7} Q${w / 2} ${h * 0.36} ${w * 0.86} ${h * 0.7} Z" fill="${accent}"/>`
      : `<rect x="${w * 0.06}" y="${h * 0.06}" width="${w * 0.88}" height="${h * 0.88}" fill="none" stroke="${accent}" stroke-width="3" stroke-dasharray="8 6"/>`;
  const initialsY = shape === 'portrait' ? h * 0.3 : still ? h * 0.4 : h * 0.42;
  const lines = wrap(name, still ? 26 : 16, 2);
  const nameSize = still ? 18 : 19;
  const nameY = shape === 'portrait' ? h * 0.8 : still ? h * 0.74 : h * 0.66;
  const text =
    `<text x="50%" y="${initialsY}" text-anchor="middle" dominant-baseline="middle" font-family="Bebas Neue, Impact, sans-serif" font-size="${Math.round(w / (still ? 6 : 4.4))}" fill="${fg}">${esc(initials(name))}</text>` +
    lines
      .map(
        (l, i) =>
          `<text x="50%" y="${nameY + i * nameSize * 1.15}" text-anchor="middle" font-family="Archivo Narrow, Arial Narrow, sans-serif" font-size="${nameSize}" font-weight="700" fill="${fg}" opacity=".85">${esc(l)}</text>`,
      )
      .join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><rect width="100%" height="100%" fill="${bg}"/>${art}${text}</svg>`;
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}

/** The URL to show for a record: its Image, or a placeholder when it has none. */
export function imageSrc(image: Image, kind: RecordKind, name: string, shape?: ImageShape): string {
  return image?.url ?? placeholderSrc(kind, name, shape);
}
