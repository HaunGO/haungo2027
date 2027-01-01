import type { CSSProperties } from 'react';
import { NavLink } from 'react-router';
import { HgWordmark } from './HgWordmark';
import { LocalNav } from './LocalNav';

export interface ShellChromeProps {
  /** Piece dock foreground on stages; pages use the site ink token. */
  colors?: { fg: string; bg: string } | undefined;
  localPlacement?: 'page' | 'piece' | undefined;
}

const siteLinkClass = ({ isActive }: { isActive: boolean }) =>
  `hg-nav-link${isActive ? ' hg-nav-link--current' : ''}`;

function SiteNav() {
  return (
    <nav className="hg-shell-chrome__bar" aria-label="Site">
      <HgWordmark />
      <NavLink to="/about" className={siteLinkClass}>
        Wut?
      </NavLink>
    </nav>
  );
}

/** Wordmark left, Wut? top-right, plus the Local strip when applicable. */
export function ShellChrome({ colors, localPlacement = 'page' }: ShellChromeProps) {
  const style = colors ? ({ '--shell-chrome-fg': colors.fg } as CSSProperties) : undefined;

  return (
    <header className={`hg-shell-chrome hg-shell-chrome--${localPlacement}`} style={style}>
      <SiteNav />
      <LocalNav placement={localPlacement} />
    </header>
  );
}
