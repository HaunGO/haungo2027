import { NavLink } from 'react-router';
import { isLocalDev } from '../app/dev';

const LINKS = [
  { to: '/archive', label: 'Archive' },
  { to: '/lab', label: 'Lab' },
  { to: '/styleguide', label: 'Styleguide' },
] as const;

const linkClass = ({ isActive }: { isActive: boolean }) =>
  `hg-local-nav__link ${isActive ? 'text-ink' : 'text-muted'}`;

export interface LocalNavProps {
  /** Site pages keep the bar in the header flow. Pieces pin it under the top controls. */
  placement?: 'page' | 'piece';
}

/** Local-only shortcuts. Production builds leave this out so the live header stays public. */
export function LocalNav({ placement = 'page' }: LocalNavProps) {
  if (!isLocalDev) return null;

  return (
    <nav aria-label="Local" className={`hg-local-nav hg-local-nav--${placement}`}>
      <span className="hg-local-nav__label">local</span>
      <ul className="hg-local-nav__links">
        {LINKS.map(({ to, label }) => (
          <li key={to}>
            <NavLink to={to} className={linkClass}>
              {label}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
