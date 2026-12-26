import type React from 'react';
import { useCallback, useEffect, useId, useRef } from 'react';

import { defineMessages, useIntl } from 'react-intl';

import classNames from 'classnames';

import { mergeProps } from '@react-aria/utils';
import type { TextareaAutosizeProps } from 'react-textarea-autosize';

import {
  changeCompose,
  fetchComposeSuggestions,
  clearComposeSuggestions,
  selectComposeSuggestion,
} from '@/mastodon/actions/compose';
import { processPasteOrDrop } from '@/mastodon/actions/compose_typed';
import type { OnSuggestionSelect } from '@/mastodon/components/autosuggest/hooks';
import { useAutosuggestFloatingMenu } from '@/mastodon/components/autosuggest/hooks';
import { AutosuggestMenu } from '@/mastodon/components/autosuggest/list';
import { TextArea } from '@/mastodon/components/form_fields';
import { useScrollSensor } from '@/mastodon/hooks/useScrollSensor';
import { VERTICAL_LANG_CODES } from '@/mastodon/locales';
import {
  clearComposerErrors,
  clearComposerFocusRequest,
  COMPOSER_TEXTAREA_ID,
} from '@/mastodon/reducers/slices/composer';
import {
  createAppSelector,
  useAppDispatch,
  useAppSelector,
} from '@/mastodon/store';

import {
  decodeComposeEmoji,
  findDisplayedEmoji,
  toComposeDisplayOffset,
  toComposeTextOffset,
} from '../kiri_compose_emoji';
import { useComposeEmoji } from '../kiri_compose_emoji_hooks';
import classes from '../styles.module.scss';

import { EmojiOverlay } from './kiri_emoji_overlay';
import emojiClasses from './kiri_emoji_overlay.module.scss';
import {
  selectComposeHasAttachments,
  selectComposeType,
  selectSuggestions,
} from './selectors';

const messages = defineMessages({
  placeholder: {
    id: 'compose.post.placeholder',
    defaultMessage: 'What would you like to say?',
  },
  messagePlaceholder: {
    id: 'compose.message.placeholder',
    defaultMessage: 'Add your recipients and your message.',
    description:
      'Message refers to a direct message. For languages where this is confusing, "chat" or "direct message" can be used.',
  },
});

type ComposeTextareaProps = Omit<
  TextareaAutosizeProps,
  | 'placeholder'
  | 'onFocus'
  | 'onBlur'
  | 'onPaste'
  | 'onDrop'
  | 'onChange'
  | 'onKeyDown'
  | 'onCompositionStart'
  | 'onCompositionEnd'
  | 'onCopy'
  | 'onCut'
  | 'onDragStart'
> & { beforeTextArea?: React.ReactNode };

const selectComposeTextState = createAppSelector(
  [(state) => state.compose],
  (compose) => ({
    text: compose.get('text') as string,
    lang: compose.get('language') as string,
    isSubmitting: !!compose.get('is_submitting'),
  }),
);

export const ComposeTextarea: React.FC<ComposeTextareaProps> = ({
  className,
  disabled,
  children,
  beforeTextArea,
  'aria-describedby': describedBy,
  ...props
}) => {
  const intl = useIntl();

  // Selectors
  const type = useAppSelector(selectComposeType);
  const { text, lang, isSubmitting } = useAppSelector(selectComposeTextState);
  const { hasAttachments } = useAppSelector(selectComposeHasAttachments);
  const hasErrors = useAppSelector(
    (state) => state.composer.publishErrors.length > 0,
  );
  const dispatch = useAppDispatch();

  // Suggestion logic
  const onSuggestionFetch = useCallback(
    (token: string) => {
      dispatch(fetchComposeSuggestions(decodeComposeEmoji(token)));
    },
    [dispatch],
  );

  const textAreaRef = useRef<HTMLTextAreaElement>(null);

  const onSuggestion: OnSuggestionSelect = useCallback(
    (tokenStart, token, suggestion) => {
      // The token start is off by one, as it doesn't include the @, : or #.
      const textTokenStart =
        toComposeTextOffset(textAreaRef.current?.value ?? '', tokenStart - 1) +
        1;
      dispatch(
        selectComposeSuggestion(
          textTokenStart,
          decodeComposeEmoji(token),
          suggestion,
          ['text'],
        ),
      );
    },
    [dispatch],
  );

  const onSuggestionClear = useCallback(() => {
    dispatch(clearComposeSuggestions());
  }, [dispatch]);

  const suggestions = useAppSelector(selectSuggestions);

  const isVertical = VERTICAL_LANG_CODES.includes(lang);
  const {
    value,
    emojis,
    readInput,
    onImageError,
    textAreaProps: emojiProps,
  } = useComposeEmoji({
    text,
    disabled: isVertical,
    textAreaRef,
    onReplace: onSuggestionClear,
  });
  const emojiDescriptionId = useId();
  const emojiDescription = findDisplayedEmoji(value)
    .map(({ shortcode }) => `:${shortcode}:`)
    .join(' ');

  // Applies a focus/selection requested from elsewhere (e.g. reply, mention) once this textarea exists,
  // which also covers it not being mounted yet when the request was made (it's lazy-loaded).
  const pendingFocus = useAppSelector((state) => state.composer.pendingFocus);
  useEffect(() => {
    if (!pendingFocus) {
      return;
    }

    const { selection } = pendingFocus;
    const textArea = textAreaRef.current;
    if (selection && textArea) {
      textArea.setSelectionRange(
        toComposeDisplayOffset(textArea.value, selection.start),
        toComposeDisplayOffset(textArea.value, selection.end),
      );
    }
    textAreaRef.current?.focus({ preventScroll: true });
    dispatch(clearComposerFocusRequest());
  }, [pendingFocus, dispatch]);

  const {
    onTextChange,
    mirror,
    getToken,
    sourceProps: fullSourceProps,
    suggestProps,
  } = useAutosuggestFloatingMenu({
    suggestions,
    text: value,
    lang,
    className: classes.textareaMirror,
    sourceRef: textAreaRef,
    onSelect: onSuggestion,
    onFetch: onSuggestionFetch,
    onClear: onSuggestionClear,
  });

  // Results may still arrive after the shortcode has been replaced by its emoji.
  // Selecting one of them would then overwrite unrelated text.
  useEffect(() => {
    if (suggestions.length === 0) {
      return;
    }
    const { token, startPosition } = getToken();
    const tokenStart = startPosition - 1;
    if (
      token === null ||
      !textAreaRef.current?.value.startsWith(token, tokenStart)
    ) {
      onSuggestionClear();
    }
  }, [getToken, onSuggestionClear, suggestions]);

  const { onScroll, ...sourceProps } = fullSourceProps;

  // Update the composer text and trigger suggestions.
  const onChange: React.ChangeEventHandler<HTMLTextAreaElement> = useCallback(
    (event) => {
      dispatch(changeCompose(readInput(event.target)));
      dispatch(clearComposerErrors(['empty', 'too-long']));
      onTextChange(event);
    },
    [dispatch, onTextChange, readInput],
  );

  const onPasteOrDrop = useCallback(
    (event: React.ClipboardEvent | React.DragEvent) => {
      const data =
        'clipboardData' in event ? event.clipboardData : event.dataTransfer;
      if (data.files.length === 1) {
        event.preventDefault();
      }
      dispatch(processPasteOrDrop(data));
    },
    [dispatch],
  );

  const { sensor, isInViewport } = useScrollSensor({
    placement: 'bottom',
    tolerance: 10,
  });

  const textAreaProps = mergeProps(props, sourceProps, emojiProps);

  return (
    <div
      className={classes.textareaWrapper}
      data-scroll-down={!isInViewport}
      onScrollCapture={onScroll} // Requires capture so it fires before TextArea.
    >
      {beforeTextArea}

      <div className={classNames(classes.textareaEditor, emojiClasses.editor)}>
        <TextArea
          {...textAreaProps}
          dir='auto'
          id={COMPOSER_TEXTAREA_ID}
          className={classNames(className, classes.textarea)}
          autoSize={!isVertical}
          ref={textAreaRef}
          value={value}
          placeholder={intl.formatMessage(
            type === 'message'
              ? messages.messagePlaceholder
              : messages.placeholder,
          )}
          disabled={disabled || isSubmitting}
          onDrop={onPasteOrDrop}
          onPaste={onPasteOrDrop}
          onChange={onChange}
          aria-describedby={classNames(
            describedBy,
            emojiDescription && emojiDescriptionId,
          )}
          aria-required={!hasAttachments}
          aria-invalid={hasErrors}
        />

        <EmojiOverlay
          value={value}
          emojis={emojis}
          lang={lang}
          onImageError={onImageError}
        />
      </div>

      {/* Screen readers can't make sense of the characters used for emoji. */}
      <span id={emojiDescriptionId} hidden>
        {emojiDescription}
      </span>

      {mirror}

      <AutosuggestMenu {...suggestProps} maxWidth={280} />

      {children}

      {sensor}
    </div>
  );
};
