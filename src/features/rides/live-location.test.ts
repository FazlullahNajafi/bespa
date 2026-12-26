import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const read = (p: string) => readFileSync(join(process.cwd(), p), 'utf8');
const provider = read('src/features/rides/live-location.tsx');
const screen = read('src/app/rides/go-live.tsx');
const layout = read('src/app/_layout.tsx');

/**
 * These read the source rather than render, the way `osm-map-page.test.ts` does, because
 * every claim here is about *where* the loop lives. Rendering the screen would prove the
 * toggle works and say nothing about the thing that was broken: the fixes stopped when
 * the driver navigated away, and the toggle went on saying "Sharing".
 */
describe('the driver position loop', () => {
  it('lives above the screen, not inside it', () => {
    expect(provider).toContain('setInterval');
    expect(screen).not.toContain('setInterval');
    expect(screen).not.toContain('getPreciseFix');
  });

  it('is mounted above the navigator, so leaving the screen does not unmount it', () => {
    expect(layout).toContain('<LiveLocationProvider>');
    const open = layout.indexOf('<LiveLocationProvider>');
    const nav = layout.indexOf('<RootNavigator />');
    const close = layout.indexOf('</LiveLocationProvider>');
    expect(open).toBeGreaterThan(-1);
    expect(nav).toBeGreaterThan(open);
    expect(close).toBeGreaterThan(nav);
  });

  // The privacy line this app holds: no background grant and no foreground service, so
  // a van stops moving the moment Bespa is not in front. Watching AppState is what
  // makes that true at once rather than whenever the OS gets round to throttling
  // timers. Dropping it would quietly turn this into a tracking app.
  it('stops when the app is not in front', () => {
    expect(provider).toContain("AppState.addEventListener('change'");
    expect(provider).toContain("s === 'active'");
    expect(provider).toMatch(/if \(!sharing \|\| !liveId \|\| !active\) return;/);
  });

  it('asks for no background location anywhere', () => {
    expect(provider).not.toMatch(/startLocationUpdatesAsync|BACKGROUND_LOCATION|foregroundService/);
  });

  it('turns sharing off when the ride has gone, rather than lying about it', () => {
    // A post that throws means the ride ended or the 45 minutes ran out. Leaving the
    // toggle on would tell the driver they are on the board when they are not.
    expect(provider).toContain('} catch {');
    expect(provider).toMatch(/catch \{[\s\S]*setSharingState\(false\)/);
  });

  it('does not remember sharing between rides', () => {
    expect(provider).toContain('useState(false)');
  });

  it('still posts every thirty seconds', () => {
    expect(provider).toContain('EVERY_MS = 30_000');
  });
});
