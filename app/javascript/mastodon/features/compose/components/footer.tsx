import type React from 'react';
import { useCallback, useRef } from 'react';

import { FormattedMessage } from 'react-intl';

import classNames from 'classnames';

import {
  ImageSquareIcon,
  ChartBarHorizontalIcon,
  WarningCircleIcon,
} from '@phosphor-icons/react';

import {
  addPoll,
  changeLocalOnly,
  uploadCompose,
} from '@/mastodon/actions/compose';
import type { StatusVisibility } from '@/mastodon/api_types/statuses';
import { Button, IconButton, ToggleButton } from '@/mastodon/components/button';
import type { OnEmojiPick } from '@/mastodon/components/emoji/picker';
import { EmojiPickerButton } from '@/mastodon/components/emoji/picker';
import {
  createAppSelector,
  useAppDispatch,
  useAppSelector,
} from '@/mastodon/store';
import AlternateEmailIcon from '@/material-icons/400-24px/alternate_email.svg?react';
import LockIcon from '@/material-icons/400-24px/lock.svg?react';
import QuietTimeIcon from '@/material-icons/400-24px/quiet_time.svg?react';

import classes from '../styles.module.scss';

import {
  selectComposeAttachments,
  selectComposeCharsCount,
  selectComposeHasAttachments,
  selectComposeType,
} from './selectors';

export const ComposeFooter: React.FC<{
  onEmojiPick: OnEmojiPick;
  onSubmitWithVisibility?: (visibility: StatusVisibility) => void;
}> = ({ onEmojiPick, onSubmitWithVisibility }) => {
  const type = useAppSelector(selectComposeType);
  const { current, max } = useAppSelector(selectComposeCharsCount);
  const { hasPoll, quotedStatusId } = useAppSelector(
    selectComposeHasAttachments,
  );
  const hasQuote = !!quotedStatusId;
  const isSubmitting = useAppSelector(
    (state) => !!state.compose.get('is_submitting'),
  );
  const isEditing = useAppSelector((state) => !!state.compose.get('id'));
  const localOnly = useAppSelector(
    (state) => !!state.compose.get('local_only'),
  );

  const dispatch = useAppDispatch();
  const handlePoll = useCallback(() => {
    dispatch(addPoll());
  }, [dispatch]);
  const handleLocalOnly = useCallback(() => {
    dispatch(changeLocalOnly());
  }, [dispatch]);
  const handleSubmitUnlisted = useCallback(() => {
    onSubmitWithVisibility?.('unlisted');
  }, [onSubmitWithVisibility]);
  const handleSubmitPrivate = useCallback(() => {
    onSubmitWithVisibility?.('private');
  }, [onSubmitWithVisibility]);
  const handleSubmitDirect = useCallback(() => {
    onSubmitWithVisibility?.('direct');
  }, [onSubmitWithVisibility]);

  const showVisibilityButtons = !!onSubmitWithVisibility && !isEditing;

  let publishText = (
    <FormattedMessage id='compose.publish' defaultMessage='Publish' />
  );
  if (isEditing) {
    publishText = <FormattedMessage id='compose.save' defaultMessage='Save' />;
  } else if (type === 'message' || type === 'replyPrivate') {
    publishText = (
      <FormattedMessage id='compose.message.publish' defaultMessage='Send' />
    );
  }

  return (
    <footer className={classes.footer}>
      <ComposeUploadButton disabled={hasQuote} />

      <EmojiPickerButton onPick={onEmojiPick} />

      <IconButton
        size='sm'
        icon={ChartBarHorizontalIcon}
        disabled={hasQuote || hasPoll}
        onClick={handlePoll}
      >
        <FormattedMessage
          id='poll_button.add_poll'
          defaultMessage='Add a poll'
        />
      </IconButton>

      <ToggleButton
        size='sm'
        active={localOnly}
        disabled={isSubmitting}
        onClick={handleLocalOnly}
        className='compose-form__local-only'
      >
        <FormattedMessage
          id='compose_form.local_only'
          defaultMessage='Local only'
        />
      </ToggleButton>

      <div className={classes.flexGrowWrap}>
        <span
          className={classNames(
            classes.counter,
            current > max && classes.counterError,
          )}
        >
          {current > max && <WarningCircleIcon weight='fill' />}
          <FormattedMessage
            id='compose.counter'
            defaultMessage='{current, number}/{max, number}'
            values={{ current, max }}
          />
        </span>

        {showVisibilityButtons && (
          <div className='compose-form__submit-kiri'>
            <IconButton
              size='sm'
              variant='solid'
              color='accent'
              icon={QuietTimeIcon}
              disabled={isSubmitting}
              onClick={handleSubmitUnlisted}
            >
              <FormattedMessage
                id='privacy.unlisted.short'
                defaultMessage='Quiet public'
              />
            </IconButton>
            <IconButton
              size='sm'
              variant='solid'
              color='accent'
              icon={LockIcon}
              disabled={isSubmitting}
              onClick={handleSubmitPrivate}
            >
              <FormattedMessage
                id='privacy.private.short'
                defaultMessage='Followers'
              />
            </IconButton>
            <IconButton
              size='sm'
              variant='solid'
              color='accent'
              icon={AlternateEmailIcon}
              disabled={isSubmitting}
              onClick={handleSubmitDirect}
            >
              <FormattedMessage
                id='privacy.direct.short'
                defaultMessage='Specific people'
              />
            </IconButton>
          </div>
        )}

        <Button
          variant='solid'
          color='accent'
          type='submit'
          loading={isSubmitting}
        >
          {publishText}
        </Button>
      </div>
    </footer>
  );
};

const selectUpload = createAppSelector(
  [
    (state) =>
      state.media_attachments.get('accept_content_types') as
        | Immutable.List<string>
        | undefined,
    (state) => !!state.compose.get('is_uploading'),
    selectComposeAttachments,
    (state) => state.compose.get('pending_media_attachments') as number,
    (state) =>
      state.server.server.item?.configuration.statuses.max_media_attachments ??
      4,
    (state) => state.compose.get('resetFileKey') as number,
  ],
  (
    fileTypesList,
    isUploading,
    attachments,
    pendingAttachments,
    maxAttachments,
    resetFileKey,
  ) => {
    const hasVideoOrAudio = attachments.some(
      (attachment) =>
        attachment.type === 'audio' || attachment.type === 'video',
    );
    const hasImages = attachments.some(
      (attachment) => attachment.type === 'image' || attachment.type === 'gifv',
    );
    const fileTypes = (fileTypesList?.toArray() ?? []).filter(
      (fileType) => !hasImages || fileType.startsWith('image/'),
    );
    return {
      accepted: fileTypes.join(','),
      loading: isUploading || pendingAttachments > 0,
      disabled:
        attachments.length + pendingAttachments >= maxAttachments ||
        hasVideoOrAudio,
      resetFileKey,
    };
  },
);

const ComposeUploadButton: React.FC<{ disabled?: boolean }> = ({
  disabled: disabledProp,
}) => {
  const { accepted, disabled, loading, resetFileKey } =
    useAppSelector(selectUpload);

  const ref = useRef<HTMLInputElement>(null);
  const handleClick = useCallback(() => {
    ref.current?.click();
  }, []);

  const dispatch = useAppDispatch();
  const handleChange: React.ChangeEventHandler<HTMLInputElement> = useCallback(
    (event) => {
      const files = event.target.files;
      if (files?.length) {
        dispatch(uploadCompose(files));
      }
    },
    [dispatch],
  );

  return (
    <>
      <IconButton
        size='sm'
        icon={ImageSquareIcon}
        disabled={disabled || disabledProp}
        loading={loading}
        onClick={handleClick}
      >
        <FormattedMessage
          id='upload_button.label'
          defaultMessage='Add images, a video or an audio file'
        />
      </IconButton>
      <input
        hidden
        ref={ref}
        type='file'
        multiple
        accept={accepted}
        disabled={disabled}
        key={resetFileKey}
        onChange={handleChange}
      />
    </>
  );
};
