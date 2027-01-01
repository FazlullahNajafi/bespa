import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { readSettingSync } from '@/lib/settings-store';
import { storedThemeChoice, THEME_CHOICES, type ThemeChoice } from './theme-choice';

jest.mock('@/lib/settings-store', () => ({
  readSettingSync: jest.fn(),
  writeSettingSync: jest.fn(),
  readLanguageSync: jest.fn(() => 'en'),
}));

const read = readSettingSync as jest.MockedFunction<typeof readSettingSync>;

/**
 * Six themes in one list, and what must not drift about them.
 */
describe('the stored choice', () => {
  afterEach(() => jest.clearAllMocks());

  it('offers six, in the order the screen shows them', () => {
    expect(THEME_CHOICES).toEqual([
      'system', 'light', 'dark', 'seasonal', 'muharram', 'eid',
    ]);
  });

  it('defaults to following the phone', () => {
    read.mockReturnValue(null);
    expect(storedThemeChoice()).toBe('system');
  });

  it.each(THEME_CHOICES)('reads back %s', (choice) => {
    read.mockReturnValue(choice);
    expect(storedThemeChoice()).toBe(choice as ThemeChoice);
  });

  /**
   * The key is `scheme`, the one the three-way choice already used, so a phone that had
   * chosen Light or Dark before this keeps it. Renaming the key would have silently
   * reset every phone to "follow the device" — a small thing, and precisely the kind
   * nobody would connect to a release.
   */
  it('still reads what the old three-way chooser wrote', () => {
    read.mockReturnValue('dark');
    expect(storedThemeChoice()).toBe('dark');
    expect(read).toHaveBeenCalledWith('scheme');
  });

  it('ignores a value that is not a theme', () => {
    read.mockReturnValue('mauve');
    expect(storedThemeChoice()).toBe('system');
  });

  /**
   * This runs inside the provider's `useState` initialiser — the first render of the
   * whole app. Anything thrown here is a white screen on launch with no error visible
   * to anyone, a fault this project has already shipped once by another route. The
   * colour of a screen is never worth that.
   */
  it('survives storage throwing rather than failing the launch', () => {
    read.mockImplementation(() => { throw new Error('no storage'); });
    expect(() => storedThemeChoice()).not.toThrow();
    expect(storedThemeChoice()).toBe('system');
  });
});

/**
 * The screen is read as source, the way `osm-map-page.test.ts` does, because these are
 * claims about what it draws rather than about what a function returns.
 */
describe('the Appearance screen', () => {
  const source = readFileSync(
    join(__dirname, '..', 'app', 'profile', 'theme.tsx'),
    'utf8',
  );

  it('draws one row per theme and nothing else', () => {
    expect(source).toMatch(/THEME_CHOICES\.map/);
    // The switches are gone. A Switch here would mean the second card came back.
    expect(source).not.toMatch(/\bSwitch\b/);
  });

  /**
   * `theme.following` must interpolate the DEVICE scheme. Reading the resolved one made
   * the row answer with its own effect: choosing Dark made it say the phone was dark.
   */
  it('reports the phone, not its own output, under "Follow my phone"', () => {
    const row = /t\('theme\.following',\s*\{\s*scheme:\s*t\(`theme\.options\.\$\{(\w+)\}`\)/.exec(source);
    expect(row).not.toBeNull();
    expect(row?.[1]).toBe('deviceScheme');
    expect(source).toMatch(/const deviceScheme = useDeviceScheme\(\)/);
  });

  /**
   * Muharram forces dark, so its strip must be built from the dark palette whatever the
   * reader chose. Built from the current one it came out cream, navy and terracotta on
   * a light phone, under a line reading "the whole month in black, with green and red".
   * Only a device showed that.
   */
  it('previews a dark-forcing season in dark', () => {
    expect(source).toContain('SEASONS_FORCING_DARK.includes(season)');
  });

  /**
   * A row previews the scheme it would GIVE you, not the one on screen. Drawn in the
   * current scheme, Dark showed cream, navy and apricot on a light phone — exactly the
   * palette choosing it would replace. Only a device showed it.
   */
  it('previews light and dark in their own scheme, not the current one', () => {
    expect(source).toMatch(/function schemeForPreview/);
    expect(source).toMatch(/if \(choice === 'light'\) return 'light';/);
    expect(source).toMatch(/if \(choice === 'dark'\) return 'dark';/);
    expect(source).toMatch(/schemeForPreview\(option, deviceScheme, scheme\)/);
  });

  /**
   * The hints ARE the explanation — "Black, with green and red. Al…" tells a reader
   * nothing, and every one of them overran a single line on a 720-wide phone.
   */
  it('gives the hints room to be read', () => {
    expect(source).toContain('subtitleLines={2}');
  });

  /**
   * A closed observance keeps its tick. With `&& !closed` the list came up with nothing
   * ticked at all for anyone whose choice was out of season — no answer to "which theme
   * am I on?", and no hint why the app looked ordinary. Dormant is not discarded.
   */
  it('still ticks an observance that is out of season', () => {
    expect(source).toContain('selected={option === choice}');
    expect(source).not.toContain('selected={option === choice && !closed}');
  });

  /**
   * Every row carries its colours. Dropping the strip breaks nothing a reader would
   * notice — the list still draws and the tick still moves — so it is asserted.
   */
  it('shows every row the palette it would draw', () => {
    expect(source).toMatch(/<Swatch/);
    expect(source).toMatch(/semantic\(/);
    expect(source).toMatch(/seasonForPreview/);
  });
});

/**
 * Pointing glyphs, which `react-native-svg` will not turn for a mirrored layout.
 */
describe('icons that point somewhere', () => {
  const source = readFileSync(
    join(__dirname, '..', 'components', 'icon.tsx'),
    'utf8',
  );

  /**
   * `BackLink` flipped its own arrow and was the only caller that did, so the nine
   * `chevron` drill-downs in lists went on pointing the English way in Urdu — and a
   * chevron is the one glyph in a row that says which way it opens. Doing it inside
   * `Icon` is what makes it true at every call site instead of the ones someone
   * remembered.
   */
  it('mirrors every pointing glyph in RTL, inside Icon', () => {
    expect(source).toContain('I18nManager.isRTL && MIRROR_IN_RTL.has(name)');
    for (const name of ['back', 'arrow', 'chevron', 'send', 'logout']) {
      expect(source).toMatch(new RegExp(`MIRROR_IN_RTL[^\\n]*'${name}'`));
    }
  });

  it('does not mirror a glyph that has no direction', () => {
    const line = /const MIRROR_IN_RTL[^\n]*/.exec(source)?.[0] ?? '';
    for (const name of ['home', 'calendar', 'flag-filled', 'mosque', 'check']) {
      expect(line).not.toContain(`'${name}'`);
    }
  });

  it('leaves BackLink with no mirroring of its own', () => {
    const backLink = readFileSync(
      join(__dirname, '..', 'components', 'back-link.tsx'),
      'utf8',
    );
    expect(backLink).not.toContain('scaleX');
    expect(backLink).not.toContain('I18nManager');
  });
});

/**
 * Urdu rows are laid out left to right on purpose.
 *
 * Android mirrors a `row` under `forceRTL`, which puts a leading icon on the right and
 * the chevron on the left. That is the standard reading of RTL and it is not what was
 * asked for: every icon should follow the Urdu text, list rows included, so the icon
 * sits left and the chevron right while the text inside stays right-aligned.
 *
 * Asserted because `row-reverse` reads like a mistake to anyone who knows RTL, and the
 * obvious "fix" would put it back.
 */
describe('rows that hold an icon beside text', () => {
  const read = (p: string) =>
    readFileSync(join(__dirname, '..', ...p.split('/')), 'utf8');

  it.each([
    ['components/list-row.tsx'],
    ['components/button.tsx'],
    ['app/(tabs)/profile.tsx'],
  ])('%s lays out left to right even in Urdu', (file) => {
    expect(read(file)).toMatch(/I18nManager\.isRTL \? 'row-reverse' : 'row'/);
  });

  it('and the list row still aligns its text to the layout', () => {
    expect(read('components/list-row.tsx')).toMatch(/I18nManager\.isRTL \? \('right' as const\)/);
  });
});
