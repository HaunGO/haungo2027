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
  /** Previous and Next stay visible; they disable when there is no destination. */
  previousTo?: To | undefined;
  nextTo?: To | undefined;
  /** Accessible name for Previous, including the destination when known. */
  previousLabel?: string | undefined;
  /** Accessible name for Next, including the destination when known. */
  nextLabel?: string | undefined;
  onShuffle?: (() => void) | undefined;
  onReplay?: (() => void) | undefined;
  /** Random, Replay, Sound and Fullscreen are hidden when they do not apply. */
  sound?: Toggle | undefined;
  fullscreen?: Toggle | undefined;
  /** The current piece's dock colors. */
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
  label = 'Controls',
}: ControlRailProps) {
  const style = { '--rail-fg': colors.fg, '--rail-bg': colors.bg } as CSSProperties;
  const noop = () => undefined;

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
      {/* Previous, Replay and Next stay together; Random sits between Next and Gallery. */}
      <ul className="hg-rail-group hg-dock">
        <li>
          {previousTo !== undefined ? (
            <IconButton
              to={previousTo}
              icon="previous"
              label={previousLabel}
              caption="Previous"
              forcedState={forcedState}
            />
          ) : (
            <IconButton
              icon="previous"
              label={previousLabel}
              caption="Previous"
              onClick={noop}
              disabled
              forcedState={forcedState}
            />
          )}
        </li>
        {onReplay && (
          <li>
            <IconButton
              onClick={onReplay}
              icon="replay"
              label="Replay"
              caption="Replay"
              primary
              forcedState={forcedState}
            />
          </li>
        )}
        <li>
          {nextTo !== undefined ? (
            <IconButton
              to={nextTo}
              icon="next"
              label={nextLabel}
              caption="Next"
              forcedState={forcedState}
            />
          ) : (
            <IconButton
              icon="next"
              label={nextLabel}
              caption="Next"
              onClick={noop}
              disabled
              forcedState={forcedState}
            />
          )}
        </li>
        {onShuffle && (
          <li>
            <IconButton
              onClick={onShuffle}
              icon="shuffle"
              label="Random"
              caption="Random"
              forcedState={forcedState}
            />
          </li>
        )}
        <li>
          <IconButton
            to={archiveTo}
            icon="archive"
            label="Gallery"
            caption="Gallery"
            forcedState={forcedState}
          />
        </li>
      </ul>
      {(sound ?? fullscreen) && (
        <ul className="hg-rail-group hg-utilities">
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
        </ul>
      )}
    </nav>
  );
}
