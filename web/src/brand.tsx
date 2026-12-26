/**
 * The one place the logo lives.
 *
 * **To change the logo, replace `public/logo.svg` and nothing else.** The header below
 * and the favicon in `index.html` both read that path, so a new file is the whole job.
 * If you move to a PNG, change `LOGO` here and the `<link rel="icon">` in index.html —
 * two lines, both named in docs/running-the-admin-site.md.
 *
 * It is a component rather than an `<img>` scattered through the pages so that a logo
 * with its own background, or one needing different spacing, is a change in one file
 * instead of a hunt.
 */
export const LOGO = '/logo.svg';

export function Brand() {
  return (
    <div className="brand">
      <span className="mark">
        <img src={LOGO} alt="" width={22} height={22} />
      </span>
      Bespa
    </div>
  );
}
