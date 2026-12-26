import { CODE_MAX_LENGTH, CODE_MIN_LENGTH, validateCode } from './validate';

/**
 * The code length is a project setting, and the hosted project was issuing eight digits
 * while this file insisted on six. Nothing failed loudly: the field capped at six, the
 * validator refused what was left, and sign-up was unreachable behind a screen that
 * looked right. Asserting the range is what stops that returning when someone changes
 * the dashboard.
 */
describe('email codes of the length the server actually sends', () => {
  it('accepts every length Supabase can be configured to send', () => {
    for (let n = CODE_MIN_LENGTH; n <= CODE_MAX_LENGTH; n += 1) {
      expect(validateCode('7'.repeat(n))).toBeUndefined();
    }
  });

  it('accepts the eight digits the hosted project issues', () => {
    expect(validateCode('22020999')).toBeUndefined();
  });

  it('still refuses a half-typed code and an overlong paste', () => {
    expect(validateCode('1'.repeat(CODE_MIN_LENGTH - 1))).toBe('auth.validation.codeLength');
    expect(validateCode('1'.repeat(CODE_MAX_LENGTH + 1))).toBe('auth.validation.codeLength');
  });

  it('still strips what comes with a pasted code', () => {
    expect(validateCode(' 220 209 ')).toBeUndefined();
  });
});
