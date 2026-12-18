import { Link, type To } from 'react-router';
import { Icon, type IconName } from './Icon';

/** Lets the styleguide show interaction states without real interaction. */
export type ForcedState = 'hover' | 'focus' | 'active';

interface CommonProps {
  icon: IconName;
  /** Accessible name; also shown as the native tooltip. */
  label: string;
  forcedState?: ForcedState | undefined;
}

interface LinkProps extends CommonProps {
  to: To;
  onClick?: never;
  pressed?: never;
  disabled?: never;
  /** Kept out of the tab order when the arrow keys already move between worlds. */
  tabIndex?: number | undefined;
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
    className: 'hg-icon-button',
    'data-force-state': props.forcedState,
  };
  const icon = <Icon name={props.icon} />;

  if (props.to !== undefined) {
    return (
      <Link to={props.to} tabIndex={props.tabIndex} {...shared}>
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
