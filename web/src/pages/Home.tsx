/**
 * The public page.
 *
 * Everything stated here is something the app does today. No screenshots of screens
 * that do not exist, no Play Store badge while it is not on the Play Store, no
 * download button that downloads nothing. That is the same rule the app itself keeps
 * (spec 01.8 #4, no fake data) and it matters more here, because this page is the
 * first thing a villager or an official sees.
 */
export function Home({ onAdmin }: { onAdmin: () => void }) {
  return (
    <>
      <div className="wrap">
        <header className="top">
          <div className="brand">
            <span className="mark" aria-hidden="true">ب</span> Bespa
          </div>
          <nav>
            <a href="#what">What it carries</a>
            <a href="#languages">Languages</a>
            <a
              href="#admin"
              onClick={(e) => {
                e.preventDefault();
                onAdmin();
              }}
            >
              Administrator
            </a>
          </nav>
        </header>

        <section className="hero">
          <h1>The village, on the phone in your pocket.</h1>
          <p>
            Bespa carries the notices, the shared transport and the directory of{' '}
            <span className="where">Kargil, Drass, Sankoo and Zanskar</span> — the four
            districts of the Kargil region of Ladakh.
          </p>
          <p>
            It is built for the handsets people actually own, on the signal they
            actually have.
          </p>
        </section>
      </div>

      <div className="band">
        <div className="wrap" id="what">
          <h2>What it carries</h2>
          <p>
            Five parts, each because somebody in a village asked for it rather than
            because an app usually has one.
          </p>
          <div className="grid">
            <div className="card">
              <h3>Notices</h3>
              <p>
                What the panchayat and the district announce, pushed to the villages it
                covers — not left on a board nobody passes.
              </p>
            </div>
            <div className="card">
              <h3>Transport</h3>
              <p>
                Which vans are going where, right now, with seats left and a map of the
                vehicle so a seat can be claimed before it fills.
              </p>
            </div>
            <div className="card">
              <h3>Calendar</h3>
              <p>
                The valley's own year: the Hijri date beside the Gregorian one, and the
                days the village keeps.
              </p>
            </div>
            <div className="card">
              <h3>Directory</h3>
              <p>
                Neighbours, officials and the councillor who actually holds your seat,
                read from the Gazette rather than guessed.
              </p>
            </div>
            <div className="card">
              <h3>Places and weather</h3>
              <p>
                What is nearby and how far, and today's weather where you are — not the
                district headquarters an hour away.
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="wrap" id="languages">
        <section style={{ padding: '44px 0 8px', maxWidth: 'var(--measure)' }}>
          <h2 style={{ fontSize: 24, margin: '0 0 10px' }}>In the languages people read</h2>
          <p style={{ color: 'var(--ink-soft)', margin: '0 0 12px' }}>
            English, Urdu, and Purgi in all three of the scripts it is read in here —
            Latin, Perso-Arabic and Tibetan. Purgi is one language in three scripts, and
            choosing one of them would have chosen a readership.
          </p>
          <p style={{ color: 'var(--ink-soft)', margin: 0 }}>
            It works with no signal. Everything written is kept on the phone and sent
            when the network returns, because a valley road loses service for an hour at
            a time and an app that only works online is an app that does not work.
          </p>
        </section>

        <footer>
          Bespa is in testing in three villages and is not yet on the Play Store.{' '}
          <a
            href="#admin"
            onClick={(e) => {
              e.preventDefault();
              onAdmin();
            }}
          >
            Administrator sign-in
          </a>
        </footer>
      </div>
    </>
  );
}
