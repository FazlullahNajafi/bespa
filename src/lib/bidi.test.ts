import { ltr } from './bidi';

describe('ltr', () => {
  it('wraps the value in an isolate', () => {
    expect(ltr('-14°')).toBe('\u2066-14°\u2069');
  });

  it('takes a number as readily as a string', () => {
    // The call sites build strings, but a bare number is the obvious thing to pass and
    // silently producing "undefined" would be worse than accepting it.
    expect(ltr(-14)).toBe('\u2066-14\u2069');
  });

  it('adds nothing a reader can see', () => {
    // Both are zero-width formatting characters. If either ever rendered, every
    // temperature in the app would grow a box — so this is worth pinning down.
    expect(ltr('5°').replace(/[\u2066\u2069]/g, '')).toBe('5°');
    expect(ltr('5°')).toHaveLength('5°'.length + 2);
  });
});
