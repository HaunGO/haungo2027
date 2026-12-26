import type { CSSProperties } from 'react';
import { Link, type To } from 'react-router';
import { Icon } from './Icon';
import { IconButton, type ForcedState } from './IconButton';

interface Toggle {
  on: boolean;
  onToggle: () => void;
}

export interface ControlRailProps {
  number: string;
  title: string;
  infoTo: To;
  archiveTo: To;
  /** Each optional control is hidden when it does not apply. */
  previousTo?: To | undefined;
  nextTo?: To | undefined;
  /** Accessible name for Previous, including the destination when known. */
  previousLabel?: string | undefined;
  /** Accessible name for Next, including the destination when known. */
  nextLabel?: string | undefined;
  onShuffle?: (() => void) | undefined;
  onReplay?: (() => void) | undefined;
  sound?: Toggle | undefined;
  fullscreen?: Toggle | undefined;
  /** The current world's rail colors. */
  colors: { fg: string; bg: string };
  forcedState?: ForcedState | undefined;
  /** Landmark name. Each rail on a page needs a distinct one. */
  label?: string | undefined;
}

export function ControlRail({
  number,
  title,
  infoTo,
  archiveTo,
  previousTo,
  nextTo,
  previousLabel = 'Previous',
  nextLabel = 'Next',
  onShuffle,
  onReplay,
  sound,
  fullscreen,
  colors,
  forcedState,
  label = 'Exhibition',
}: ControlRailProps) {
  const style = { '--rail-fg': colors.fg, '--rail-bg': colors.bg } as CSSProperties;

  return (
    <nav aria-label={label} className="hg-rail" style={style} data-rail>
      <Link
        to={infoTo}
        state={{ fromStage: true }}
        className="hg-rail-group hg-caption"
        aria-label={`${number} ${title}, info`}
        aria-haspopup="dialog"
        data-info-trigger
        data-force-state={forcedState}
      >
        <span className="font-mono">{number}</span> <span>{title}</span>
        <Icon name="info" className="size-4" />
      </Link>
      <ul className="hg-rail-group hg-controls">
        {previousTo !== undefined && (
          <li>
            <IconButton
              to={previousTo}
              icon="previous"
              label={previousLabel}
              forcedState={forcedState}
            />
          </li>
        )}
        {nextTo !== undefined && (
          <li>
            <IconButton to={nextTo} icon="next" label={nextLabel} forcedState={forcedState} />
          </li>
        )}
        {onShuffle && (
          <li>
            <IconButton
              onClick={onShuffle}
              icon="shuffle"
              label="Shuffle"
              forcedState={forcedState}
            />
          </li>
        )}
        {onReplay && (
          <li>
            <IconButton onClick={onReplay} icon="replay" label="Replay" forcedState={forcedState} />
          </li>
        )}
        {sound && (
          <li>
            <IconButton
              onClick={sound.onToggle}
              pressed={sound.on}
              icon={sound.on ? 'sound-on' : 'sound-off'}
              label="Sound"
              forcedState={forcedState}
            />
          </li>
        )}
        {fullscreen && (
          <li>
            <IconButton
              onClick={fullscreen.onToggle}
              pressed={fullscreen.on}
              icon={fullscreen.on ? 'fullscreen-exit' : 'fullscreen'}
              label="Fullscreen"
              forcedState={forcedState}
            />
          </li>
        )}
        <li>
          <IconButton to={archiveTo} icon="archive" label="Archive" forcedState={forcedState} />
        </li>
      </ul>
    </nav>
  );
}
