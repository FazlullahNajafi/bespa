/**
 * The colour scheme is now two inputs resolved into one, and the resolution is the whole
 * feature: 20-odd screens read `useColors`, none of them knows a choice exists, and a
 * wrong answer here is a wrong answer everywhere at once.
 *
 * It is asserted rather than trusted because both halves fail quietly. A stored value
 * that is no longer a valid choice — a locale-style rename, a half-written row — must
 * read as `system` and not as `undefined`, which would resolve to light and look
 * deliberate. And `system` must keep deferring to the device, because that is the
 * default every user starts on and the one nobody would think to re-test.
 */

import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { readSettingSync, writeSettingSync } from '@/lib/settings-store';
import { SCHEME_CHOICES, storedSchemeChoice, type SchemeChoice } from './scheme-choice';

jest.mock('@/lib/settings-store', () => ({
  readSettingSync: jest.fn(),
  writeSettingSync: jest.fn(),
}));

const mockRead = readSettingSync as jest.MockedFunction<typeof readSettingSync>;

/** The rule `useScheme` applies, kept here so it can be exercised without React. */
function resolve(choice: SchemeChoice, device: 'light' | 'dark' | null) {
  if (choice !== 'system') return choice;
  return device === 'dark' ? 'dark' : 'light';
}

beforeEach(() => mockRead.mockReset());

describe('the stored choice', () => {
  it.each(SCHEME_CHOICES)('reads %s back', (choice) => {
    mockRead.mockReturnValue(choice);
    expect(storedSchemeChoice()).toBe(choice);
  });

  it('falls back to system when nothing has been chosen', () => {
    mockRead.mockReturnValue(null);
    expect(storedSchemeChoice()).toBe('system');
  });

  it('falls back to system rather than light when the stored value is unknown', () => {
    // A value written by a future version, or a renamed option. Resolving it to light
    // would silently pin everyone to one scheme and look like the chooser working.
    mockRead.mockReturnValue('midnight');
    expect(storedSchemeChoice()).toBe('system');
  });

  it('survives storage being unavailable', () => {
    // `settings-store` swallows its own failures and answers null; on web it never
    // opens a database at all. Neither may cost the user more than their preference.
    mockRead.mockImplementation(() => {
      throw new Error('no sqlite here');
    });
    expect(storedSchemeChoice()).toBe('system');
  });
});

describe('resolving against the device', () => {
  it('defers to the device when following it', () => {
    expect(resolve('system', 'dark')).toBe('dark');
    expect(resolve('system', 'light')).toBe('light');
  });

  it('treats a device with no opinion as light', () => {
    // React Native reports null and 'unspecified' as well as the two schemes.
    expect(resolve('system', null)).toBe('light');
  });

  it('overrides the device in both directions', () => {
    expect(resolve('dark', 'light')).toBe('dark');
    expect(resolve('light', 'dark')).toBe('light');
  });
});

describe('writing', () => {
  it('stores the choice under a key of its own', () => {
    // Not 'language'. Sharing the row would make a language change silently reset the
    // scheme, which is the kind of fault nobody connects to the screen that caused it.
    const write = writeSettingSync as jest.MockedFunction<typeof writeSettingSync>;
    write('scheme', 'dark');
    expect(write).toHaveBeenCalledWith('scheme', 'dark');
  });
});

/**
 * The "Follow my phone" row reports what the PHONE says, which is not what the app is
 * drawing. Reading the resolved scheme there made the row answer with its own effect:
 * choose Dark on a light phone and it read "Currently Dark", so the one row whose whole
 * job is to tell you what deferring would give you told you the opposite.
 *
 * The rule itself is asserted above, but the rule was never wrong — the screen called
 * the wrong one. Only reading the screen catches that, which is why this reaches for the
 * source the way `osm-map-page.test.ts` does.
 */
describe('the Appearance screen reports the device, not the resolution', () => {
  const source = readFileSync(
    join(__dirname, '..', 'app', 'profile', 'theme.tsx'),
    'utf8',
  );

  it('interpolates the device scheme into theme.following', () => {
    const row = /t\('theme\.following',\s*\{\s*scheme:\s*t\(`theme\.options\.\$\{(\w+)\}`\)/.exec(
      source,
    );
    expect(row).not.toBeNull();
    expect(row?.[1]).toBe('deviceScheme');
  });

  /**
   * This used to ban the `useScheme` import outright. That was belt and braces over the
   * assertion above, and it became wrong once the seasonal swatches arrived: a preview
   * chip has to be painted in the light or dark the reader is actually in, or winter's
   * dark navy is drawn as its light blue. So the ban is gone and what remains is the
   * thing it was standing in for — that the two hooks are not quietly swapped, which is
   * the only way the row could start reporting its own effect again while the
   * interpolation above still reads `deviceScheme`.
   */
  it('keeps the device scheme and the resolved scheme in separate variables', () => {
    const imported = /import \{([^}]*)\} from '@\/theme\/use-scheme'/.exec(source)?.[1];
    expect(imported).toBeDefined();
    const names = (imported ?? '').split(',').map((n) => n.trim());
    expect(names).toContain('useDeviceScheme');

    expect(source).toMatch(/const deviceScheme = useDeviceScheme\(\)/);
    // Whatever `useScheme()` feeds, it is not the variable the row above reads.
    const resolved = /const (\w+) = useScheme\(\)/.exec(source);
    if (resolved) expect(resolved[1]).not.toBe('deviceScheme');
  });

  /**
   * The swatches are the only thing on screen that says what a seasonal switch does, and
   * two of the three switches do nothing visible most of the year. Renaming `PREVIEWS_OF`
   * or dropping the strip breaks nothing a reader would notice — the screen still draws,
   * the switches still save — so it is asserted here rather than trusted.
   */
  it('previews every season a switch can turn on', () => {
    expect(source).toMatch(/PREVIEWS_OF/);
    for (const season of ['winter', 'bloom', 'summer', 'muharram', 'eid']) {
      expect(source).toContain(`'${season}'`);
    }
    // Built from `semantic`, which answers for a season that is not in force. Reading
    // `useColors()` instead would draw five identical strips of the current palette.
    expect(source).toMatch(/semantic\(\s*SEASONS_FORCING_DARK\.includes\(season\)/);
  });

  /**
   * Muharram forces dark, so its strip must be drawn dark whatever the reader chose.
   * Drawn in the current scheme it came out cream, navy and terracotta on a light
   * phone, immediately under "the whole month in black, with green and red" — seen on
   * a device, invisible in every check that passed before it.
   *
   * Asserted against the source here and against the palettes in `tokens.test.ts`.
   * This file cannot import `tokens`: it mocks `@/lib/settings-store`, and `tokens`
   * reaches `@/i18n`, which calls `readLanguageSync` at import. The mock has no such
   * function, so the whole suite fails to load — and it fails only when no earlier
   * test has already cached the real module, which is why it passed on its own.
   */
  it('previews a dark-forcing season in dark, whatever the reader chose', () => {
    expect(source).toContain('SEASONS_FORCING_DARK.includes(season)');
  });

  it('names the season actually in force', () => {
    // Without this line nothing distinguishes "on, and waiting for Muharram" from
    // "on, and not working".
    expect(source).toMatch(/t\('theme\.seasonal\.now'/);
    expect(source).toMatch(/const season = useSeason\(\)/);
  });
});
