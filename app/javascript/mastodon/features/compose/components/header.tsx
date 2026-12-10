import { useCallback } from 'react';

import { defineMessages, FormattedMessage, useIntl } from 'react-intl';

import {
  MinusIcon,
  PushPinIcon,
  XIcon,
  ArrowSquareUpLeftIcon,
} from '@phosphor-icons/react';

import { IconButton, ToggleIconButton } from '@/mastodon/components/button';
import { iconWeight } from '@/mastodon/components/icon';
import { useViewportSize } from '@/mastodon/hooks/useViewportSize';
import {
  closeComposer,
  minimizeComposerToggle,
  selectIsMinimized,
} from '@/mastodon/reducers/slices/composer';
import {
  createAppSelector,
  useAppDispatch,
  useAppSelector,
} from '@/mastodon/store';

import { isPersistentComposerLayout } from '../kiri_persistent_composer';
import { useComposerPinned } from '../kiri_persistent_composer_hooks';
import classes from '../styles.module.scss';

import { selectComposeType } from './selectors';

const PushPinFillIcon = iconWeight(PushPinIcon, 'fill');

const messages = defineMessages({
  postNew: {
    id: 'compose.post.title.new',
    defaultMessage: 'New post',
  },
  postEdit: {
    id: 'compose.post.title.edit',
    defaultMessage: 'Edit post',
  },
  replyNew: {
    id: 'compose.reply.title.new',
    defaultMessage: 'New reply',
  },
  replyEdit: {
    id: 'compose.reply.title.edit',
    defaultMessage: 'Edit reply',
  },
  replyPrivateNew: {
    id: 'compose.reply_private.title.new',
    defaultMessage: 'New private reply',
  },
  replyPrivateEdit: {
    id: 'compose.reply_private.title.edit',
    defaultMessage: 'Edit private reply',
  },
  messageNew: {
    id: 'compose_form.message.title.new',
    defaultMessage: 'New message',
    description:
      'Message refers to a direct message. For languages where this is confusing, "chat" or "direct message" can be used.',
  },
  messageEdit: {
    id: 'compose_form.message.title.edit',
    defaultMessage: 'Edit message',
    description:
      'Message refers to a direct message. For languages where this is confusing, "chat" or "direct message" can be used.',
  },
});

const selectComposeFormTitle = createAppSelector(
  [selectComposeType, (state) => state.compose.get('id') as null | string],
  (type, id) => {
    return messages[`${type}${id ? 'Edit' : 'New'}`];
  },
);

export const ComposeFormHeader: React.FC<{
  id?: string;
  noMinimize?: boolean;
}> = ({ id, noMinimize }) => {
  const intl = useIntl();
  const dispatch = useAppDispatch();
  const titleMessage = useAppSelector(selectComposeFormTitle);
  const isMinimized = useAppSelector(selectIsMinimized);
  const [pinned, togglePinned] = useComposerPinned();
  const viewport = useViewportSize();
  const showPin =
    !noMinimize && !isMinimized && isPersistentComposerLayout(viewport);

  const onClose = useCallback(() => {
    dispatch(closeComposer());
  }, [dispatch]);

  const onMinimize = useCallback(() => {
    dispatch(minimizeComposerToggle());
  }, [dispatch]);

  return (
    <header className={classes.header} data-composer-drag-handle>
      <h2 id={id}>{intl.formatMessage(titleMessage)}</h2>

      {showPin && (
        <ToggleIconButton
          size='sm'
          variant='ghost'
          active={pinned}
          icon={pinned ? PushPinFillIcon : PushPinIcon}
          onClick={togglePinned}
          tooltipPlacement='top'
        >
          <FormattedMessage
            id='compose.kiri_pin'
            defaultMessage='Keep composer open after posting'
          />
        </ToggleIconButton>
      )}

      {!noMinimize && (
        <IconButton
          size='sm'
          variant='ghost'
          icon={isMinimized ? ArrowSquareUpLeftIcon : MinusIcon}
          onClick={onMinimize}
          tooltipPlacement='top'
        >
          {isMinimized ? (
            <FormattedMessage
              id='compose.expand'
              defaultMessage='Expand composer'
            />
          ) : (
            <FormattedMessage
              id='compose.minimize'
              defaultMessage='Minimize composer'
            />
          )}
        </IconButton>
      )}

      <IconButton
        icon={XIcon}
        variant='ghost'
        size='sm'
        onClick={onClose}
        tooltipPlacement='top'
      >
        <FormattedMessage id='lightbox.close' defaultMessage='Close' />
      </IconButton>
    </header>
  );
};
