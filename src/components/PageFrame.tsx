import { ViewTransition, type ReactNode } from 'react';
import { Link, NavLink } from 'react-router';
import { SITE_NAME, useDocumentTitle } from '../app/head';
import { CONTENT_ID, SkipLink } from './SkipLink';

export interface PageFrameProps {
  title: string;
  /** Short line under the title. */
  intro?: ReactNode;
  /** Phones get a small title, no intro and tighter margins, so the content comes first. */
  compact?: boolean;
  children?: ReactNode;
}

const navLinkClass = ({ isActive }: { isActive: boolean }) =>
  `hg-nav-link ${isActive ? 'text-ink' : 'text-muted'}`;

/** Layout for the pages around the exhibition: archive, about, styleguide and not found. */
export function PageFrame({ title, intro, compact = false, children }: PageFrameProps) {
  useDocumentTitle(title);

  return (
    <ViewTransition update="none">
      <div className="hg-page">
        <SkipLink />
        <header className="hg-page__header">
          <Link to="/" className="hg-nav-link font-display text-ink">
            {SITE_NAME}
          </Link>
          <nav aria-label="Site">
            <ul className="flex gap-2xs">
              <li>
                <NavLink to="/archive" className={navLinkClass}>
                  Archive
                </NavLink>
              </li>
              <li>
                <NavLink to="/about" className={navLinkClass}>
                  About
                </NavLink>
              </li>
            </ul>
          </nav>
        </header>
        <main
          id={CONTENT_ID}
          tabIndex={-1}
          className={`hg-page__main ${compact ? 'max-sm:px-s max-sm:pt-s max-sm:pb-m' : ''}`}
        >
          <h1
            tabIndex={-1}
            data-route-focus
            className={`font-display text-display text-ink ${compact ? 'max-sm:text-title' : ''}`}
          >
            {title}
          </h1>
          {intro && (
            <div
              className={`mt-s max-w-[40rem] text-title text-muted ${compact ? 'max-sm:hidden' : ''}`}
            >
              {intro}
            </div>
          )}
          {children}
        </main>
      </div>
    </ViewTransition>
  );
}
