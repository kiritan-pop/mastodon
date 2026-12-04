import { useCallback } from 'react';

import { FormattedMessage } from 'react-intl';

import { useRouteMatch } from 'react-router-dom';

import { MegaphoneIcon } from '@phosphor-icons/react';

import { toggleShowAnnouncements } from 'mastodon/actions/announcements';
import { ToggleButton } from 'mastodon/components/button';
import { Announcements } from 'mastodon/features/announcements';
import { useHasAnnouncements } from 'mastodon/features/announcements/hooks';
import { useAppDispatch } from 'mastodon/store';

export const AnnouncementsKiriWrapper: React.FC = () => {
  const dispatch = useAppDispatch();
  const { hasAnnouncements, shouldShowAnnouncements, unreadAnnouncementCount } =
    useHasAnnouncements();

  // The notifications column renders the same announcements itself
  const isNotificationsPage = !!useRouteMatch('/notifications');

  const handleToggleAnnouncementsClick = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation();
      dispatch(toggleShowAnnouncements());
    },
    [dispatch],
  );

  if (!hasAnnouncements) {
    return null;
  }

  return (
    <div className='announcements__kiriwrapper'>
      <ToggleButton
        size='sm'
        variant='ghost'
        leadingIcon={MegaphoneIcon}
        active={shouldShowAnnouncements}
        onClick={handleToggleAnnouncementsClick}
        className='announcements__kiriwrapper__toggle'
      >
        {shouldShowAnnouncements ? (
          <FormattedMessage
            id='home.hide_announcements'
            defaultMessage='Hide announcements'
          />
        ) : (
          <FormattedMessage
            id='home.show_announcements'
            defaultMessage='Show announcements'
          />
        )}
        {unreadAnnouncementCount > 0 && (
          <span className='announcements__kiriwrapper__badge'>
            {unreadAnnouncementCount > 40 ? '40+' : unreadAnnouncementCount}
          </span>
        )}
      </ToggleButton>
      {shouldShowAnnouncements && !isNotificationsPage && <Announcements />}
    </div>
  );
};
