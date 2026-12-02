import { initials, placeholderSrc } from './placeholder';

describe('placeholderSrc', () => {
  const svgOf = (src: string) => decodeURIComponent(src.replace('data:image/svg+xml;charset=utf-8,', ''));

  it('draws the initials and the name', () => {
    const svg = svgOf(placeholderSrc('person', 'Robert Downey Jr.'));
    expect(svg).toContain('>RD<');
    expect(svg).toContain('Robert Downey');
  });

  it('uses a wide frame for Episode stills and a tall one for posters', () => {
    expect(svgOf(placeholderSrc('episode', 'Pilot'))).toContain('viewBox="0 0 320 180"');
    expect(svgOf(placeholderSrc('movie', 'Iron Man'))).toContain('viewBox="0 0 200 300"');
  });

  it('escapes names so they cannot break the SVG', () => {
    const svg = svgOf(placeholderSrc('character', `Sir Harold 'The Happy' <Hogan>`));
    expect(svg).not.toContain('<Hogan>');
    expect(svg).toContain('&lt;Hogan&gt;');
  });

  it('falls back to "?" for a name with no letters', () => {
    expect(initials('...')).toBe('?');
  });
});
