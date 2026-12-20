import { mapPage } from './osm-map-page';

const base = {
  van: { lat: 34.5578, lon: 76.1243 },
  me: null,
  vanLabel: 'The van',
  meLabel: 'You',
  surface: '#fff',
  text: '#000',
  primary: '#123456',
  danger: '#aa0000',
  border: '#cccccc',
  offlineMessage: 'The map needs a connection.',
};

describe('the map page', () => {
  it('carries OpenStreetMap attribution', () => {
    // Their tile policy asks for it, and a map that quietly drops it is a map that
    // gets the app blocked from the tile servers.
    expect(mapPage(base)).toContain('OpenStreetMap contributors');
  });

  it('opens on the van', () => {
    const html = mapPage(base);
    expect(html).toContain('34.5578');
    expect(html).toContain('76.1243');
  });

  it('exposes setPositions, so the board can move the pin without reloading', () => {
    // If this is ever renamed, the map silently stops following the van: the screen
    // still draws, the pin simply never moves again.
    expect(mapPage(base)).toContain('window.setPositions');
  });

  it('escapes a label into the document rather than injecting it', () => {
    // Labels are translated strings today, but the day one carries an apostrophe or a
    // tag this is the difference between a caption and a broken page.
    const html = mapPage({ ...base, vanLabel: '<script>alert("x")</script>' });
    expect(html).not.toContain('<script>alert');
    expect(html).toContain('&lt;script&gt;');
  });

  it('asks for tiles over https, by zoom, column and row', () => {
    expect(mapPage(base)).toContain("'https://tile.openstreetmap.org/'");
  });
});
