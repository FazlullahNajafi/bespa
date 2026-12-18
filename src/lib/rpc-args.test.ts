import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Every `supabase.rpc()` call passes arguments the function actually takes.
 *
 * TypeScript checks the function *name* against `database.types.ts` and stops there:
 * the argument object is not checked at all. Passing
 * `{ totally_made_up_argument: 42 }` to a real function typechecks, lints, and fails
 * only when a villager taps the button — as `PGRST202`, "could not find the function
 * in the schema cache", which reads like a missing migration rather than a typo.
 *
 * That gap sits exactly where this repo's two safety nets are supposed to meet. pgTAP
 * proves the function exists with the right signature; tsc proves the client compiles;
 * neither looks at the join between them. Adding a parameter to an existing function
 * is the moment it bites, because the old call site still compiles.
 *
 * So this reads the call sites out of the source and checks them against the generated
 * types. Static, no database, no network — it runs wherever jest does.
 */

const ROOT = join(__dirname, '..');
const TYPES = join(ROOT, 'lib', 'database.types.ts');

/** Every `.ts`/`.tsx` under `src/`, tests excluded. */
function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) return sources(path);
    if (!/\.tsx?$/.test(entry) || /\.test\.tsx?$/.test(entry)) return [];
    return [path];
  });
}

/**
 * The argument names each function accepts, read out of the generated types.
 *
 * Parsed rather than imported because `Args` is a type, and a type cannot be
 * enumerated at runtime. The generator's output is stable and committed, so parsing it
 * is reading a checked-in artefact, not scraping something that moves.
 */
function argsByFunction(): Map<string, Set<string>> {
  const text = readFileSync(TYPES, 'utf8');
  const functions = text.slice(text.indexOf('Functions: {'));
  const out = new Map<string, Set<string>>();

  // `name: { Args: ...`, where the args are an object literal on one line or several,
  // or — for a function that takes none — the bare `never` the generator emits. Missing
  // that second form is how the first draft of this test reported four real functions
  // as absent from the types, which is the failure mode it exists to prevent.
  const re = /(\w+):\s*\{\s*Args:\s*(never|Record<[^>]*>|\{[^}]*\})/g;
  for (const [, name, args] of functions.matchAll(re)) {
    const names = args.startsWith('{')
      ? [...args.matchAll(/(\w+)\??:/g)].map((m) => m[1])
      : [];
    out.set(name, new Set(names));
  }
  return out;
}

/** `supabase.rpc('name', { a: ..., b: ... })` — the names passed, per call. */
function callsIn(source: string): { fn: string; args: string[]; line: number }[] {
  const calls: { fn: string; args: string[]; line: number }[] = [];
  const re = /\.rpc\(\s*'([a-z_0-9]+)'\s*(?:,\s*\{([\s\S]*?)\n\s*\}\s*\))?/g;

  for (const match of source.matchAll(re)) {
    const [whole, fn, body] = match;
    const line = source.slice(0, match.index).split('\n').length;
    // Top-level keys only: a nested object's keys are values, not argument names.
    const args: string[] = [];
    let depth = 0;
    for (const part of (body ?? '').split('\n')) {
      const key = depth === 0 ? /^\s*([a-z_0-9]+)\s*:/.exec(part) : null;
      if (key) args.push(key[1]);
      depth += (part.match(/[{[(]/g) ?? []).length - (part.match(/[}\])]/g) ?? []).length;
    }
    void whole;
    calls.push({ fn, args, line });
  }
  return calls;
}

describe('every rpc() call matches the generated signature', () => {
  const known = argsByFunction();
  const files = sources(ROOT).filter((f) => readFileSync(f, 'utf8').includes('.rpc('));

  it('finds the call sites at all, so a passing run means something', () => {
    // Without this, a regex that silently matches nothing turns the whole suite green.
    expect(files.length).toBeGreaterThan(3);
    expect(known.size).toBeGreaterThan(40);
    expect(known.get('claim_live_seat')).toBeDefined();
  });

  it.each(files.map((f) => [f.slice(ROOT.length + 1), f]))('%s', (_label, file) => {
    const source = readFileSync(file, 'utf8');
    for (const { fn, args, line } of callsIn(source)) {
      const accepted = known.get(fn);
      expect(`${fn} at line ${line}`).toBe(
        accepted ? `${fn} at line ${line}` : `${fn} is not in database.types.ts`,
      );
      for (const arg of args) {
        // Spelled out so a failure names the function, the argument and what it could
        // have been, rather than printing `false !== true`.
        expect({
          call: `${fn}(${arg})`,
          takes: [...(accepted ?? [])].sort().join(', '),
        }).toEqual({
          call: accepted?.has(arg)
            ? `${fn}(${arg})`
            : `${fn} does not take "${arg}" — run npm run db:types if you just added it`,
          takes: [...(accepted ?? [])].sort().join(', '),
        });
      }
    }
  });
});
