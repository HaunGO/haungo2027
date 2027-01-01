import { Link, type To } from 'react-router';
import { Icon, type IconName } from './Icon';

/** Lets the styleguide show interaction states without real interaction. */
export type ForcedState = 'hover' | 'focus' | 'active';

interface CommonProps {
  icon: IconName;
  /** Accessible name; also shown as the native tooltip. */
  label: string;
  /** Visible word under the icon. The accessible name must contain it. */
  caption?: string | undefined;
  /** Filled action. Replay and Random share this weight in the dock. */
  primary?: boolean | undefined;
  forcedState?: ForcedState | undefined;
}

interface LinkProps extends CommonProps {
  to: To;
  onClick?: never;
  pressed?: never;
  disabled?: never;
}

interface ButtonProps extends CommonProps {
  to?: never;
  onClick: () => void;
  /** Makes the button a toggle, announced as pressed or not pressed. */
  pressed?: boolean | undefined;
  disabled?: boolean | undefined;
}

export type IconButtonProps = LinkProps | ButtonProps;

export function IconButton(props: IconButtonProps) {
  const shared = {
    'aria-label': props.label,
    title: props.label,
    className: `hg-icon-button ${props.caption ? 'hg-dock-button' : ''}`,
    'data-icon': props.icon,
    'data-primary': props.primary ? '' : undefined,
    'data-force-state': props.forcedState,
  };
  const icon = (
    <>
      <Icon name={props.icon} />
      {props.caption && <span className="hg-dock-button__caption">{props.caption}</span>}
    </>
  );

  if (props.to !== undefined) {
    return (
      <Link to={props.to} {...shared}>
        {icon}
      </Link>
    );
  }
  return (
    <button
      type="button"
      onClick={props.onClick}
      aria-pressed={props.pressed}
      disabled={props.disabled}
      {...shared}
    >
      {icon}
    </button>
  );
}
