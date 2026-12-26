import { Link } from 'react-router';
import { PageFrame } from '../components/PageFrame';

export function AboutPage() {
  return (
    <PageFrame
      title="About"
      intro="HaunGo.net is an evolving exhibition of identity: one name, many visual worlds."
    >
      <div className="mt-l grid max-w-[40rem] gap-l">
        <section aria-labelledby="about-project">
          <h2 id="about-project" className="font-display text-title text-ink">
            The project
          </h2>
          <p className="mt-xs text-muted">
            Every piece in the collection reinterprets the same name through typography, art,
            interaction, parody or code. Some move, some make sound, some sit perfectly still. The
            site itself is the portfolio piece.
          </p>
          <p className="mt-xs text-muted">
            Each visit or refresh opens a random world. The controls along the bottom move between
            worlds, replay an intro, turn sound on, go fullscreen or open the{' '}
            <Link to="/archive" className="hg-inline-link">
              archive
            </Link>
            . Sound stays off until you turn it on.
          </p>
        </section>

        <section aria-labelledby="about-maker">
          <h2 id="about-maker" className="font-display text-title text-ink">
            The maker
          </h2>
          <p className="mt-xs text-muted">
            HaunGo.net is designed and built by Brandon Haun, a creative developer, technologist,
            frontend engineer and independent digital artist. More of his work lives at{' '}
            <a href="https://brandonhaun.com/" className="hg-inline-link">
              brandonhaun.com
            </a>
            .
          </p>
        </section>

        <section aria-labelledby="about-contact">
          <h2 id="about-contact" className="font-display text-title text-ink">
            Contact
          </h2>
          {/* Placeholder until Brandon provides contact details. */}
          <p className="mt-xs text-muted">
            Commissions, collaborations and conversation are welcome. Direct contact details are
            coming soon; until then, reach Brandon through brandonhaun.com.
          </p>
        </section>

        <section aria-labelledby="about-colophon">
          <h2 id="about-colophon" className="font-display text-title text-ink">
            Colophon
          </h2>
          <p className="mt-xs text-muted">
            Built with React, TypeScript and Vite, and set in the typefaces already on your device.
            No tracking. The shared interface is documented in the{' '}
            <Link to="/styleguide" className="hg-inline-link">
              styleguide
            </Link>
            .
          </p>
        </section>
      </div>
    </PageFrame>
  );
}
