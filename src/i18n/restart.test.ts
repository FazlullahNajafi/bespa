import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { I18nManager } from 'react-native';

import { applyLanguage, FACE_SET_OF, SCRIPT_OF, SUPPORTED, type Language } from './index';

/**
 * Switching language asks for a relaunch whenever the switch needs one.
 *
 * `theme/tokens` resolves the faces and the line heights **once, at import**, because 59
 * screens read that frozen object directly. So a change of script or of typeface does not
 * reach the screen on its own: the strings change, the type does not, and the app sits
 * there half-switched until something restarts it.
 *
 * For a long time `applyLanguage` asked for a relaunch only when the layout direction
 * flipped. Urdu therefore worked, and only by luck — it is the one locale that happens to
 * be right-to-left. English to Purgi (Tibetan) is left-to-right both ways, so its 1.7x
 * line heights never arrived; English to Purgi (Latin) changes the typeface and nothing
 * else, so the picker would have appeared to do nothing whatsoever.
 *
 * Asserted across every ordered pair of the five locales rather than on the cases that
 * were wrong, because a sixth locale is a table entry and nobody will think to come back
 * here for it.
 */
describe('applyLanguage asks for a relaunch when one is owed', () => {
  const was = I18nManager.isRTL;
  afterAll(() => {
    I18nManager.allowRTL(was);
    I18nManager.forceRTL(was);
    applyLanguage('en');
  });

  const pairs = SUPPORTED.flatMap((from) =>
    SUPPORTED.filter((to) => to !== from).map((to) => [from, to] as [Language, Language]),
  );

  it.each(pairs)('%s to %s', (from, to) => {
    applyLanguage(from);

    const { needsRestart } = applyLanguage(to);

    const metricsDiffer =
      SCRIPT_OF[from] !== SCRIPT_OF[to] || FACE_SET_OF[from] !== FACE_SET_OF[to];
    if (metricsDiffer) {
      expect(needsRestart).toBe(true);
    }
  });

  it('does not ask for one when nothing about the type changes', () => {
    // There is no such pair among today's five — every switch changes the script, the
    // faces or the direction — so this asserts the shape rather than an example: a
    // language switched to itself is the only no-op, and it must not demand a relaunch.
    applyLanguage('bft-Latn');
    expect(applyLanguage('bft-Latn').needsRestart).toBe(false);
  });
});

/**
 * Where a locale goes when it has no phrase of its own.
 */
describe('the fallback chain', () => {
  const source = readFileSync(join(__dirname, 'index.ts'), 'utf8');

  /**
   * Found on the device. Perso-Arabic Purgi has 9 strings of 837, and every other
   * label came up in English — on a screen already right-to-left and already drawing
   * Nastaliq. Somebody who reads Perso-Arabic reads Urdu, and Urdu is 836 of 837 done.
   */
  it('sends the two Arabic-and-Tibetan registers through Urdu first', () => {
    expect(source).toMatch(/'bft-Arab':\s*\['ur', 'en'\]/);
    expect(source).toMatch(/'bft-Tibt':\s*\['ur', 'en'\]/);
  });

  /**
   * Latin Purgi does not. Its reader chose the Latin alphabet; Urdu's script would be
   * the surprise there, not the help.
   */
  it('leaves Latin Purgi on English', () => {
    expect(source).not.toMatch(/'bft-Latn':\s*\['ur'/);
    expect(source).toMatch(/default:\s*\['en'\]/);
  });
});
