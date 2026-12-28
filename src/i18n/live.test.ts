/**
 * The live translation layer can only ever add.
 *
 * This is the first thing that changes the words on a phone without passing through a
 * build, a review or an OTA, so the property worth guarding is not that it works — it
 * is that every way it can fail leaves the bundled strings exactly as they are. A
 * translator's work not arriving is a disappointment. A failed request taking the
 * app's words with it is a villager holding a blank screen in Kargil, and the second
 * is not worth risking for the first.
 */
const mockAdd = jest.fn();
const mockChange = jest.fn();

// `live.ts` imports SUPPORTED from `./index`, and importing that module runs the real
// i18next init — so the mock has to carry `use().init()` as well as the two methods
// under test, or the suite dies before a single assertion.
jest.mock('i18next', () => {
  const instance = {
    language: 'bft-Latn',
    use: () => instance,
    init: () => undefined,
    addResourceBundle: (...a: unknown[]) => mockAdd(...a),
    changeLanguage: (...a: unknown[]) => mockChange(...a),
  };
  return { __esModule: true, default: instance };
});

const mockSelect = jest.fn();
jest.mock('@/lib/supabase', () => ({
  supabase: { from: () => ({ select: () => ({ eq: () => mockSelect() }) }) },
}));

const mockStore: Record<string, string> = {};
jest.mock('@/lib/settings-store', () => ({
  readSettingSync: (k: string) => mockStore[k] ?? null,
  writeSettingSync: (k: string, v: string) => { mockStore[k] = v; },
  readLanguageSync: () => 'bft-Latn',
}));

// Imported after the mocks on purpose: the factories above close over the `mock*`
// spies, and importing `./live` pulls in `./index`, which runs the real i18next init
// the moment it is evaluated.
// eslint-disable-next-line import/first
import { applyCachedTranslations, refreshTranslations } from './live';

beforeEach(() => {
  mockAdd.mockClear();
  mockChange.mockClear();
  mockSelect.mockReset();
  for (const k of Object.keys(mockStore)) delete mockStore[k];
});

describe('fetching the layer', () => {
  it('lays a flat key over the bundle as the nested shape i18next wants', async () => {
    mockSelect.mockResolvedValue({
      data: [{ key: 'theme.hints.seasonal', text: 'Gun la…' }], error: null,
    });
    const n = await refreshTranslations('bft-Latn');

    expect(n).toBe(1);
    const [lng, ns, resources, deep, overwrite] = mockAdd.mock.calls[0];
    expect(lng).toBe('bft-Latn');
    expect(ns).toBe('translation');
    expect(resources).toEqual({ theme: { hints: { seasonal: 'Gun la…' } } });
    // Deep and overwriting, or it replaces the whole `theme` subtree with this one key
    // and every other theme string on the screen disappears.
    expect(deep).toBe(true);
    expect(overwrite).toBe(true);
  });

  it('leaves the bundled strings alone when the request fails', async () => {
    mockSelect.mockResolvedValue({ data: null, error: { message: 'offline' } });
    expect(await refreshTranslations('bft-Latn')).toBe(0);
    expect(mockAdd).not.toHaveBeenCalled();
  });

  it('leaves them alone when the request throws outright', async () => {
    mockSelect.mockRejectedValue(new Error('socket closed'));
    expect(await refreshTranslations('bft-Latn')).toBe(0);
    expect(mockAdd).not.toHaveBeenCalled();
  });

  it('applies nothing when the locale has no rows yet', async () => {
    mockSelect.mockResolvedValue({ data: [], error: null });
    expect(await refreshTranslations('bft-Tibt')).toBe(0);
    expect(mockAdd).not.toHaveBeenCalled();
  });

  it('never asks the server about English, which is the source', async () => {
    expect(await refreshTranslations('en')).toBe(0);
    expect(mockSelect).not.toHaveBeenCalled();
  });
});

describe('the cache', () => {
  it('puts last launch’s phrases up before the network is touched', async () => {
    mockSelect.mockResolvedValue({ data: [{ key: 'a.b', text: 'x' }], error: null });
    await refreshTranslations('bft-Latn');
    mockAdd.mockClear();

    applyCachedTranslations('bft-Latn');
    expect(mockAdd).toHaveBeenCalledWith(
      'bft-Latn', 'translation', { a: { b: 'x' } }, true, true,
    );
  });

  it('ignores a cache written for a different language', async () => {
    mockSelect.mockResolvedValue({ data: [{ key: 'a.b', text: 'x' }], error: null });
    await refreshTranslations('bft-Latn');
    mockAdd.mockClear();

    applyCachedTranslations('ur');
    expect(mockAdd).not.toHaveBeenCalled();
  });

  it('survives a corrupt cache rather than failing the launch', () => {
    mockStore['live-translations'] = '{ this is not json';
    expect(() => applyCachedTranslations('bft-Latn')).not.toThrow();
    expect(mockAdd).not.toHaveBeenCalled();
  });
});
