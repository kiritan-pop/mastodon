import classNames from 'classnames';

import { RelativeTimestamp } from 'mastodon/components/relative_timestamp';

interface NotificationGroupLabelProps {
  label: React.ReactNode;
  timestamp?: string;
  withSeparator?: boolean;
}

export const NotificationGroupLabel: React.FC<NotificationGroupLabelProps> = ({
  label,
  timestamp,
  withSeparator = false,
}) => (
  <h2
    className={classNames('notification-group__main__header__label', {
      'notification-group__main__header__label--single-line':
        Boolean(timestamp),
    })}
  >
    <span className='notification-group__main__header__label-text'>
      {label}
    </span>
    {timestamp && (
      <span className='notification-group__main__header__label-time'>
        {withSeparator && (
          <span className='notification-group__main__header__label-separator'>
            &middot;
          </span>
        )}
        <RelativeTimestamp timestamp={timestamp} />
      </span>
    )}
  </h2>
);
