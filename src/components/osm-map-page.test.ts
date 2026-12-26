import { mapPage } from './osm-map-page';

const base = {
  van: { lat: 34.5578, lon: 76.1243 },
  vanAccuracyM: null,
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

describe('the accuracy circle', () => {
  it('scales metres by the latitude, not the equator', () => {
    // 156543.03 m per pixel at zoom 0 is the equator's figure; at Kargil's 34.5° a
    // pixel covers about a fifth less ground. Using the equator's number would draw
    // the circle too small and tell the reader the fix is better than it is.
    expect(mapPage({ ...base, vanAccuracyM: 120 })).toContain(
      'Math.cos(van.lat * Math.PI / 180)',
    );
  });

  it('passes the radius through, and null when the phone did not say', () => {
    expect(mapPage({ ...base, vanAccuracyM: 120 })).toContain('vanAccuracy = 120');
    expect(mapPage({ ...base, vanAccuracyM: null })).toContain('vanAccuracy = null');
  });
});

describe('the zoom buttons', () => {
  // Anchoring on the screen centre is correct for a general map and wrong for this
  // one. With the van 80px off centre, a centre-anchored tap put it at 160px, the next
  // at 320px, and on a 360px phone it was gone — while the reader was watching it.
  // The van pin is the whole subject of the screen, so it is what the zoom holds still.
  it('zoom about the van, not the middle of the screen', () => {
    const html = mapPage(base);
    expect(html).toContain('setZoom(z + 1, vanAnchor())');
    expect(html).toContain('setZoom(z - 1, vanAnchor())');
    expect(html).toContain('function vanAnchor()');
  });

  it('leaves pinch anchored between the fingers', () => {
    // A pinch means "zoom about here" in a way a button does not, so it keeps its own
    // anchor. If this ever becomes vanAnchor() the gesture starts fighting the hand.
    const html = mapPage(base);
    expect(html).toContain('setZoom(z + 1, now.c)');
    expect(html).toContain('setZoom(z - 1, now.c)');
  });
});
