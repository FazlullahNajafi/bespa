/**
 * Reading a translation aloud, to hear whether it sounds like the language.
 *
 * This is the browser's own `speechSynthesis` — no service, no key, nothing leaves the
 * machine. What it can honestly do differs by locale, and the screen says so rather
 * than letting a translator draw the wrong conclusion from a bad reading:
 *
 *  * **Urdu** has real voices on most systems (`ur-PK`, sometimes `ur-IN`). Where one
 *    is installed this is a genuine reading.
 *  * **Purgi in Perso-Arabic** has no voice anywhere. An Urdu voice applies Urdu's
 *    sound values to the same letters, which is close enough to catch a wrong vowel or
 *    a missing izafat and nowhere near a Purgi speaker.
 *  * **Purgi in Latin** has no voice either, and the fallback is an English or Hindi
 *    one reading romanisation by its own rules. That is useful for rhythm and syllable
 *    count — hearing `chu` come out as "choo" tells you the spelling will mislead — and
 *    it is not pronunciation.
 *  * **Purgi in Tibetan script** has nothing. `bo` voices do not ship on any desktop
 *    browser, and an English voice handed Tibetan codepoints reads nothing at all.
 *
 * The point is the first of those uses: a translator checks the shape of a phrase by
 * ear faster than by eye, and hearing "{{count}}" read out as "double curly count" is
 * the quickest way to notice a placeholder left in the spoken part of a sentence.
 */

export type Spoken =
  | { ok: true; voice: string; exact: boolean }
  | { ok: false; why: 'unsupported' | 'no-voice' | 'nothing-to-say' };

/** Voices to try, best first. The first entry is the locale's own. */
const PREFERRED: Record<string, string[]> = {
  ur: ['ur-PK', 'ur-IN', 'ur', 'hi-IN'],
  'bft-Arab': ['ur-PK', 'ur-IN', 'ur'],
  'bft-Latn': ['en-IN', 'hi-IN', 'en-GB', 'en-US', 'en'],
  'bft-Tibt': ['bo', 'bo-CN'],
  en: ['en-GB', 'en-US', 'en'],
};

/** Whether a locale has a voice of its very own, rather than a stand-in. */
export function hasOwnVoice(locale: string): boolean {
  return locale === 'ur' || locale === 'en';
}

export function voicesReady(): Promise<SpeechSynthesisVoice[]> {
  return new Promise((resolve) => {
    if (typeof speechSynthesis === 'undefined') return resolve([]);
    const now = speechSynthesis.getVoices();
    if (now.length > 0) return resolve(now);
    // Chrome loads them asynchronously and fires this once.
    const on = () => {
      speechSynthesis.removeEventListener('voiceschanged', on);
      resolve(speechSynthesis.getVoices());
    };
    speechSynthesis.addEventListener('voiceschanged', on);
    // Some builds never fire it when there are genuinely none installed.
    setTimeout(() => resolve(speechSynthesis.getVoices()), 1200);
  });
}

function pick(voices: SpeechSynthesisVoice[], locale: string) {
  const wanted = PREFERRED[locale] ?? PREFERRED.en;
  for (const tag of wanted) {
    const hit = voices.find((v) => v.lang.toLowerCase().replace('_', '-') === tag.toLowerCase())
      ?? voices.find((v) => v.lang.toLowerCase().replace('_', '-').startsWith(`${tag.toLowerCase()}-`));
    if (hit) return { voice: hit, exact: tag === wanted[0] };
  }
  return null;
}

/**
 * Say it. Resolves once speaking has STARTED, not when it finishes — a translator
 * clicking the next phrase should cut the current one off, which `cancel` does.
 */
export async function speak(text: string, locale: string): Promise<Spoken> {
  if (typeof speechSynthesis === 'undefined') return { ok: false, why: 'unsupported' };
  if (!text.trim()) return { ok: false, why: 'nothing-to-say' };

  const voices = await voicesReady();
  const chosen = pick(voices, locale);
  if (!chosen) return { ok: false, why: 'no-voice' };

  speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.voice = chosen.voice;
  utterance.lang = chosen.voice.lang;
  // Slower than talking. The job is to hear each syllable, not to listen to a sentence.
  utterance.rate = 0.85;
  speechSynthesis.speak(utterance);

  return { ok: true, voice: `${chosen.voice.name} (${chosen.voice.lang})`, exact: chosen.exact };
}

export function stopSpeaking() {
  if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel();
}
